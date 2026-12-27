import type { Layout, Point } from '../shared/bridge'
import { dimensions, type Preferences } from '../shared/catalog'

interface Rect extends Point { width: number; height: number }

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(min, value), max)
}

// Save the spot on the desk where Pip is sitting, not the top left of the
// transparent window. The unused space lets Pip jump and speak near an edge.
export function place(prefs: Preferences, saved: Point | null, area: Rect, showingPanel: boolean | 'chat' | 'chat-lg' = false) {
  const { width, height } = dimensions(prefs)
  const side = Math.ceil(width / 2) + 14
  const rise = Math.ceil(height * 0.17) + 10
  const right = area.x + area.width
  const bottom = area.y + area.height
  const anchor = {
    x: clamp(saved?.x ?? right - side - 24, area.x + side, right - side),
    y: clamp(saved?.y ?? bottom - 32, area.y + height + rise, bottom - 14)
  }

  // The expanded explanation or chat needs more space. Keep Pip sitting in the
  // same spot and resize only the surrounding transparent window.
  const chatLg = showingPanel === 'chat-lg'
  const chat = showingPanel === 'chat' || chatLg
  const expanded = !!showingPanel
  const room = chatLg ? Math.min(area.height - 160, 620) : chat ? 320 : expanded ? 218 : 52
  // Allow a full line number beside an outstretched hand, even at maximum size.
  const hintWidth = Math.max(344, width + 188)
  const frameWidth = Math.min(area.width, Math.max(chatLg ? 660 : chat ? 372 : expanded ? hintWidth : 296, width + 60))
  const frameHeight = Math.min(area.height, height + rise + room + 24)
  const above = anchor.y - height - area.y - rise
  const below = bottom - anchor.y - 16
  const bubbleBelow = above < room - 4 && (!expanded || below >= room || below > above)
  const bounds = {
    x: clamp(anchor.x - Math.round(frameWidth / 2), area.x, right - frameWidth),
    y: clamp(anchor.y - height - rise - (bubbleBelow ? 0 : room), area.y, bottom - frameHeight),
    width: frameWidth,
    height: frameHeight
  }
  const layout: Layout = {
    left: anchor.x - bounds.x,
    top: anchor.y - height - bounds.y,
    bubbleBelow,
    bubbleGap: bubbleBelow ? 16 : 12 + Math.round(height * .0016 * prefs.motion)
  }
  return { anchor, bounds, layout }
}
