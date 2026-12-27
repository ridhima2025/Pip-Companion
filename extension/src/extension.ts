import { randomBytes } from 'node:crypto'
import { basename } from 'node:path'
import * as vscode from 'vscode'
import type { DesktopMessage, EditorName, EditorOptions, FileInfo, Hint } from '../../src/shared/assistance'
import { connectDesktop } from './client'
import { best, classify, type Problem } from './rules'

interface ActiveHint {
  id: string
  uri: string
  problem: Problem
}

function editorName(): EditorName {
  return vscode.env.appName.toLowerCase().includes('codium') ? 'VSCodium' : 'VS Code'
}

function fileInfo(doc: vscode.TextDocument | undefined): FileInfo | null {
  if (!doc || (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'untitled')) return null
  const raw = doc.isUntitled ? 'Untitled' : basename(doc.fileName)
  const name = raw.replace(/[\\/\p{Cc}\p{Cf}]/gu, '').slice(0, 120) || 'Untitled'
  const language = /^[\w.+#-]{1,40}$/.test(doc.languageId) ? doc.languageId : 'plaintext'
  return { name, language }
}

function stripAnsi(text: string) {
  return text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '')
}

function sendContext(link: ReturnType<typeof connectDesktop>, doc: vscode.TextDocument | undefined) {
  if (!doc || !fileInfo(doc)) return
  const code = doc.getText().slice(0, 24_000)
  link.post({ type: 'context', code })
}

function problemKey(uri: string, p: Problem) {
  return `${uri}:${p.line}:${p.column}:${p.rule}:${p.severity}`
}

