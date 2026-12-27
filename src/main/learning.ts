import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { rules, type Rule } from '../shared/assistance'
import { learnFromChat, readMemory, type ChatMemory } from './memory'

export interface LearningProfile {
  mistakes: Partial<Record<Rule, number>>
  style: 'casual' | 'balanced'
  sessions: number
  memory: ChatMemory
}

export function newProfile(): LearningProfile {
  return { mistakes: {}, style: 'casual', sessions: 1, memory: readMemory() }
}

export function loadLearning(path: string): LearningProfile {
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<LearningProfile>
    const profile = newProfile()
    for (const rule of rules) {
      const count = raw.mistakes?.[rule]
      if (count && Number.isSafeInteger(count) && count > 0) profile.mistakes[rule] = count
    }
    if (raw.style === 'balanced') profile.style = 'balanced'
    if (raw.sessions && Number.isSafeInteger(raw.sessions) && raw.sessions > 0) profile.sessions = raw.sessions + 1
    profile.memory = readMemory(raw.memory)
    return profile
  } catch {
    return newProfile()
  }
}

export function saveLearning(path: string, profile: LearningProfile) {
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temp = path + '.tmp'
    writeFileSync(temp, JSON.stringify(profile, null, 2), { mode: 0o600 })
    renameSync(temp, path)
    return true
  } catch {
    return false
  }
}

export function noteMistake(profile: LearningProfile, rule: Rule) {
  profile.mistakes[rule] = (profile.mistakes[rule] ?? 0) + 1
}

export function rememberTurn(path: string, profile: LearningProfile, prompt: string) {
  const before = JSON.stringify(profile)
  const turn = learnFromChat(profile.memory, prompt)
  if (turn.reset) Object.assign(profile, newProfile())
  if (!turn.reply) noteUserStyle(profile, prompt)
  if (before !== JSON.stringify(profile) && !saveLearning(path, profile)) {
    return { ...turn, reply: 'I can use that for now, but I couldn’t update my saved memory on this device.' }
  }
  return turn
}

export function noteUserStyle(profile: LearningProfile, text: string) {
  const casual = /\b(bro|yr|yaar|idk|wht|u|ur|ig|smthg|plz|pls|thx|nah|yea)\b/i.test(text)
  if (casual) profile.style = 'casual'
  else if (text.split(/\s+/).length > 14) profile.style = 'balanced'
}

export function learningSummary(profile: LearningProfile) {
  const top = Object.entries(profile.mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .filter(([, count]) => count >= 2)
    .map(([rule, count]) => `${rule} (${count}x)`)
  return {
    style: profile.style,
    recurring: top,
    memory: profile.memory
  }
}
