import { ipcMain, type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import type { PipBridge, Snapshot, WindowRole } from '../shared/bridge'
import { viewURL } from './content'
import { isPoint } from './preferences'

interface Handlers extends Pick<PipBridge, 'change' | 'sayHello' | 'drag' | 'hit' | 'menu' | 'restoreDefaults' | 'hint' | 'ask' | 'toggleChat' | 'toggleChatSize' | 'clearChat'> {
  windowFor: (role: WindowRole) => BrowserWindow | undefined
  snapshot: () => Snapshot
}

export function connect(actions: Handlers) {
  function from(event: IpcMainEvent | IpcMainInvokeEvent, role: WindowRole) {
    const win = actions.windowFor(role)
    return win && !win.isDestroyed() && event.sender === win.webContents &&
      event.senderFrame === win.webContents.mainFrame && event.senderFrame.url === viewURL(role)
  }

  ipcMain.handle('pip:read', event => {
    if (from(event, 'companion')) {
      if (process.stdout.isTTY) console.log('Pip connected. Use the Pip menu bar icon for settings or to quit.')
      return actions.snapshot()
    }
    if (from(event, 'settings')) return actions.snapshot()
    throw new Error('Unexpected window')
  })
  ipcMain.on('pip:hit', (event, over) => {
    if (from(event, 'companion') && typeof over === 'boolean') actions.hit(over)
  })
  ipcMain.on('pip:hint', (event, action, id) => {
    if (from(event, 'companion') && ['navigate', 'dismiss', 'expand', 'collapse'].includes(action)
        && typeof id === 'string') actions.hint(action, id)
  })
  ipcMain.on('pip:ask', (event, prompt) => {
    if (from(event, 'companion') && typeof prompt === 'string') actions.ask(prompt)
  })
  ipcMain.on('pip:toggleChat', (event, open) => {
    if (from(event, 'companion') && (open === undefined || typeof open === 'boolean')) actions.toggleChat(open)
  })
  ipcMain.on('pip:toggleChatSize', (event, expanded) => {
    if (from(event, 'companion') && (expanded === undefined || typeof expanded === 'boolean')) actions.toggleChatSize(expanded)
  })
  ipcMain.on('pip:clearChat', event => {
    if (from(event, 'companion')) actions.clearChat()
  })
  ipcMain.on('pip:drag', (event, phase, point) => {
    if (from(event, 'companion') && isPoint(point) &&
      ['start', 'move', 'end', 'cancel'].includes(phase)) actions.drag(phase, point)
  })
  ipcMain.on('pip:menu', event => {
    if (from(event, 'companion')) actions.menu()
  })
  ipcMain.on('pip:change', (event, changes) => {
    if (from(event, 'settings')) {
      actions.change(changes)
    } else if (from(event, 'companion') && changes && typeof changes === 'object' &&
      Object.keys(changes).length === 1 && 'chatTheme' in changes) {
      actions.change({ chatTheme: changes.chatTheme })
    }
  })
  ipcMain.on('pip:hello', event => {
    if (from(event, 'companion') || from(event, 'settings')) actions.sayHello()
  })
  ipcMain.on('pip:defaults', event => {
    if (from(event, 'settings')) actions.restoreDefaults()
  })
  ipcMain.on('pip:close', event => {
    if (from(event, 'settings')) actions.windowFor('settings')?.close()
  })
}
