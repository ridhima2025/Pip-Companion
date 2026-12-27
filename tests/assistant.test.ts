import assert from 'node:assert/strict'
import test from 'node:test'
import { askAssistant, assistantMessages, type AssistantContext } from '../src/main/assistant'
import { newProfile } from '../src/main/learning'
import { disconnected, problemLine, terminalProblem } from '../src/shared/assistance'

function context(): AssistantContext {
  const learning = newProfile()
  learning.memory = { name: 'Mira', topic: 'Python', detail: 'short', examples: true, notes: ['My project is a timer'] }
  return {
    editor: {
      ...disconnected, status: 'connected', editor: 'VS Code',
      file: { name: 'exercise.py', language: 'python' },
      hint: { id: 'a'.repeat(32), rule: 'colon', line: 2, severity: 'error' }
    },
    code: 'limit = 3\nfor n in range(limit)\n    print("exercise")',
    history: [], model: 'small', learning
  }
}

test('small talk uses the saved profile without including the editor and terminal', () => {
  const ctx = context()
  ctx.editor.terminal = { command: 'python exercise.py', output: 'Traceback', exitCode: 1 }
  for (const prompt of ['Hey Pip!', 'How are you?', 'Thank you', 'What is a loop?', 'How do arrays work?']) {
    const messages = assistantMessages(prompt, ctx)
    assert.doesNotMatch(JSON.stringify(messages), /exercise|Traceback|range\(limit\)/)
    assert.match(messages.at(-1)!.content, /Mira/)
    assert.doesNotMatch(messages[0]!.content, /Mira|timer/)
    assert.ok(messages.at(-1)!.content.endsWith(prompt))
  }
})

test('the model sees recent turns, learning preferences and the actual line in a long file', () => {
  const ctx = context()
  ctx.history = [{ role: 'user', text: 'Check my code' }, { role: 'pip', text: 'Look at the loop.' }]
  ctx.code = 'earlier unrelated code\n' + '\n'.repeat(230) + 'for item in values\n    print("value")'
  ctx.editor.hint!.line = 232
  const messages = assistantMessages('Why?', ctx)
  assert.deepEqual(messages.map(m => m.role), ['system', 'user', 'assistant', 'user'])
  assert.match(messages[0]!.content, /one or two sentences/)
  assert.match(messages.at(-1)!.content, /Line 232/)
  assert.match(messages.at(-1)!.content, /\nfor item in values\n    print\("value"\)/)
  assert.doesNotMatch(messages.at(-1)!.content, /earlier unrelated code|\d+ \| /)
})

test('a debugging follow-up stays on topic, and notes are recalled when relevant', () => {
  const ctx = context()
  ctx.history = [{ role: 'user', text: 'What’s wrong on line 2?' }, { role: 'pip', text: 'Add a colon.' }]
  const why = assistantMessages('why is that needed?', ctx).at(-1)!.content
  assert.match(why, /Corrected line 2\nfor n in range\(limit\):/)
  assert.doesNotMatch(why, /timer|Mira/)
  assert.match(assistantMessages('Can we talk about my project?', ctx).at(-1)!.content, /timer/)
})

test('an explicit line takes precedence over an unrelated hint, online and offline', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('No local model') })
  const ctx = context()
  const question = 'What does line 3 do?'
  const input = assistantMessages(question, ctx).at(-1)!.content
  assert.match(input, /Requested line 3\nprint\("exercise"\)/)
  assert.doesNotMatch(input, /Corrected line 2|Missing a colon/)
  const answer = await askAssistant(question, ctx)
  assert.match(answer.reply, /Line 3.*print/)
  assert.doesNotMatch(answer.reply, /colon|Line 2/)
  assert.match((await askAssistant('Can you check line #44?', ctx)).reply, /line 44.*paste/i)
})

