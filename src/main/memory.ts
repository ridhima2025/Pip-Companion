// Only the user's own words can update these fields. Never learn from code,
// terminal output, model replies or a copy of the conversation.
export interface ChatMemory {
  name?: string
  topic?: string
  detail?: 'short' | 'step by step' | 'detailed'
  examples?: boolean
  notes: string[]
}

const maxNotes = 8
const privateText = /\b(?:password|passcode|pin|api[ _-]?key|token|secret|private key|credit card|ssn)\b|https?:\/\/|@|\d{7}|[<>{};=\x60\\/\p{Cc}\p{Cf}]/iu

function safe(value: unknown, limit: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= limit && !privateText.test(value)
}

export function readMemory(raw?: Partial<ChatMemory>): ChatMemory {
  const memory: ChatMemory = { notes: [] }
  if (safe(raw?.name, 40)) memory.name = raw.name
  if (safe(raw?.topic, 64)) memory.topic = raw.topic
  if (raw?.detail === 'short' || raw?.detail === 'step by step' || raw?.detail === 'detailed') {
    memory.detail = raw.detail
  }
  if (typeof raw?.examples === 'boolean') memory.examples = raw.examples
  if (Array.isArray(raw?.notes)) memory.notes = raw.notes.filter(note => safe(note, 120)).slice(-maxNotes)
  return memory
}

type ChatPreferences = Omit<ChatMemory, 'notes'>

function preferencesText({ detail, examples }: ChatPreferences) {
  const style = detail === 'step by step' ? 'step-by-step' : detail
  const format = style ? style + ' explanations' : 'explanations'
  if (examples === undefined) return format
  return format + (examples ? ' with a small example' : ' without examples')
}

function describe(memory: ChatMemory) {
  const details: string[] = []
  if (memory.name) details.push('I call you ' + memory.name + '.')
  if (memory.topic) details.push('You’re learning ' + memory.topic + '.')
  if (memory.detail || memory.examples !== undefined) details.push('You prefer ' + preferencesText(memory) + '.')
  memory.notes.forEach((note, i) => details.push('\n' + (i + 1) + '. ' + note))
  return details.length
    ? details.join(' ') + '\n\nSay “forget my name”' + (memory.notes.length ? ', “forget note 1”' : '') + ' or “forget everything” to remove a memory.'
    : 'I haven’t saved anything about you yet. Try “Call me Sam” or “Remember I’m learning C”.'
}

function noteKey(text: string) {
  const key = text.toLowerCase().match(/^my (.+?) (?:is|are) /)?.[1]
  return key ?? text.toLowerCase()
}

