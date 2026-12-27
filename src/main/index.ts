import { app, Menu, powerMonitor, protocol, screen, systemPreferences, type BrowserWindow } from 'electron'
import { join } from 'node:path'
import type { Approach, ChatState, Point, Snapshot } from '../shared/bridge'
import { defaults, type Preferences } from '../shared/catalog'
import { askAssistant, probeOllama } from './assistant'
import { protectContent, loadView } from './content'
import { connect } from './ipc'
import { startEditorLink } from './editorLink'
import { loadLearning, noteMistake, rememberTurn, saveLearning } from './learning'
import { disconnected, optionsFor, problemLine, type ChatMessage } from '../shared/assistance'
import { companionMenu, createTray } from './menu'
import { place } from './placement'
import { load, save, update } from './preferences'
import { makeCompanion, makeSettings } from './windows'

app.setName('Pip')
protocol.registerSchemesAsPrivileged([
  { scheme: 'pip', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  void app.whenReady().then(start).catch(error => {
    console.error('Could not start Pip', error)
    app.quit()
  })
}

function start() {
  if (process.platform === 'darwin') app.setActivationPolicy('accessory')
  protectContent()

  const file = join(app.getPath('userData'), 'preferences.json')
  const learningFile = join(app.getPath('userData'), 'learning.json')
  const state = load(file)
  const learning = loadLearning(learningFile)
  let ready = false
  let idle = false
  let saveFailed = false
  let writing: NodeJS.Timeout | undefined
  let idleCheck: NodeJS.Timeout | undefined
  let glideTimer: NodeJS.Timeout | undefined
  let approach: Approach | null = null
  let drag: { origin: Point; start: Point } | undefined
  let settings: BrowserWindow | undefined
  let editor = disconnected
  let lastLearnedHint: string | undefined
  let chat: ChatState = { open: false, expanded: false, busy: false, mode: 'offline', messages: [] }
  let history: ChatMessage[] = []
  let pending: AbortController | undefined
  let position = placement(state.position)
  const buddy = makeCompanion(position.bounds)
  const tray = createTray()

  function panelMode() {
    if (chat.open) return chat.expanded ? 'chat-lg' as const : 'chat' as const
    if (editor.hint || editor.terminal) return true
    return false
  }

  function placement(point: Point | null) {
    const display = point ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay()
    return place(state.preferences, point, display.workArea, panelMode())
  }

  function snapshot(): Snapshot {
    const source = chat.open ? link.forChat() : editor
    return { layout: position.layout, approach, preferences: state.preferences, idle, saveFailed, editor: source, chat }
  }

  function send(channel: 'pip:hello' | 'pip:state' | 'pip:fixed') {
    for (const win of [buddy, settings]) {
      if (win && !win.isDestroyed()) win.webContents.send(channel, snapshot())
    }
  }

  void probeOllama(state.preferences.aiModel).then(res => {
    const mode = res.available ? 'ollama' : 'offline'
    if (chat.mode !== mode) {
      chat = { ...chat, mode }
      send('pip:state')
    }
  })

  function errorTarget() {
    const p = state.preferences
    if (!p.followErrors || p.errorMotion === 'stay' || chat.open || idle || p.sleeping ||
        !p.visible || !p.assistance || p.silent || (!editor.hint && !editor.terminal)) return null
    const base = state.position
    const display = base ? screen.getDisplayNearestPoint(base) : screen.getPrimaryDisplay()
    const area = display.workArea
    // The editor supplies a line number, not global screen coordinates.
    const line = problemLine(editor)
    const lineOffset = line
      ? Math.min(area.height * .76, Math.max(180, line * 20 + 140))
      : area.height * .62
    return {
      x: Math.round(area.x + area.width * 0.42),
      y: Math.round(area.y + lineOffset)
    }
  }

  function stopGlide() {
    clearInterval(glideTimer)
    glideTimer = undefined
    approach = null
  }

  // Only a manual move changes the saved resting spot.
  function showAt(point: Point | null) {
    position = placement(point)
    buddy.setBounds(position.bounds)
  }

  function glideTo(target: Point | null, animate = true) {
    stopGlide()
    const { motion, glideMs } = state.preferences
    const dest = placement(target ?? state.position).anchor
    const start = position.anchor
    const dx = dest.x - start.x
    const dy = dest.y - start.y
    const direction = dest.x > placement(state.position).anchor.x ? 'right' : 'left'
    const arrive = () => {
      stopGlide()
      if (target) approach = { phase: 'arrived', direction }
      showAt(dest)
    }
    if (!animate || motion === 0 || Math.hypot(dx, dy) < 6 ||
        systemPreferences.getAnimationSettings().prefersReducedMotion) {
      arrive()
      return
    }
    if (target) approach = { phase: 'moving', direction: dx === 0 ? direction : dx > 0 ? 'right' : 'left' }
    showAt(start)
    const started = performance.now()
    glideTimer = setInterval(() => {
      const progress = (performance.now() - started) / glideMs
      if (progress >= 1) {
        arrive()
        send('pip:state')
        return
      }
      // Ease in and out. Feet and body move independently inside the renderer.
      const t = progress * progress * (3 - 2 * progress)
      const old = position.layout
      showAt({ x: Math.round(start.x + dx * t), y: Math.round(start.y + dy * t) })
      const { left, top, bubbleBelow } = position.layout
      if (left !== old.left || top !== old.top || bubbleBelow !== old.bubbleBelow) send('pip:state')
    }, 16)
  }

  const link = startEditorLink(app.getPath('userData'), optionsFor(state.preferences, idle), next => {
    const beforePanel = panelMode()
    const prevHintId = editor.hint?.id
    const prevLine = editor.hint?.line
    const prevTerminal = editor.terminal
    editor = next
    if (next.hint && next.hint.id !== lastLearnedHint) {
      lastLearnedHint = next.hint.id
      noteMistake(learning, next.hint.rule)
      saveLearning(learningFile, learning)
    }
    const changed = prevHintId !== next.hint?.id || prevLine !== next.hint?.line ||
      (!next.hint && prevTerminal !== next.terminal)
    if (!drag && !chat.open && changed) {
      glideTo(errorTarget(), !idle && state.preferences.visible && !state.preferences.sleeping)
    } else if (beforePanel !== panelMode()) {
      showAt(position.anchor)
    }
    send('pip:state')
  }, () => send('pip:fixed'))

  function flush() {
    if (!writing) return
    clearTimeout(writing)
    writing = undefined
    const failedBefore = saveFailed
    try {
      save(file, state)
      saveFailed = false
    } catch {
      saveFailed = true
      console.warn('Could not save Pip preferences.')
    }
    if (failedBefore !== saveFailed) send('pip:state')
  }

  function saveSoon() {
    clearTimeout(writing)
    writing = setTimeout(flush, 250)
  }

  function move(point: Point | null) {
    showAt(point)
    state.position = position.anchor
  }

  function showSettings() {
    if (!settings) {
      settings = makeSettings()
      settings.once('closed', () => { settings = undefined })
    } else {
      if (settings.isMinimized()) settings.restore()
      settings.show()
      settings.focus()
    }
  }

  function openChat() {
    if (!state.preferences.visible || state.preferences.sleeping) {
      change({ visible: true, sleeping: false })
    }
    if (idle) {
      idle = false
      link.configure(optionsFor(state.preferences, idle))
    }
    stopGlide()
    chat = { ...chat, open: true }
    buddy.setFocusable(true)
    buddy.focus()
    showAt(state.position)
    send('pip:state')
  }

  function menu() {
    return companionMenu(state.preferences, {
      ask: openChat,
      settings: showSettings,
      change,
      reposition() {
        state.position = null
        change({ visible: true }, true)
      }
    })
  }

  // An elapsed seconds count is enough. No keyboard listeners or screen access.
  function checkIdle() {
    const next = powerMonitor.getSystemIdleTime() >= 180
    if (idle !== next) {
      idle = next
      link.configure(optionsFor(state.preferences, idle))
      send('pip:state')
    }
  }

  function applyVisibility() {
    const { visible, sleeping } = state.preferences
    clearInterval(idleCheck)
    idle = false
    if (visible && !sleeping) {
      checkIdle()
      idleCheck = setInterval(checkIdle, 15_000)
    }
    if (ready && visible && !buddy.isVisible()) buddy.showInactive()
    if (!visible) {
      drag = undefined
      buddy.setIgnoreMouseEvents(true, { forward: true })
      buddy.hide()
    }
    tray.setContextMenu(menu())
  }

  function change(changes: Partial<Preferences>, reposition = false) {
    const before = state.preferences
    const next = update(before, changes)
    state.preferences = next
    if (reposition || before.character !== next.character || before.size !== next.size ||
        before.motion !== next.motion || before.followErrors !== next.followErrors ||
        before.errorMotion !== next.errorMotion) {
      if (reposition) move(null)
      glideTo(errorTarget(), false)
    }
    if (before.visible !== next.visible || before.sleeping !== next.sleeping) applyVisibility()
    link.configure(optionsFor(next, idle))
    send('pip:state')
    saveSoon()
  }

  connect({
    windowFor: role => role === 'settings' ? settings : buddy,
    snapshot,
    change,
    hint: link.action,
    toggleChat(open) {
      const next = open ?? !chat.open
      if (chat.open === next) return
      if (next) return openChat()
      link.clearTerminal()
      chat = { ...chat, open: false }
      buddy.setFocusable(false)
      glideTo(errorTarget())
      send('pip:state')
    },
    toggleChatSize(expanded) {
      const next = expanded ?? !chat.expanded
      if (chat.expanded === next) return
      chat = { ...chat, expanded: next }
      showAt(position.anchor)
      send('pip:state')
    },
    clearChat() {
      if (chat.open) {
        pending?.abort()
        pending = undefined
        history = []
        chat = { ...chat, messages: [], busy: false }
      }
      link.clearTerminal()
      send('pip:state')
    },
    ask(raw) {
      const prompt = raw.trim().slice(0, 1000)
      if (!prompt || chat.busy) return
      if (!chat.open) openChat()
      const turn = rememberTurn(learningFile, learning, prompt)
      // Memory controls stay out of model history. A forgotten detail must
      // not sneak back in through a previous answer in the visible thread.
      if (turn.forget) history = []
      const user: ChatMessage = { role: 'user', text: prompt }
      const messages = [...chat.messages.slice(-78), user]
      if (turn.reply) {
        chat = { ...chat, messages: [...messages, { role: 'pip', text: turn.reply }] }
        send('pip:state')
        return
      }
      const request = new AbortController()
      pending = request
      chat = { ...chat, busy: true, messages }
      send('pip:state')
      void askAssistant(prompt, {
        editor: link.forChat(),
        code: link.code(),
        history,
        model: state.preferences.aiModel,
        learning,
        signal: request.signal
      }).then(({ reply, mode }) => {
        if (request.signal.aborted) return
        pending = undefined
        const answer: ChatMessage = { role: 'pip', text: reply }
        history = [...history.slice(-8), user, answer]
        chat = {
          ...chat,
          busy: false,
          mode,
          messages: [...messages, answer]
        }
        send('pip:state')
      })
    },
    restoreDefaults: () => change(defaults),
    menu: () => menu().popup({ window: buddy }),
    sayHello() {
      if (state.preferences.sleeping) change({ sleeping: false })
      if (idle) {
        idle = false
        link.configure(optionsFor(state.preferences, idle))
        send('pip:state')
      }
      send('pip:hello')
    },
    hit(over) {
      if (drag || !state.preferences.visible) return
      if (over) buddy.setIgnoreMouseEvents(false)
      else buddy.setIgnoreMouseEvents(true, { forward: true })
    },
    drag(phase, point) {
      if (phase === 'start') {
        stopGlide()
        drag = { origin: position.anchor, start: point }
        buddy.setIgnoreMouseEvents(false)
        send('pip:state')
        return
      }
      if (!drag) return
      const old = position.layout
      if (phase !== 'cancel') {
        move({
          x: drag.origin.x + point.x - drag.start.x,
          y: drag.origin.y + point.y - drag.start.y
        })
      }
      // Most moves only change the native window, not the React tree.
      const { left, top, bubbleBelow } = position.layout
      if (left !== old.left || top !== old.top || bubbleBelow !== old.bubbleBelow) send('pip:state')
      if (phase === 'end' || phase === 'cancel') {
        drag = undefined
        saveSoon()
      }
    }
  })

  function reflow() {
    state.position = placement(state.position).anchor
    glideTo(errorTarget(), false)
    send('pip:state')
    saveSoon()
  }
  screen.on('display-metrics-changed', reflow)
  screen.on('display-removed', reflow)
  screen.on('display-added', reflow)
  powerMonitor.on('resume', () => {
    if (state.preferences.visible && !state.preferences.sleeping) checkIdle()
    reflow()
  })
  app.on('before-quit', flush)
  app.on('before-quit', stopGlide)
  app.on('before-quit', link.stop)
  app.on('second-instance', showSettings)
  app.on('activate', () => {
    if (ready) showSettings()
  })
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Pip', submenu: [
      { label: 'Pip Settings…', accelerator: 'CmdOrCtrl+,', click: showSettings },
      { role: 'close' },
      { role: 'quit' }
    ] }
  ]))
  buddy.once('ready-to-show', () => {
    ready = true
    applyVisibility()
  })
  buddy.on('closed', () => app.quit())
  return loadView(buddy, 'companion')
}
