import type { Preferences } from './catalog'

export const rules = [
  'semicolon', 'colon', 'indent', 'bracket', 'quote', 'name', 'type', 'return',
  'value', 'compare', 'unused', 'include', 'import', 'argument', 'redefine',
  'uninitialised', 'division', 'syntax', 'error', 'warning'
] as const

export type Rule = typeof rules[number]
export type Severity = 'error' | 'warning'
export type EditorName = 'VSCodium' | 'VS Code'
export interface FileInfo { name: string; language: string }
export interface Hint { id: string; line: number; severity: Severity; rule: Rule }
export interface TerminalError { command: string; output: string; exitCode: number }

// Compiler messages and Python tracebacks put the useful line in different places.
export function terminalProblem({ output }: TerminalError) {
  const compiler = output.match(/:(\d+)(?::\d+)?:\s*(?:fatal )?error(?: \w+)?:\s*(.+)/i)
  const traceback = Array.from(output.matchAll(/\bline (\d+)\b/gi)).at(-1)
  const line = Number(compiler?.[1] ?? traceback?.[1])
  const reason = compiler?.[2] ?? output.trim().split('\n').at(-1)
  return {
    line: Number.isSafeInteger(line) && line > 0 && line <= 10_000_000 ? line : undefined,
    reason: reason?.trim().slice(0, 240)
  }
}

export function problemLine({ hint, terminal }: EditorView) {
  return hint?.line ?? (terminal ? terminalProblem(terminal).line : undefined)
}
export interface ChatMessage { role: 'user' | 'pip'; text: string }
export type HintAction = 'navigate' | 'dismiss' | 'expand' | 'collapse'
export type EditorOptions = Pick<Preferences, 'assistance' | 'pauseMs' | 'silent' | 'includeWarnings'>

export interface EditorView {
  status: 'waiting' | 'connected' | 'unavailable'
  editor: EditorName | null
  file: FileInfo | null
  typing: boolean
  hint: Hint | null
  expanded: boolean
  terminal: TerminalError | null
}

export const disconnected: EditorView = {
  status: 'waiting', editor: null, file: null, typing: false, hint: null, expanded: false, terminal: null
}

// The editor owns all document references and ranges. The only way back to
// one is the random ID of the suggestion it just offered.
export type EditorMessage =
  | { type: 'hello'; version: 1; editor: EditorName; token: string }
  | { type: 'focus'; file: FileInfo | null }
  | { type: 'away' | 'typing' | 'clear' | 'fixed' }
  | { type: 'hint'; hint: Hint }
  | { type: 'context'; code: string }
  | { type: 'terminal'; terminal: TerminalError }
export type DesktopMessage =
  | { type: 'options'; options: EditorOptions }
  | { type: 'navigate' | 'dismiss'; id: string }

export function optionsFor(p: Preferences, idle: boolean): EditorOptions {
  return {
    assistance: p.assistance && p.visible && !p.sleeping && !idle,
    pauseMs: p.pauseMs, silent: p.silent, includeWarnings: p.includeWarnings
  }
}

export function displayLanguage(id: string) {
  const labels: Record<string, string> = {
    c: 'C', cpp: 'C++', python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript',
    javascriptreact: 'JSX', typescriptreact: 'TSX', plaintext: 'Plain text'
  }
  return Object.hasOwn(labels, id) ? labels[id] : id
}