function forget(memory: ChatMemory, what: string) {
  if (/^(?:everything|all|all about me|everything about me|me|(?:my |all )?memor(?:y|ies))$/.test(what)) {
    return { reset: true, reply: 'I’ve cleared my saved memories and learning history.' }
  }
  if (/^(?:my )?(?:name|nickname)$/.test(what)) delete memory.name
  else if (/^(?:my )?(?:topic|language|what i(?: am|'m) learning)$/.test(what)) delete memory.topic
  else if (/^(?:my )?(?:style|preferences|reply preferences)$/.test(what)) {
    delete memory.detail
    delete memory.examples
  } else {
    const number = what.match(/^note (\d+)$/)?.[1]
    const index = number ? Number(number) - 1 : memory.notes.findIndex(note => note.toLowerCase().includes(what))
    if (index < 0 || index >= memory.notes.length) return { reply: 'Which memory do you mean? Ask me what I remember to see the list.' }
    memory.notes.splice(index, 1)
  }
  return { reply: 'I’ve forgotten that.' }
}

interface MemoryTurn {
  reply?: string
  reset?: boolean
  forget?: boolean
}

// Resolve memory requests locally, even when no language model is running.
export function learnFromChat(memory: ChatMemory, prompt: string): MemoryTurn {
  const text = prompt.trim().replaceAll('’', "'").replace(/^(?:(?:hey|hi|hello)[, !]+)?(?:pip[, !]+)?(?:(?:please|actually)[, ]+)?/i, '')
    .replace(/^(?:(?:can|could|would|will) you|you can) (?:please )?(?=call me |forget |remember |clear |delete |erase |keep )/i, '')
    .replace(/[.!?]+$/, '').replace(/,? please$/i, '').trim()
  const lower = text.toLowerCase()
  const remove = lower.match(/^(?:forget|erase|clear|delete) (?:about )?(.+)$/)
  if (remove && /^(?:forget |(?:erase|clear|delete) (?:my )?memor)/.test(lower)) {
    return { ...forget(memory, remove[1]!), forget: true }
  }
  if (/^(?:what (?:do you (?:remember|know)|have you (?:saved|learned))(?: about me)?|(?:show|list) (?:me )?(?:your |my |saved )?memories|memory)$/.test(lower)) {
    return { reply: describe(memory) }
  }
  if (/^(?:what(?:'s| is) my (?:name|nickname)|(?:(?:do|can) you )?(?:know|remember) my name|what do you call me|who am i)$/.test(lower)) {
    return { reply: memory.name ? 'I call you ' + memory.name + '.' : 'What would you like me to call you?' }
  }
  if (/^(?:what am i (?:learning|studying)|do you remember what i(?:'m| am) learning)$/.test(lower)) {
    return { reply: memory.topic ? 'You’re learning ' + memory.topic + '.' : 'What are you learning right now?' }
  }
  const interests = lower.match(/^(?:what do i|do you remember what i) (like|love|enjoy)$/)
  if (interests) {
    const notes = memory.notes.filter(note => note.toLowerCase().startsWith('i ' + interests[1] + ' '))
    if (notes.length) return { reply: notes.map(note => note.replace(/^i /i, 'You ') + '.').join(' ') }
    if (memory.detail || memory.examples !== undefined) return { reply: 'You prefer ' + preferencesText(memory) + '.' }
    return { reply: 'I haven’t saved that yet. You can tell me with “Remember I ' + interests[1] + ' …”.' }
  }
  const question = lower.match(/^(?:what(?:'s| is| are)|who(?:'s| is)|do you remember) my (.+)$/)
  if (question) {
    const note = memory.notes.find(n => noteKey(n) === question[1])
    if (note) return { reply: note.replace(/^my /i, 'Your ') + '.' }
    return {}
  }

  const remember = text.match(/^remember(?: that)?[,: ]+(.+)$/i)
  if (!safe(text, 240)) {
    return remember ? { reply: 'I didn’t save that. Keep memories short and leave out private details, links and code.' } : {}
  }
  if (/\b(?:don't|do not|never) (?:save|remember|store|call)\b/i.test(text)) return {}
  const body = remember?.[1] ?? text
  const changes: ChatPreferences = {}
  const parts = body.split(/(?:[,.!] +(?:and )?| and )(?=(?:i |i'm |my |call |please |keep |use |explain |what|why|how|can |could |show |help |do ))/i)
  let hasRequest = false
  for (const part of parts) {
    const name = part.replace(/ from now on$/i, '')
      .match(/^(?:my name(?:'s| is)|(?:please )?call me|i go by|i like to be called) ([\p{L}\p{M}][\p{L}\p{M}'-]*(?: [\p{L}\p{M}'-]+){0,2})$/iu)?.[1]
    const topic = part.match(/^i(?:'m| am) (?:currently )?(?:learning|studying) ([\p{L}\p{M}\d +#'-]+)$/iu)?.[1]
    if (safe(name, 40)) {
      changes.name = name
    } else if (safe(topic, 64)) {
      changes.topic = topic
    } else if (/^i want\b/i.test(part) && !/\b(?:answers|replies|explanations|responses)\b/i.test(part)) {
      // “I want an example of a loop” is a question for this turn.
      hasRequest = true
    } else if (/^(?:i (?:like|prefer|learn best|want)|(?:please )?(?:keep (?:it|things|(?:your )?(?:answers|replies))|always|use (?:short|simple|examples)|explain (?:things|everything)))\b/i.test(part)) {
      const preference = /step[ -]by[ -]step/i.test(part) ? 'step by step' :
        /\b(short|shorter|brief|concise|simple|simpler)\b/i.test(part) ? 'short' :
        /\b(detailed|in depth|in-depth)\b/i.test(part) ? 'detailed' : undefined
      const style = preference && /\b(replies|answers|explanations|responses|things|it|explain|step|words|language)\b/i.test(part)
      const examples = /\bexamples?\b/i.test(part)
      if (style) changes.detail = preference
      if (examples) changes.examples = !/\b(?:no|without|skip|fewer)\b/i.test(part)
      if (!style && !examples) hasRequest = true
    } else hasRequest = true
  }
  if (Object.keys(changes).length) {
    Object.assign(memory, changes)
    if (hasRequest) return {}
    const { name, topic, detail, examples } = changes
    const greeting = name ? 'Got it, ' + name + '. ' : ''
    if (detail || examples !== undefined) {
      const subject = topic ? ' for ' + topic : ''
      return { reply: greeting + 'I’ll use ' + preferencesText(changes) + subject + '.' }
    }
    return { reply: topic ? greeting + 'I’ll remember you’re learning ' + topic + '.' : 'I’ll call you ' + name + '.' }
  }
  if (!remember) return {}
  if (!safe(body, 120)) return { reply: 'Could you shorten that to one sentence? I haven’t saved it yet.' }
  const notes = memory.notes.filter(note => noteKey(note) !== noteKey(body))
  memory.notes = [...notes, body].slice(-maxNotes)
  return { reply: 'I’ll remember that on this device.' }
}
