import { BrowserWindow, screen, type Rectangle } from 'electron'
import { loadView, webPreferences } from './content'

const mac = process.platform === 'darwin'

export function makeCompanion(bounds: Rectangle) {
  const win = new BrowserWindow({
    ...bounds,
    title: 'Pip',
    type: mac ? 'panel' : undefined,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    focusable: false,
    acceptFirstMouse: true,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    webPreferences: webPreferences()
  })
  win.setAlwaysOnTop(true, 'floating')
  if (mac) {
    win.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true
    })
  }
  win.setIgnoreMouseEvents(true, { forward: true })
  return win
}

export function makeSettings() {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  const width = Math.min(808, area.width)
  const height = Math.min(620, area.height)
  const win = new BrowserWindow({
    title: 'Pip Settings',
    width,
    height,
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    show: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    titleBarStyle: mac ? 'hidden' : 'default',
    trafficLightPosition: mac ? { x: 19, y: 19 } : undefined,
    backgroundColor: '#101829',
    webPreferences: webPreferences()
  })
  win.once('ready-to-show', () => win.show())
  win.webContents.on('before-input-event', (event, key) => {
    if (key.type === 'keyDown' && (key.key === 'Escape' ||
        ((key.meta || key.control) && key.key.toLowerCase() === 'w'))) {
      event.preventDefault()
      win.close()
    }
  })
  void loadView(win, 'settings')
  return win
}
