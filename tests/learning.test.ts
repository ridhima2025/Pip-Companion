import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { loadLearning, newProfile, noteMistake, rememberTurn, saveLearning } from '../src/main/learning'
import { learnFromChat, readMemory } from '../src/main/memory'

function temporaryProfile(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'pip-memory-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return join(dir, 'learning.json')
}

test('introductions and preferences survive restart, corrections replace earlier values', t => {
  const path = temporaryProfile(t)
  const profile = newProfile()
  rememberTurn(path, profile, "Hey Pip, call me Mira. I'm learning C and I prefer short answers with examples.")
  assert.deepEqual(loadLearning(path).memory, { name: 'Mira', topic: 'C', detail: 'short', examples: true, notes: [] })
  rememberTurn(path, profile, 'Actually, my name is Ana')
  rememberTurn(path, profile, 'Remember my favorite color is blue')
  rememberTurn(path, profile, 'Remember that my favorite color is green')
  const after = loadLearning(path)
  assert.match(rememberTurn(path, after, "What's my name?").reply!, /Ana/)
  assert.match(rememberTurn(path, after, "What's my favorite color?").reply!, /green/)
  assert.doesNotMatch(readFileSync(path, 'utf8'), /blue|Mira|Hey Pip/)
  if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o077, 0)
})

test('memory is bounded, inspectable and removable, including across launches', t => {
  const path = temporaryProfile(t)
  const profile = newProfile()
  const turn = (text: string) => rememberTurn(path, profile, text)
  noteMistake(profile, 'indent')
  turn('Call me Ari')
  for (let i = 0; i < 12; i++) turn('Remember project ' + i)
  assert.equal(profile.memory.notes.length, 8)
  assert.match(turn('What do you remember about me?').reply!, /1\. project 4/)
  assert.ok(turn('Forget note 1').forget)
  assert.doesNotMatch(readFileSync(path, 'utf8'), /project 4/)
  turn('Forget my name')
  assert.equal(loadLearning(path).memory.name, undefined)
  assert.equal(loadLearning(path).mistakes.indent, 1)
  turn('Forget everything')
  const after = loadLearning(path)
  assert.deepEqual(after.memory, readMemory())
  assert.deepEqual(after.mistakes, {})
})

test('questions, one-off instructions and sensitive details do not become notes', t => {
  const path = temporaryProfile(t)
  const profile = newProfile()
  for (const text of [
    'Explain loops with an example', 'Explain this step by step', 'Please show me short code',
    'Do not remember my name is Ana', 'Remember my password is blueberry', 'Remember /Users/example',
    'Remember my API key is xyz', 'Remember this code\nint main() {}', 'How do I remember that?',
    'Remember ' + 'x'.repeat(125)
  ]) rememberTurn(path, profile, text)
  assert.deepEqual(profile.memory, readMemory())
  const result = rememberTurn(path, profile, 'I’m learning Python, what does this mean?')
  assert.equal(result.reply, undefined, 'let the assistant answer the question')
  assert.equal(profile.memory.topic, 'Python')
  assert.doesNotMatch(readFileSync(path, 'utf8'), /blueberry|what does this|API key|main|xyz/)
})

test('legacy learning files keep their counts and malformed fields are ignored', t => {
  const path = temporaryProfile(t)
  writeFileSync(path, JSON.stringify({ sessions: 5, mistakes: { colon: 4, type: -2, unknown: 3 }, style: 'balanced' }))
  assert.deepEqual(loadLearning(path), { ...newProfile(), sessions: 6, mistakes: { colon: 4 }, style: 'balanced' })
  writeFileSync(path, JSON.stringify({ memory: { name: 44, topic: {}, notes: ['ok', null, 'private key'], detail: 'wrong' } }))
  assert.deepEqual(loadLearning(path).memory, { notes: ['ok'] })
  writeFileSync(path, '{broken')
  assert.deepEqual(loadLearning(path), newProfile())
  assert.equal(saveLearning(join(path, 'invalid'), newProfile()), false)
  assert.match(rememberTurn(join(path, 'invalid'), newProfile(), 'Call me Uma').reply!, /couldn’t/)
})

test('learning a preference does not swallow a new question', () => {
  const memory = readMemory()
  assert.equal(learnFromChat(memory, 'My name is Noor. Can you explain a loop?').reply, undefined)
  assert.equal(memory.name, 'Noor')
  assert.equal(learnFromChat(memory, 'Explain loops with an example').reply, undefined)
  assert.equal(learnFromChat(memory, 'I want an example of a loop').reply, undefined)
  assert.equal(learnFromChat(memory, 'I’m learning Python and I want to understand variables.').reply, undefined)
  assert.equal(memory.topic, 'Python')
  assert.equal(memory.examples, undefined)
})

test('polite requests to remember, recall and forget work without a model', () => {
  const memory = readMemory()
  const say = (text: string) => learnFromChat(memory, text)
  say('Could you please call me Val?')
  assert.equal(memory.name, 'Val')
  assert.match(say('Can you remember my name?').reply!, /Val/)
  assert.deepEqual(memory.notes, [])
  say('Please use simple words')
  assert.equal(memory.detail, 'short')
  say('Hey Pip, would you remember that I love chess?')
  assert.equal(say('What do I love?').reply, 'You love chess.')
  assert.ok(say('Can you forget my name, please?').forget)
  assert.equal(memory.name, undefined)
  assert.deepEqual(memory.notes, ['I love chess'])
})
