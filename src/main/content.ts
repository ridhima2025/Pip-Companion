import { app, protocol, session, type BrowserWindow, type WebPreferences } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { WindowRole } from '../shared/bridge'

const production = 'pip://app'
const dev = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
const origin = dev && /^http:\/\/127\.0\.0\.1:\d+$/.test(dev) ? dev : production

export function viewURL(role: WindowRole) {
  return `${origin}/index.html?view=${role}`
}

const types: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css',
  png: 'image/png', svg: 'image/svg+xml'
}

export function protectContent() {
  const isolated = session.defaultSession
  isolated.setPermissionRequestHandler((_contents, _permission, respond) => respond(false))
  isolated.setPermissionCheckHandler(() => false)
  isolated.setDevicePermissionHandler(() => false)

  // Only the app's built files are addressable. There is no file:// access.
  protocol.handle('pip', async request => {
    const url = new URL(request.url)
    const file = url.pathname.slice(1)
    const type = types[file.split('.').pop() ?? '']
    if (url.host !== 'app' || request.method !== 'GET' || !type ||
      !(file === 'index.html' || /^assets\/[\w.-]+\.(js|css|png|svg)$/.test(file))) {
      return new Response(null, { status: 403 })
    }

    try {
      const contents = await readFile(join(import.meta.dirname, '../renderer', file))
      return new Response(contents, { headers: {
        'Content-Type': type,
        'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        'X-Content-Type-Options': 'nosniff'
      } })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}

export function webPreferences(): WebPreferences {
  return {
    preload: join(import.meta.dirname, '../preload/index.cjs'),
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    webviewTag: false,
    webSecurity: true,
    devTools: !app.isPackaged,
    spellcheck: false
  }
}

export function loadView(win: BrowserWindow, role: WindowRole) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.webContents.on('will-attach-webview', event => event.preventDefault())
  return win.loadURL(viewURL(role))
}
