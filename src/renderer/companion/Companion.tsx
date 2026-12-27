import { useEffect, useRef, type PointerEvent } from 'react'
import type { Point, Snapshot } from '../../shared/bridge'
import { problemLine } from '../../shared/assistance'
import { dimensions } from '../../shared/catalog'
import { Character } from '../characters/Character'
import { Bubble } from './Bubble'
import { usePersonality } from './usePersonality'

interface Press {
  id: number
  start: Point
  dragging: boolean
}

function point(event: PointerEvent): Point {
  return { x: Math.round(event.screenX), y: Math.round(event.screenY) }
}

function painted(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('.painted')
}

function draggable(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('.character .painted')
}

export function Companion({ state }: { state: Snapshot }) {
  const { preferences, layout: { left, top, bubbleBelow } } = state
  const { pose, direction, speech, hasHint, hold, release } = usePersonality(state)
  const press = useRef<Press | null>(null)
  const over = useRef(false)
  const { width, height } = dimensions(preferences)
  const scale = state.chat.open ? 0.84 : hasHint ? (preferences.followErrors ? 0.68 : 0.84) : 1

  // Only the paths in the SVG are painted targets. The shadow, speech, air
  // between spikes and every transparent corner belong to the app underneath.
  function hit(value: boolean, force = false) {
    if (press.current || (!force && over.current === value)) return
    over.current = value
    window.pip.hit(value)
  }
  useEffect(() => {
    function move(event: MouseEvent) { hit(painted(event.target)) }
    function leave() { hit(false) }
    window.addEventListener('mousemove', move)
    document.documentElement.addEventListener('mouseleave', leave)
    return () => {
      window.removeEventListener('mousemove', move)
      document.documentElement.removeEventListener('mouseleave', leave)
    }
  }, [])

  useEffect(() => {
    if (!preferences.visible) {
      press.current = null
      over.current = false
    }
  }, [preferences.visible])

  function down(event: PointerEvent<HTMLElement>) {
    if (!draggable(event.target) || event.button !== 0 || event.ctrlKey) return
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { id: event.pointerId, start: point(event), dragging: false }
  }

  function move(event: PointerEvent<HTMLElement>) {
    const current = press.current
    if (!current || current.id !== event.pointerId) return
    const { x, y } = point(event)
    if (!current.dragging) {
      if (Math.hypot(x - current.start.x, y - current.start.y) < 4) return
      current.dragging = true
      hold()
      window.pip.drag('start', current.start)
    }
    window.pip.drag('move', { x, y })
  }

  function end(event: PointerEvent<HTMLElement>) {
    const current = press.current
    if (!current || current.id !== event.pointerId) return
    press.current = null
    const cancel = event.type !== 'pointerup'
    if (current.dragging) {
      window.pip.drag(cancel ? 'cancel' : 'end', point(event))
      release()
    } else if (!cancel) {
      window.pip.sayHello()
    }
    hit(!cancel && painted(document.elementFromPoint(event.clientX, event.clientY)), true)
  }

  if (!preferences.visible) return null
  const gap = state.layout.bubbleGap
  const actorTop = top + height * (1 - scale)
  const line = problemLine(state.editor)
  return (
    <main className="desktop" aria-label="Pip" data-theme={preferences.theme}
      onPointerDown={down} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}
      onPointerOver={event => hit(painted(event.target))}
      onContextMenu={event => {
        event.preventDefault()
        if (draggable(event.target)) window.pip.menu()
      }}>
      <Bubble message={speech} editor={hasHint ? state.editor : undefined}
        chat={hasHint && state.chat.open ? state.chat : undefined}
        chatTheme={preferences.chatTheme}
        center={left} below={bubbleBelow}
        edge={bubbleBelow ? top + height + gap : actorTop - gap} />
      <div className="actor-wrap" style={{
        position: 'absolute',
        left: left - (width * scale) / 2,
        top: actorTop
      }}>
        <Character pose={pose} direction={direction} preferences={preferences} scale={scale}
          target={<span className="error-pointer">
            {line ? `Line ${line}` : 'Terminal'}
          </span>} />
      </div>
    </main>
  )
}
