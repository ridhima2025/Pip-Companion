import { randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer, type Socket } from 'node:net'
import { join } from 'node:path'
import { disconnected, type EditorMessage, type EditorName, type EditorOptions,
  type EditorView, type HintAction } from '../shared/assistance'
import { address, listen, privateEntry, send } from '../link/transport'
import { validEditorMessage } from '../link/messages'

export function startEditorLink(profile: string, initial: EditorOptions,
  changed: (state: EditorView) => void, celebrate: () => void) {
  const directory = join(profile, 'editor')
  const session = { id: randomBytes(8).toString('hex'), token: randomBytes(32).toString('hex') }
  const manifest = join(directory, 'session.json')
  const clients = new Map<Socket, EditorName>()
  const sockets = new Set<Socket>()
  let current: Socket | undefined
  let view = disconnected
  let latestCode: string | null = null
  let lastHint: EditorView['hint'] = null
  let config = initial
  let stopped = false
  let published = false

  function show(state: EditorView) {
    view = state
    if (!stopped) changed(state)
  }

  function idle() {
    latestCode = null
    lastHint = null
    const name = clients.values().next().value
    show(name ? { ...disconnected, status: 'connected', editor: name } : disconnected)
  }

  function receive(socket: Socket, message: EditorMessage) {
    if (message.type === 'hello') {
      if (clients.has(socket) || !timingSafeEqual(Buffer.from(message.token), Buffer.from(session.token))) {
        socket.destroy()
        return
      }
      socket.setTimeout(0)
      clients.set(socket, message.editor)
      send(socket, { type: 'options', options: config })
      if (!current) idle()
      return
    }

    const editor = clients.get(socket)
    if (!editor) return socket.destroy()
    if (!config.assistance) return
    // Only the most recently focused editor window can publish a suggestion.
    if (message.type === 'focus') {
      current = socket
      latestCode = null
      lastHint = null
      show({ ...disconnected, status: 'connected', file: message.file, editor })
      return
    }
    if (current !== socket) return
    if (message.type === 'context') {
      latestCode = message.code
      return
    }
    if (message.type === 'terminal') {
      if (message.terminal.exitCode === 0) {
        if (view.terminal) show({ ...view, terminal: null })
      } else if (!config.silent) {
        show({ ...view, typing: false, terminal: message.terminal })
      }
      return
    }
    if (message.type === 'away') {
      // Focusing Ask Pip blurs the editor. Keep the question's context, but
      // release the socket so an unfocused editor can't drive the companion.
      lastHint = view.hint
      current = undefined
    }
    if (message.type === 'typing') latestCode = null
    if (message.type === 'hint') {
      if (!view.file || config.silent ||
          (!config.includeWarnings && message.hint.severity === 'warning')) return
      show({ ...view, typing: false, hint: message.hint,
        expanded: view.hint?.id === message.hint.id && view.expanded })
      return
    }
    show({
      ...view,
      typing: message.type === 'typing',
      hint: null,
      expanded: false,
      terminal: message.type === 'fixed' ? null : view.terminal
    })
    if (message.type === 'fixed' && view.file && !config.silent) celebrate()
  }

  const server = createServer(socket => {
    sockets.add(socket)
    socket.setTimeout(3000, () => socket.destroy())
    listen(socket, validEditorMessage, message => receive(socket, message))
    socket.on('close', () => {
      sockets.delete(socket)
      if (!clients.delete(socket) || stopped) return
      if (current === socket) current = undefined
      if (!current) idle()
    })
  })
  server.maxConnections = 12

  function stop() {
    if (stopped) return
    stopped = true
    if (published) {
      try { unlinkSync(manifest) } catch { /* Already gone. */ }
    }
    for (const socket of sockets) socket.destroy()
    server.close()
  }

  function unavailable() {
    if (stopped) return
    show({ ...disconnected, status: 'unavailable' })
    stop()
  }
  server.on('error', unavailable)
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    if (!privateEntry(directory, 'directory')) throw new Error('Unsafe editor directory')
    const endpoint = address(directory, session.id)
    server.listen(endpoint, () => {
      if (stopped) return server.close()
      try {
        if (process.platform !== 'win32') chmodSync(endpoint, 0o600)
        const temp = manifest + '.' + session.id
        writeFileSync(temp, JSON.stringify(session), { flag: 'wx', mode: 0o600 })
        renameSync(temp, manifest)
        published = true
      } catch { unavailable() }
    })
  } catch { unavailable() }

  return {
    stop,
    code: () => latestCode,
    forChat: () => lastHint ? { ...view, hint: lastHint } : view,
    clearTerminal() {
      if (view.terminal) show({ ...view, terminal: null })
    },
    configure(next: EditorOptions) {
      if (stopped || JSON.stringify(config) === JSON.stringify(next)) return
      config = next
      current = undefined
      idle()
      for (const socket of clients.keys()) send(socket, { type: 'options', options: config })
    },
    action(type: HintAction, id: string) {
      if (!current || !view.hint || view.hint.id !== id) return
      if (type === 'expand' || type === 'collapse') {
        show({ ...view, expanded: type === 'expand' })
      } else {
        send(current, { type, id })
        if (type === 'dismiss') show({ ...view, expanded: false, hint: null })
      }
    }
  }
}
