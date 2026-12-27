import { contextBridge, ipcRenderer } from 'electron'
import type { PipBridge, Snapshot } from '../shared/bridge'

// React gets named actions, never Node, a filesystem handle or raw IPC.
const pip: PipBridge = {
  read: () => ipcRenderer.invoke('pip:read'),
  subscribe(receive) {
    const listener = (_event: unknown, snapshot: Snapshot) => receive(snapshot)
    ipcRenderer.on('pip:state', listener)
    return () => { ipcRenderer.removeListener('pip:state', listener) }
  },
  change: changes => ipcRenderer.send('pip:change', changes),
  sayHello: () => ipcRenderer.send('pip:hello'),
  onHello(receive) {
    const listener = () => receive()
    ipcRenderer.on('pip:hello', listener)
    return () => { ipcRenderer.removeListener('pip:hello', listener) }
  },
  onFixed(receive) {
    const listener = () => receive()
    ipcRenderer.on('pip:fixed', listener)
    return () => { ipcRenderer.removeListener('pip:fixed', listener) }
  },
  hint: (action, id) => ipcRenderer.send('pip:hint', action, id),
  ask: prompt => ipcRenderer.send('pip:ask', prompt),
  toggleChat: open => ipcRenderer.send('pip:toggleChat', open),
  toggleChatSize: expanded => ipcRenderer.send('pip:toggleChatSize', expanded),
  clearChat: () => ipcRenderer.send('pip:clearChat'),
  hit: overBody => ipcRenderer.send('pip:hit', overBody),
  drag: (phase, point) => ipcRenderer.send('pip:drag', phase, point),
  menu: () => ipcRenderer.send('pip:menu'),
  closeSettings: () => ipcRenderer.send('pip:close'),
  restoreDefaults: () => ipcRenderer.send('pip:defaults')
}

contextBridge.exposeInMainWorld('pip', pip)
