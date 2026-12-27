import { rules, type DesktopMessage, type EditorMessage, type FileInfo } from '../shared/assistance'
import { limits } from '../shared/catalog'

function fields<K extends string>(value: unknown, keys: readonly K[]): value is Record<K, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

export function validFile(file: unknown): file is FileInfo {
  return fields(file, ['name', 'language']) &&
    typeof file.name === 'string' && file.name.length > 0 && file.name.length <= 120 &&
    !/[\\/\p{Cc}\p{Cf}]/u.test(file.name) &&
    typeof file.language === 'string' && /^[\w.+#-]{1,40}$/.test(file.language)
}

function identifier(id: unknown) {
  return typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
}

export function validEditorMessage(message: unknown): message is EditorMessage {
  if (!message || typeof message !== 'object' || !('type' in message)) return false
  switch (message.type) {
    case 'hello':
      return fields(message, ['type', 'version', 'editor', 'token']) && message.version === 1 &&
        (message.editor === 'VS Code' || message.editor === 'VSCodium') &&
        typeof message.token === 'string' && /^[a-f0-9]{64}$/.test(message.token)
    case 'focus':
      return fields(message, ['type', 'file']) && (message.file === null || validFile(message.file))
    case 'hint': {
      if (!fields(message, ['type', 'hint'])) return false
      const hint = message.hint
      return fields(hint, ['id', 'line', 'severity', 'rule']) && identifier(hint.id) &&
        (hint.severity === 'error' || hint.severity === 'warning') &&
        typeof hint.line === 'number' && Number.isSafeInteger(hint.line) &&
        hint.line > 0 && hint.line <= 10_000_000 && rules.some(rule => rule === hint.rule)
    }
    case 'context':
      return fields(message, ['type', 'code']) &&
        typeof message.code === 'string' && message.code.length <= 24_000
    case 'terminal': {
      if (!fields(message, ['type', 'terminal'])) return false
      const t = message.terminal
      return fields(t, ['command', 'output', 'exitCode']) &&
        typeof t.command === 'string' && t.command.length <= 500 &&
        typeof t.output === 'string' && t.output.length <= 8000 &&
        typeof t.exitCode === 'number' && Number.isSafeInteger(t.exitCode)
    }
    case 'away': case 'typing': case 'clear': case 'fixed':
      return fields(message, ['type'])
    default: return false
  }
}

export function validDesktopMessage(message: unknown): message is DesktopMessage {
  if (!message || typeof message !== 'object' || !('type' in message)) return false
  if (message.type === 'navigate' || message.type === 'dismiss') {
    return fields(message, ['type', 'id']) && identifier(message.id)
  }
  if (message.type !== 'options' || !fields(message, ['type', 'options'])) return false
  const p = message.options
  return fields(p, ['assistance', 'silent', 'includeWarnings', 'pauseMs']) &&
    typeof p.assistance === 'boolean' && typeof p.silent === 'boolean' &&
    typeof p.includeWarnings === 'boolean' && typeof p.pauseMs === 'number' &&
    Number.isInteger(p.pauseMs) && p.pauseMs >= limits.pauseMs.min && p.pauseMs <= limits.pauseMs.max
}