test('a small model cannot attach the colon to a neighboring assignment', async t => {
  t.mock.method(globalThis, 'fetch', async (url: string) => url.endsWith('/api/tags')
    ? Response.json({ models: [{ name: 'small' }] })
    : Response.json({ message: { content: 'Change it to limit = 3:.' } }))
  for (const prompt of ['What’s wrong on line 2?', 'Why won’t my code run?']) {
    const answer = await askAssistant(prompt, context())
    assert.match(answer.reply, /for n in range\(limit\):/)
    assert.doesNotMatch(answer.reply, /limit = 3:/)
  }
})

test('offline conversation handles greetings, a concept and its follow-up without a setup pitch', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('No local model') })
  const ctx = context()
  const hello = await askAssistant('Hi Pip!', ctx)
  assert.equal(hello.mode, 'offline')
  assert.match(hello.reply, /Mira/)
  assert.doesNotMatch(hello.reply, /install|Ollama|editor|line 2/i)
  const loop = await askAssistant('What is a loop?', ctx)
  assert.match(loop.reply, /repeat/i)
  ctx.history = [{ role: 'user', text: 'What is a loop?' }, { role: 'pip', text: loop.reply }]
  const next = await askAssistant('Show me an example', ctx)
  assert.match(next.reply, /for n in range\(3\)/)
  assert.doesNotMatch(next.reply, /install|Ollama|range\(limit\)/i)
})

test('pasting code into chat takes priority over an unrelated open file', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('No local model') })
  const ctx = context()
  const text = 'Check this code\nif finished\n    print("done")'
  const answer = await askAssistant(text, ctx)
  assert.match(answer.reply, /Line 1.*:/)
  assert.doesNotMatch(answer.reply, /range|exercise/)
  const input = assistantMessages(text, ctx).at(-1)!.content
  assert.equal(input, text)
  const fenced = await askAssistant('Why is this wrong?\n```c\n#include <stdio.h>\nreturn 0\n```', ctx)
  assert.match(fenced.reply, /Line 2.*semicolon/)
})

test('code and terminal requests use the failing line if the model fails mid-request', async t => {
  t.mock.method(globalThis, 'fetch', async (url: string) => url.endsWith('/api/tags')
    ? Response.json({ models: [{ name: 'small' }] }) : new Response(null, { status: 503 }))
  const ctx = context()
  const hint = await askAssistant('What’s wrong on line 2?', ctx)
  assert.equal(hint.mode, 'offline')
  assert.match(hint.reply, /Line 2.*\n`for n in range\(limit\):`$/)
  ctx.editor.hint = null
  ctx.editor.terminal = { command: 'cc hello.c', exitCode: 1, output: "hello.c:3:14: error: expected ';' after expression" }
  ctx.code = '#include <stdio.h>\nint main() {\n  printf("hello")\n}'
  assert.equal(problemLine(ctx.editor), 3)
  const result = await askAssistant('Why did my terminal command fail?', ctx)
  assert.match(result.reply, /Line 3.*\n`printf\("hello"\);`$/)
  const python = { ...ctx.editor.terminal, output: 'File "a.py", line 9\n File "b.py", line 27\nZeroDivisionError: division by zero' }
  assert.deepEqual(terminalProblem(python), { line: 27, reason: 'ZeroDivisionError: division by zero' })
})

test('local model calls stay on loopback, skip remote models and use ordinary role messages', async t => {
  const calls: string[] = []
  let request: { messages: { role: string; content: string }[]; model: string } | undefined
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url)
    assert.equal(init.redirect, 'error')
    if (url.endsWith('/api/tags')) return Response.json({ models: [{ name: 'small', remote_host: 'remote' }, {name: 'coder:cloud'}, {name: 'local'}] })
    request = JSON.parse(String(init.body))
    return Response.json({ message: { content: '  Good morning!  ' } })
  })
  assert.deepEqual(await askAssistant('Good morning', context()), { reply: 'Good morning!', mode: 'ollama' })
  assert.deepEqual(calls, ['http://127.0.0.1:11434/api/tags', 'http://127.0.0.1:11434/api/chat'])
  assert.equal(request?.model, 'local')
  assert.deepEqual(request?.messages.map(m => m.role), ['system', 'user'])
})