export function activate(context: vscode.ExtensionContext) {
  let options: EditorOptions = { assistance: true, pauseMs: 2000, silent: false, includeWarnings: false }
  let connected = false
  let pauseTimer: NodeJS.Timeout | undefined
  let active: ActiveHint | undefined
  let needsHint = false
  let failedRun: { terminal: vscode.Terminal; command: string } | undefined
  const dismissed = new Set<string>()

  const highlight = vscode.window.createTextEditorDecorationType({
    isWholeLine: true,
    backgroundColor: 'rgba(120, 165, 255, 0.12)',
    overviewRulerColor: 'rgba(120, 165, 255, 0.65)',
    overviewRulerLane: vscode.OverviewRulerLane.Right
  })

  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100)
  status.command = 'pipLive.status'
  function updateStatus() {
    status.text = connected ? '$(sparkle) Pip' : '$(circle-slash) Pip'
    status.tooltip = connected
      ? 'Pip is connected locally'
      : 'Waiting for Pip desktop app'
    status.show()
  }
  updateStatus()

  function clearDecoration(editor?: vscode.TextEditor) {
    const target = editor ?? vscode.window.activeTextEditor
    if (target) target.setDecorations(highlight, [])
  }

  function applyDecoration(hint: ActiveHint) {
    const editor = vscode.window.activeTextEditor
    if (!editor || editor.document.uri.toString() !== hint.uri) return
    const line = Math.min(hint.problem.line, Math.max(0, editor.document.lineCount - 1))
    const range = new vscode.Range(line, hint.problem.column, line, hint.problem.end)
    editor.setDecorations(highlight, [range])
  }

  function sendFocus() {
    if (!connected || !options.assistance) return
    const editor = vscode.window.activeTextEditor
    const info = vscode.window.state.focused ? fileInfo(editor?.document) : null
    if (!vscode.window.state.focused) {
      link.post({ type: 'away' })
      return
    }
    link.post({ type: 'focus', file: info })
    failedRun = undefined
    needsHint = true
    sendContext(link, editor?.document)
  }

  function collectProblems(doc: vscode.TextDocument): Problem[] {
    const diagnostics = vscode.languages.getDiagnostics(doc.uri)
    const problems: Problem[] = []
    for (const d of diagnostics) {
      if (d.severity !== vscode.DiagnosticSeverity.Error &&
          d.severity !== vscode.DiagnosticSeverity.Warning) continue
      const severity = d.severity === vscode.DiagnosticSeverity.Error ? 'error' : 'warning'
      const code = typeof d.code === 'object' ? String(d.code.value) : d.code !== undefined ? String(d.code) : ''
      problems.push({
        rule: classify(doc.languageId, d.message, code, severity),
        severity,
        line: d.range.start.line,
        column: d.range.start.character,
        end: d.range.end.character
      })
    }
    return best(problems, options.includeWarnings)
  }

  function evaluate() {
    clearTimeout(pauseTimer)
    if (!connected || !options.assistance || options.silent || !vscode.window.state.focused) return
    const editor = vscode.window.activeTextEditor
    const info = fileInfo(editor?.document)
    if (!editor || !info) return

    const uri = editor.document.uri.toString()
    sendContext(link, editor.document)
    const ranked = collectProblems(editor.document)
    const top = ranked.find(p => !dismissed.has(problemKey(uri, p)))

    if (!top) {
      if (active && active.uri === uri) {
        active = undefined
        clearDecoration(editor)
        link.post({ type: 'fixed' })
      }
      return
    }

    // A focus change hides the old hint on the desktop. Publish it again
    // after the pause if it still exists, without counting a second mistake.
    const same = active && active.uri === uri && problemKey(uri, active.problem) === problemKey(uri, top)
      ? active : undefined
    if (same && !needsHint) return
    needsHint = false
    const id = same?.id ?? randomBytes(16).toString('hex')
    const hint: Hint = { id, line: top.line + 1, severity: top.severity, rule: top.rule }
    active = { id, uri, problem: top }
    applyDecoration(active)
    link.post({ type: 'hint', hint })
  }

  function scheduleEvaluation() {
    clearTimeout(pauseTimer)
    if (!connected || !options.assistance || options.silent || !vscode.window.state.focused) return
    pauseTimer = setTimeout(evaluate, options.pauseMs)
  }

  function onDesktopMessage(message: DesktopMessage) {
    if (message.type === 'options') {
      connected = true
      options = message.options
      updateStatus()
      sendFocus()
      if (!options.assistance || options.silent) {
        clearTimeout(pauseTimer)
        failedRun = undefined
        active = undefined
        clearDecoration()
        link.post({ type: 'clear' })
      } else {
        scheduleEvaluation()
      }
      return
    }

    if (!active || message.id !== active.id) return
    if (message.type === 'dismiss') {
      dismissed.add(problemKey(active.uri, active.problem))
      active = undefined
      clearDecoration()
      scheduleEvaluation()
      return
    }

    if (message.type === 'navigate') {
      const target = vscode.window.visibleTextEditors.find(
        e => e.document.uri.toString() === active?.uri
      ) ?? vscode.window.activeTextEditor
      if (!target) return
      const line = Math.min(active.problem.line, Math.max(0, target.document.lineCount - 1))
      const pos = new vscode.Position(line, active.problem.column)
      const range = new vscode.Range(pos, new vscode.Position(line, Math.max(active.problem.column, active.problem.end)))
      target.selection = new vscode.Selection(pos, pos)
      target.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport)
      void vscode.window.showTextDocument(target.document, target.viewColumn, false)
    }
  }

  const link = connectDesktop(
    editorName(),
    onDesktopMessage,
    () => {
      connected = false
      active = undefined
      failedRun = undefined
      clearTimeout(pauseTimer)
      clearDecoration()
      updateStatus()
    }
  )

  context.subscriptions.push(
    highlight,
    status,
    { dispose: () => { clearTimeout(pauseTimer); link.dispose() } },
    vscode.window.onDidChangeActiveTextEditor(() => {
      active = undefined
      clearDecoration()
      sendFocus()
      scheduleEvaluation()
    }),
    vscode.window.onDidChangeWindowState(state => {
      if (state.focused) {
        sendFocus()
        scheduleEvaluation()
      } else {
        clearTimeout(pauseTimer)
        link.post({ type: 'away' })
      }
    }),
    vscode.workspace.onDidChangeTextDocument(event => {
      const editor = vscode.window.activeTextEditor
      if (!editor || event.document !== editor.document || !fileInfo(event.document)) return
      if (event.contentChanges.length === 0) return
      active = undefined
      clearDecoration(editor)
      if (connected && options.assistance && vscode.window.state.focused) {
        link.post({ type: 'typing' })
        scheduleEvaluation()
      }
    }),
    vscode.languages.onDidChangeDiagnostics(event => {
      const editor = vscode.window.activeTextEditor
      if (!editor || !event.uris.some(u => u.toString() === editor.document.uri.toString())) return
      scheduleEvaluation()
    }),
    vscode.commands.registerCommand('pipLive.status', () => {
      void vscode.window.showInformationMessage(
        connected
          ? 'Pip is connected to your desktop companion.'
          : 'Pip is waiting for the desktop app to open.'
      )
    }),
    vscode.commands.registerCommand('pipLive.reconnect', () => {
      link.reconnect()
    }),
    ...('onDidEndTerminalShellExecution' in vscode.window
      ? [vscode.window.onDidEndTerminalShellExecution(async event => {
          if (!connected || !options.assistance || options.silent) return
          if (event.exitCode === undefined) return
          if (event.exitCode === 0) {
            // Only a successful retry of the failed command clears its notice.
            // No output or command text from a successful run leaves the editor.
            if (failedRun && event.terminal === failedRun.terminal &&
                event.execution.commandLine.value.slice(0, 500).trim() === failedRun.command) {
              failedRun = undefined
              link.post({ type: 'terminal', terminal: { command: '', output: '', exitCode: 0 } })
            }
            return
          }
          const chunks: string[] = []
          try {
            for await (const data of event.execution.read()) {
              chunks.push(data)
              if (chunks.join('').length > 16_000) break
            }
          } catch {
            // Shell stream may not be available on every terminal.
          }
          const command = (event.execution.commandLine?.value ?? '').slice(0, 500)
          const output = stripAnsi(chunks.join('')).trim().slice(-6000)
          if (!connected || !options.assistance || options.silent || (!output && !command)) return
          failedRun = { terminal: event.terminal, command: command.trim() }
          sendContext(link, vscode.window.activeTextEditor?.document)
          link.post({
            type: 'terminal',
            terminal: { command, output, exitCode: event.exitCode }
          })
        })]
      : [])
  )
}

export function deactivate() {}
