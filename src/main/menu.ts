import { Menu, Tray, nativeImage, type MenuItemConstructorOptions } from 'electron'
import { join } from 'node:path'
import type { Preferences } from '../shared/catalog'

interface Actions {
  ask: () => void
  settings: () => void
  change: (changes: Partial<Preferences>) => void
  reposition: () => void
}

export function createTray() {
  const icon = nativeImage.createFromPath(join(import.meta.dirname, '../../resources/pipTemplate.png'))
  if (process.platform === 'darwin') icon.setTemplateImage(true)
  const tray = new Tray(icon)
  tray.setToolTip('Pip')
  return tray
}

export function companionMenu({ visible, sleeping }: Preferences, actions: Actions) {
  const items: MenuItemConstructorOptions[] = [
    { label: 'Ask Pip…', click: actions.ask },
    { label: 'Pip Settings…', click: actions.settings },
    { type: 'separator' },
    { label: visible ? 'Hide Pip' : 'Show Pip', click: () => actions.change({ visible: !visible }) },
    {
      label: sleeping ? 'Wake Pip' : 'Put Pip to Sleep',
      click: () => actions.change({ visible: true, sleeping: !sleeping })
    },
    { label: 'Return to Bottom Right', click: actions.reposition },
    { type: 'separator' },
    { label: 'Quit Pip', role: 'quit' }
  ]
  return Menu.buildFromTemplate(items)
}
