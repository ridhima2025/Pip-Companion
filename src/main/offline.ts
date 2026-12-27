import { problemLine, terminalProblem } from '../shared/assistance'
import { hintCopy } from '../shared/hints'
import type { AssistantContext } from './assistant'

// A pasted example belongs to this conversation. It takes precedence over
// any file the user happened to have open when they asked.
export function pastedCode(text: string) {
  const fenced = text.match(/```([\w+#-]*)\s*\n([\s\S]*?)```/)
  const lines = text.split('\n')
  const start = lines.findIndex(line => /^\s*(?:#include\b|int main\s*\(|(?:printf|print)\s*\(|(?:if|while|for|def|elif|class) .+[:)]?$|\w+\s*=[^=])/.test(line))
  if (!fenced && (lines.length < 2 || start < 0)) return
  const code = fenced?.[2] ?? lines.slice(start).join('\n')
  const language = fenced?.[1] || (/#include\b|\b(?:printf|main)\s*\(/.test(code) ? 'c' : 'python')
  return { code, language: language === 'py' ? 'python' : language }
}

function analyzeCodeOffline(code: string, language: string): string[] {
  const findings: string[] = []
  const clean = code.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, '""')
    .replace(language === 'python' ? /#[^\n]*/g : /\/\/[^\n]*/g, '')
  const lines = clean.split('\n')

  if (language === 'c' || language === 'cpp') {
    if (/\bprintf\s*\(/.test(clean) && !/#include\s*<stdio\.h>/.test(clean)) {
      findings.push('Add `#include <stdio.h>` above `main` so the compiler knows what `printf` does.')
    }
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i]!.trim()
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('#')) continue
      if (/^(if|else|for|while|switch|do)\b/.test(trimmed)) continue
      if (/[;{},:]$/.test(trimmed)) continue
      if (/\)\s*$/.test(trimmed) && !/\b(main|if|for|while|switch)\s*\(/.test(trimmed)) {
        findings.push(`Line ${i + 1} looks unfinished. Try adding \`;\` at the end.`)
      } else if (/^return\b/.test(trimmed)) {
        findings.push(`Line ${i + 1} is missing a semicolon \`;\` after \`return\`.`)
      }
    }
  }

  if (language === 'python') {
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i]!.trim()
      if (/^(if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(trimmed) &&
          !trimmed.includes(':') && !/[({[\\]$/.test(trimmed)) {
        findings.push(`Line ${i + 1} starts a block. Try adding \`:\` at the end.`)
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (/\b(if|while)\s*\([^=]*[^=!<>]=[^=][^)]*\)/.test(line)) {
      findings.push(`Line ${i + 1} uses \`=\` (assignment) inside a condition. Did you mean \`==\` to compare?`)
    }
  }

  let parens = 0
  let braces = 0
  for (const ch of clean) {
    if (ch === '(') parens++
    else if (ch === ')') parens--
    else if (ch === '{') braces++
    else if (ch === '}') braces--
  }
  if (parens !== 0) findings.push(parens > 0 ? 'There is an unclosed `(` somewhere in the file.' : 'There is an extra `)` with no matching `(`.')
  if (braces !== 0) findings.push(braces > 0 ? 'There is an unclosed `{` somewhere in the file.' : 'There is an extra `}` with no matching `{`.')

  return findings
}

// Use the matching source line for small, unambiguous edits. A compiler may
// point one line past the mistake, so check the shape of the statement too.
export function diagnostic(prompt: string, { editor, code }: AssistantContext) {
  const terminal = editor.terminal && terminalProblem(editor.terminal)
  const useTerminal = terminal && (!editor.hint || /\b(?:command|terminal|run)\b/i.test(prompt))
  const line = useTerminal ? terminal.line : problemLine(editor)
  const requested = Number(prompt.match(/\bline\s+(?:number\s+|#)?(\d+)/i)?.[1])
  // The person may be asking about a different line from the active error.
  if (requested && requested !== line) {
    return { line: requested, rule: undefined, terminal: null, requestedSource: code?.split('\n')[requested - 1]?.trim() }
  }
  const rule = useTerminal ? (/expected ['"]?;|semicolon/i.test(terminal.reason ?? '') ? 'semicolon' : undefined) : editor.hint?.rule
  const source = line && code ? code.split('\n')[line - 1]?.trim() : undefined
  const info = { line, rule, terminal: useTerminal ? terminal : null }
  if (!line || !source || source.length > 140 ||
      /[{}]|\/\/|#|[;:,\\(]$/.test(source)) return info
  if (rule === 'colon' && /^(?:async )?(?:if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(source)) {
    return { ...info, corrected: source + ':', reason: 'The colon tells Python the indented lines belong to this block.' }
  }
  if (rule === 'semicolon' && !/^(?:if|for|while|switch|else)\b/.test(source) &&
      /^(?:return\b|\w+\s*\(.*\)$|[\w *]+\s*=)/.test(source)) {
    return { ...info, corrected: source + ';', reason: 'The semicolon tells the compiler where this statement ends.' }
  }
  return info
}

function explainProblem(prompt: string, ctx: AssistantContext) {
  const { editor, code, learning } = ctx
  const problem = diagnostic(prompt, ctx)
  const { line, rule, terminal } = problem
  if ('requestedSource' in problem) {
    const source = problem.requestedSource
    if (source === undefined) return 'I can’t see line ' + line + '. Can you paste it here?'
    if (!source) return 'Line ' + line + ' is blank. Which nearby line did you mean?'
    const issue = analyzeCodeOffline(code!, editor.file?.language ?? '').find(text => text.startsWith('Line ' + line + ' '))
    if (issue) return issue
    const detail = /^(?:print|printf)\s*\(/.test(source) ? 'It prints a value.' :
      /^return\b/.test(source) ? 'It ends the function and sends the result back to where the function was called.' :
      'Which part would you like to work through?'
    return 'Line ' + line + ' is ' + quote(source) + '. ' + detail
  }
  if (line && rule) {
    const hint = hintCopy[rule]
    const brief = learning?.memory.detail === 'short' && !/\b(why|explain|more)\b/i.test(prompt)
    if ('corrected' in problem) {
      const punctuation = rule === 'colon' ? 'a colon' : 'a semicolon'
      if (/^why\b/i.test(prompt) && ctx.history.at(-1)?.text.includes(problem.corrected)) return problem.reason
      const edit = learning?.memory.examples === false ? '' : '\n' + quote(problem.corrected)
      return 'Line ' + line + ' needs ' + punctuation + ' at the end.' + (brief ? '' : ' ' + problem.reason) + edit
    }
    return 'Check line ' + line + '. ' + (brief ? hint.summary : hint.explain)
  }
  if (terminal) {
    if (terminal.reason) {
      return (line ? 'Start with line ' + line + '. ' : '') + 'The terminal says ' + quote(terminal.reason) + '.' +
        (line ? ' Check the line just above it too.' : ' What did you expect the command to do?')
    }
    return 'The command stopped with exit code ' + editor.terminal!.exitCode + '. Can you paste the first error it printed?'
  }
  if (!code) return 'Can you paste the line you’re looking at and what you expected it to do?'
  const finding = analyzeCodeOffline(code, editor.file?.language ?? '')
  if (finding.length) return finding[0]!
  if (/\b(?:cleaner|alternative|simplify|simpler)\b/i.test(prompt)) {
    return 'Look for a step you repeat. Giving it a name and putting it in a function can make the rest easier to read.'
  }
  return 'I couldn’t spot an obvious syntax issue in ' + (editor.file?.name || 'that code') + '. What did it print, and what were you expecting?'
}

const quote = (text: string) => '`' + text + '`'

const concepts = {
  loop: ['A loop repeats a step for you.', 'A loop can print each name in a list, one at a time.'],
  variable: ['A variable gives a value a name so you can use it later.', 'With ' + quote('score = 3') + ', ' + quote('score') + ' stands for the number 3.'],
  function: ['A function groups steps you can run by calling its name.', 'You might write ' + quote('double(4)') + ' to get 8.'],
  array: ['An array keeps several values in order.', 'In Python or C, position 0 holds the first value.'],
  pointer: ['A pointer stores the address of a value in memory.', 'In C, ' + quote('int *p = &score;') + ' makes ' + quote('p') + ' point to ' + quote('score') + '.'],
  recursion: ['Recursion is when a function calls itself with a smaller version of the same problem.', 'A countdown can print 3, call itself with 2, then 1, and stop at 0.']
} as const

export function offlineReply(prompt: string, ctx: AssistantContext, useEditor: boolean) {
  const text = prompt.trim().toLowerCase().replaceAll('’', "'")
  const memory = ctx.learning?.memory
  const name = memory?.name ? ', ' + memory.name : ''
  const last = ctx.history.findLast(m => m.role === 'user')
  const pasted = pastedCode(prompt)
  if (pasted) {
    const [finding] = analyzeCodeOffline(pasted.code, pasted.language)
    return finding ?? 'What did you expect this snippet to do, and what happened when you ran it?'
  }
  if (/^(?:hi+|hey+|hello|yo|good (?:morning|afternoon|evening))(?:[ ,]+pip)?[!.? ]*$/.test(text)) {
    if (last) return 'Hey' + name + '. Want to pick up where we left off?'
    return 'Hey' + name + '! ' + (memory?.topic ? 'How’s ' + memory.topic + ' going?' : 'What’s on your mind?')
  }
  if (/^(?:ok(?:ay)?[ ,]+)?(?:thanks?|thank you|thx|ty)(?:[ ,]+pip)?[!. ]*$/.test(text)) return 'Anytime' + name + '.'
  if (/^(?:it works|that worked|i got it|fixed it|got it)[!. ]*$/.test(text)) return 'Nice' + name + '! What made it click?'
  if (useEditor) return explainProblem(prompt, ctx)

  const followUp = /^(?:can you |please )?(?:why|how|another|example|explain (?:that|it)|show me|simpler|i don't get it)/i.test(text)
  const subject = text.match(/\b(loop|variable|function|array|pointer|recursion)s?\b/) ??
    (followUp && last ? last.text.toLowerCase().match(/\b(loop|variable|function|array|pointer|recursion)s?\b/) : null)
  if (subject) {
    const [definition, example] = concepts[subject[1] as keyof typeof concepts]
    if (subject[1] === 'loop' && /\bexample\b/.test(text)) {
      const language = memory?.topic ?? ctx.editor.file?.language
      if (language?.toLowerCase() === 'python') return 'To print 0, 1 and 2, let Python pick the next number each time.\n\n```python\nfor n in range(3):\n    print(n)\n```'
      if (language?.toLowerCase() === 'c') return 'This prints 0, 1 and 2. Each time around, ' + quote('n++') + ' adds one.\n\n```c\nfor (int n = 0; n < 3; n++) {\n    printf("%d\\n", n);\n}\n```'
    }
    if (followUp && last) return example
    const short = memory?.detail === 'short' || memory?.examples === false
    return short && !memory?.examples ? definition : definition + ' ' + example
  }
  if (/\b(?:stuck|frustrated|tired|confused|lost|overwhelmed)\b/.test(text)) {
    return 'We can slow down' + name + '. Which part started to feel confusing?'
  }
  if (/^(?:how are you|how's it going)/.test(text)) return 'I’m here' + name + '. How’s your day going?'
  if (/^(?:who are you|what can you do)/.test(text)) return 'I’m Pip. We can talk through code, try a small example, or pick up something you’re learning.'
  if (memory?.topic) return 'Is that about ' + memory.topic + ', or something else? A small example would help me follow.'
  return 'I’m working offline with a few built-in explanations. Can you give me a small example of what you mean?'
}
