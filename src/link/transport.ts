import { lstatSync, readFileSync } from 'node:fs'
import type { Socket } from 'node:net'
import { join } from 'node:path'
import type { DesktopMessage, EditorMessage } from '../shared/assistance'

export interface Session { id: string; token: string }

export function address(directory: string, id: string) {
  if (!/^[0-9a-f]{16}$/.test(id)) throw new Error('Invalid local session')
  if (process.platform === 'win32') return '\\\\.\\pipe\\pip-' + id
  const result = join(directory, id)
  // Avoid silent truncation of a long Unix socket pathname.
  if (Buffer.byteLength(result) > 102) throw new Error('Editor socket path is too long')
  return result
}

export function privateEntry(path: string, kind: 'directory' | 'file' | 'socket') {
  const stat = lstatSync(path)
  if (process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0)) return false
  if (kind === 'directory') return stat.isDirectory()
  if (kind === 'socket') return stat.isSocket()
  return stat.isFile() && stat.size <= 256
}

export function readSession(directory: string): Session | undefined {
  try {
    const path = join(directory, 'session.json')
    if (!privateEntry(directory, 'directory') || !privateEntry(path, 'file')) return
    const session = JSON.parse(readFileSync(path, 'utf8'))
    if (typeof session.id !== 'string' || typeof session.token !== 'string' ||
        !/^[a-f0-9]{64}$/.test(session.token)) return
    const socket = address(directory, session.id)
    if (process.platform !== 'win32' && !privateEntry(socket, 'socket')) return
    return { id: session.id, token: session.token }
  } catch { return } // Pip might not be running yet.
}

export function send(socket: Socket, message: EditorMessage | DesktopMessage) {
  if (socket.writableLength > 131_072) return socket.destroy()
  if (socket.writable) socket.write(JSON.stringify(message) + '\n')
}

// One small JSON object per line. Local sockets can split or combine writes.
export function listen<T>(socket: Socket, valid: (message: unknown) => message is T, receive: (message: T) => void) {
  let pending = ''
  let started = Date.now()
  let count = 0
  socket.setEncoding('utf8')
  socket.on('error', () => socket.destroy())
  socket.on('data', chunk => {
    pending += chunk
    while (!socket.destroyed) {
      const end = pending.indexOf('\n')
      if (end < 0) {
        if (pending.length > 65_536) socket.destroy()
        break
      }
      if (Date.now() - started > 1000) {
        count = 0
        started = Date.now()
      }
      if (end > 65_536 || ++count > 120) return socket.destroy()
      let value: unknown
      try { value = JSON.parse(pending.slice(0, end)) }
      catch { return socket.destroy() }
      pending = pending.slice(end + 1)
      if (!valid(value)) return socket.destroy()
      receive(value)
    }
  })
}
