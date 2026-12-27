import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isPoint, load, save, update } from '../src/main/preferences'
import { defaults } from '../src/shared/catalog'

test('ignore unexpected preference keys, invalid types and inherited names', () => {
  const result = update(defaults, {
    size: 3000, motion: -7, opacity: 63.8, visible: 'false', sleeping: true,
    comments: false, unknown: 9, theme: 'constructor', character: 'toString'
  })
  assert.deepEqual(result, {
    ...defaults, size: 240, motion: 0, opacity: 64, sleeping: true, comments: false
  })
  assert.deepEqual(update(defaults, { size: Infinity, opacity: NaN, theme: null }), defaults)
  assert.deepEqual(update(defaults, null), defaults)
  assert.equal(isPoint({ x: 1, y: Infinity }), false)
  assert.equal(isPoint({ x: -700, y: 600 }), true)
})

test('load defaults on first run or invalid JSON, and remember good changes after restart', t => {
  const folder = mkdtempSync(join(tmpdir(), 'pip-save-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const path = join(folder, 'preferences.json')
  assert.deepEqual(load(path), { preferences: defaults, position: null })
  writeFileSync(path, '{')
  assert.deepEqual(load(path), { preferences: defaults, position: null })
  const next = {
    preferences: update(defaults, { character: 'jelly', theme: 'mint', visible: false }),
    position: { x: -126, y: 604 }
  }
  save(path, next)
  assert.deepEqual(load(path), next)
  writeFileSync(path, '{"preferences":{"size":32,"theme":"rose"},"position":{"x":"a","y":8}}')
  assert.deepEqual(load(path), { preferences: { ...defaults, size: 80, theme: 'rose' }, position: null })
})
