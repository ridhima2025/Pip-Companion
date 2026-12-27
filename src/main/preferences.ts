import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Point } from '../shared/bridge'
import { characters, defaults, errorMotions, limits, themes, type Preferences } from '../shared/catalog'
import { clamp } from './placement'

export interface Saved {
  preferences: Preferences
  position: Point | null
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input)
}

export function isPoint(input: unknown): input is Point {
  return isRecord(input) && Number.isSafeInteger(input.x) && Number.isSafeInteger(input.y)
}

// Both the saved file and messages from the UI cross a trust boundary.
export function update(current: Preferences, changes: unknown): Preferences {
  const next = { ...current }
  if (!isRecord(changes)) return next
  if (typeof changes.character === 'string' && Object.hasOwn(characters, changes.character)) {
    next.character = changes.character as Preferences['character']
  }
  if (typeof changes.theme === 'string' && Object.hasOwn(themes, changes.theme)) {
    next.theme = changes.theme as Preferences['theme']
  }
  if (typeof changes.errorMotion === 'string' && Object.hasOwn(errorMotions, changes.errorMotion)) {
    next.errorMotion = changes.errorMotion as Preferences['errorMotion']
    next.followErrors = next.errorMotion !== 'stay'
  }
  for (const key of ['size', 'opacity', 'motion', 'pauseMs', 'glideMs'] as const) {
    const value = changes[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    const { min, max } = limits[key]
    next[key] = clamp(Math.round(value), min, max)
  }
  for (const key of ['comments', 'visible', 'sleeping', 'assistance', 'silent', 'includeWarnings', 'followErrors'] as const) {
    if (typeof changes[key] === 'boolean') next[key] = changes[key]
  }
  if (changes.chatTheme === 'light' || changes.chatTheme === 'dark') {
    next.chatTheme = changes.chatTheme
  }
  if (typeof changes.aiModel === 'string') {
    const clean = changes.aiModel.trim()
    if (/^[\w.:/-]{1,80}$/.test(clean)) next.aiModel = clean
  }
  return next
}

export function load(path: string): Saved {
  try {
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (isRecord(data)) {
      return {
        preferences: update(defaults, data.preferences),
        position: isPoint(data.position) ? { x: data.position.x, y: data.position.y } : null
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn('Pip could not read its preferences. Using defaults.')
    }
  }
  return { preferences: { ...defaults }, position: null }
}

export function save(path: string, state: Saved) {
  mkdirSync(dirname(path), { recursive: true })
  // Replace the file in one step so closing Pip cannot leave half a JSON file.
  const temp = path + '.tmp'
  writeFileSync(temp, JSON.stringify(state, null, 2), { mode: 0o600 })
  renameSync(temp, path)
}
