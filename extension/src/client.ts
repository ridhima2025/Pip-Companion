import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { createConnection, type Socket } from 'node:net'
import type { DesktopMessage, EditorMessage, EditorName } from '../../src/shared/assistance'
import { address, listen, readSession, send } from '../../src/link/transport'
import { validDesktopMessage } from '../../src/link/messages'

export function editorDirectory() {
  // For isolated profiles, such as a test host. Never read workspace settings.
  const override = process.env.PIP_USER_DATA
  if (override && isAbsolute(override)) return join(override, 'editor')
  const root = process.platform === 'darwin' ? join(homedir(), 'Library', 'Application Support') :
    process.env.APPDATA || process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
  return join(root, 'Pip', 'editor')
}

export function connectDesktop(editor: EditorName, receive: (message: DesktopMessage) => void,
  disconnected: () => void, directory = editorDirectory()) {
  let peer: Socket | undefined
  let timer: NodeJS.Timeout | undefined
  let delay = 500
  let ready = false
  let stopped = false

  function retry() {
    if (stopped) return
    timer = setTimeout(connect, delay)
    timer.unref()
    delay = Math.min(delay * 2, 8000)
  }

  function connect() {
    const session = readSession(directory)
    if (!session) return retry()
    const socket = createConnection(address(directory, session.id))
    peer = socket
    socket.setTimeout(3000, () => socket.destroy())
    socket.once('connect', () => {
      send(socket, { type: 'hello', version: 1, editor, token: session.token })
    })
    listen(socket, validDesktopMessage, message => {
      if (peer !== socket) return
      if (message.type === 'options') {
        ready = true
        delay = 500
        socket.setTimeout(0)
      }
      if (!ready) return socket.destroy()
      receive(message)
    })
    socket.once('close', () => {
      if (peer !== socket) return
      peer = undefined
      ready = false
      disconnected()
      retry()
    })
  }

  function reset() {
    clearTimeout(timer)
    peer?.destroy()
    peer = undefined
    ready = false
    delay = 500
    disconnected()
  }

  connect()
  return {
    post(message: Exclude<EditorMessage, { type: 'hello' }>) {
      if (ready && peer) send(peer, message)
    },
    reconnect() {
      reset()
      connect()
    },
    dispose() {
      stopped = true
      reset()
    }
  }
}
