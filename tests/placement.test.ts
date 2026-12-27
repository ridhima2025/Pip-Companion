import test from 'node:test'
import assert from 'node:assert/strict'
import { place } from '../src/main/placement'
import { characters, defaults, dimensions, limits, type Character } from '../src/shared/catalog'

const main = { x: 0, y: 25, width: 1440, height: 816 }
const left = { x: -1280, y: -85, width: 1280, height: 700 }

test('a new desk starts just above the bottom right, with room for a bubble', () => {
  const result = place(defaults, null, main)
  const { width } = dimensions(defaults)
  assert.equal(result.anchor.y, main.y + main.height - 32)
  assert.equal(result.anchor.x, main.width - Math.ceil(width / 2) - 38)
  assert.equal(result.layout.bubbleBelow, false)
})

test('large chat uses the roomier side of a small display without moving Pip', () => {
  const area = { x: 0, y: 0, width: 1024, height: 640 }
  for (const [y, below] of [[240, true], [520, false]] as const) {
    const desk = { x: 540, y }
    const result = place(defaults, desk, area, 'chat-lg')
    assert.equal(result.layout.bubbleBelow, below)
    assert.deepEqual(result.anchor, desk)
    assert.ok(result.bounds.height <= area.height)
  }
})

test('switching character and size preserves the same resting spot', () => {
  const desk = { x: 652, y: 402 }
  for (const size of [80, 160, 240]) {
    for (const character of Object.keys(characters) as Character[]) {
      const prefs = { ...defaults, size, character }
      const { anchor, layout, bounds } = place(prefs, desk, main)
      assert.deepEqual(anchor, desk)
      assert.equal(bounds.x + layout.left, desk.x)
      assert.equal(bounds.y + layout.top + dimensions(prefs).height, desk.y)
    }
  }
})

test('clamp corners and recover an off-screen position, including a display to the left', () => {
  for (const area of [main, left]) {
    for (const character of Object.keys(characters) as Character[]) {
      for (const size of [limits.size.min, limits.size.max]) {
        const prefs = { ...defaults, size, character, motion: 100 }
        const { width, height } = dimensions(prefs)
        for (const x of [-5000, 5000]) {
          for (const y of [-5000, 5000]) {
            const { bounds, layout } = place(prefs, { x, y }, area)
            assert.ok(bounds.x >= area.x && bounds.y >= area.y)
            assert.ok(bounds.x + bounds.width <= area.x + area.width)
            assert.ok(bounds.y + bounds.height <= area.y + area.height)
            assert.ok(layout.left - width / 2 > 0)
            assert.ok(layout.left + width / 2 < bounds.width)
            assert.ok(layout.top > 0 && layout.top + height < bounds.height)
            assert.equal(layout.bubbleBelow, y < area.y)
            const available = layout.bubbleBelow ? bounds.height - layout.top - height : layout.top
            assert.ok(available >= 35 + layout.bubbleGap)
          }
        }
      }
    }
  }
})
