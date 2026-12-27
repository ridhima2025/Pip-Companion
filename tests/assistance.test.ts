import assert from 'node:assert/strict'
import test from 'node:test'
import { validDesktopMessage, validEditorMessage } from '../src/link/messages'
import { optionsFor } from '../src/shared/assistance'
import { defaults } from '../src/shared/catalog'
import { best, classify } from '../extension/src/rules'

test('validate editor and desktop link messages strictly', () => {
  const token = 'a'.repeat(64)
  const id = 'b'.repeat(32)
  assert.equal(validEditorMessage({ type: 'hello', version: 1, editor: 'VS Code', token }), true)
  assert.equal(validEditorMessage({ type: 'hello', version: 2, editor: 'VS Code', token }), false)
  assert.equal(validEditorMessage({ type: 'focus', file: { name: 'main.py', language: 'python' } }), true)
  assert.equal(validEditorMessage({ type: 'focus', file: { name: '../secret.py', language: 'python' } }), false)
  assert.equal(validEditorMessage({
    type: 'hint',
    hint: { id, line: 12, severity: 'error', rule: 'colon' }
  }), true)
  assert.equal(validEditorMessage({
    type: 'hint',
    hint: { id, line: 0, severity: 'error', rule: 'colon' }
  }), false)
  assert.equal(validDesktopMessage({ type: 'navigate', id }), true)
  assert.equal(validDesktopMessage({ type: 'dismiss', id }), true)
  assert.equal(validDesktopMessage({
    type: 'options',
    options: { assistance: true, silent: false, includeWarnings: false, pauseMs: 2000 }
  }), true)
})

test('classify diagnostics into learning rules and rank errors before warnings', () => {
  assert.equal(classify('python', "SyntaxError: expected ':'", '', 'error'), 'colon')
  assert.equal(classify('c', "expected ';' before '}' token", '', 'error'), 'semicolon')
  assert.equal(classify('typescript', "Cannot find name 'count'.", '2304', 'error'), 'name')

  const ranked = best([
    { rule: 'unused', severity: 'warning', line: 1, column: 0, end: 5 },
    { rule: 'name', severity: 'error', line: 10, column: 2, end: 6 },
    { rule: 'semicolon', severity: 'error', line: 5, column: 12, end: 13 }
  ], false)
  assert.equal(ranked.length, 2)
  assert.equal(ranked[0]?.rule, 'semicolon')
  assert.equal(ranked[1]?.rule, 'name')
})

test('optionsFor disables editor assistance when sleeping, hidden, or idle', () => {
  assert.equal(optionsFor(defaults, false).assistance, true)
  assert.equal(optionsFor(defaults, true).assistance, false)
  assert.equal(optionsFor({ ...defaults, sleeping: true }, false).assistance, false)
  assert.equal(optionsFor({ ...defaults, visible: false }, false).assistance, false)
})
