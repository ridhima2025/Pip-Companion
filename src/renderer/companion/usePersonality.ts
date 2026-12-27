import { useEffect, useRef, useState } from 'react'
import type { Snapshot } from '../../shared/bridge'
import type { Pose } from '../characters/Character'
import { localMessages } from './localMessages'

const between = (low: number, high: number) => low + Math.random() * (high - low)

export function usePersonality({ preferences, idle, editor, chat, approach }: Snapshot, preview = false) {
  const { visible, comments, sleeping, motion, character } = preferences
  const [messages] = useState(localMessages)
  const [reaction, setReaction] = useState<Pose>('rest')
  const [speech, setSpeech] = useState<string>()
  const endPose = useRef<number>(0)
  const endSpeech = useRef<number>(0)
  const welcome = useRef<number>(0)
  const held = useRef(false)
  const active = preview || visible
  const hasHint = !preview && active && !sleeping && !idle && (!!editor.hint || !!editor.terminal || chat.open)
  const guiding = hasHint && !chat.open && preferences.followErrors && preferences.errorMotion === 'walk' && approach

  function say(line?: string) {
    clearTimeout(welcome.current)
    clearTimeout(endSpeech.current)
    setSpeech(line)
    endSpeech.current = line ? window.setTimeout(() => {
      endSpeech.current = 0
      setSpeech(undefined)
    }, 3900) : 0
  }

  function react(pose: Pose, duration = 0) {
    clearTimeout(endPose.current)
    setReaction(pose)
    endPose.current = duration ? window.setTimeout(() => {
      endPose.current = 0
      setReaction('rest')
    }, duration) : 0
  }

  // A click during a hint must not leave a wave queued behind the pointing pose.
  useEffect(() => window.pip.onHello(() => {
    if (held.current || hasHint) return
    react('hello', 1800)
    say(messages.greeting())
  }), [hasHint, messages])

  useEffect(() => {
    const offFixed = window.pip.onFixed(() => {
      if (preview || held.current) return
      react('rest')
      say('Fixed! Nice catch.')
    })
    return () => {
      offFixed()
      clearTimeout(endPose.current)
      clearTimeout(endSpeech.current)
    }
  }, [preview])

  useEffect(() => {
    if (preview || !visible || sleeping || !comments) return
    welcome.current = window.setTimeout(() => {
      if (!held.current) say(messages.welcome)
    }, 500)
    return () => clearTimeout(welcome.current)
    // Only greet at launch. Hiding and showing Pip shouldn't repeat the tip.
  }, [])

  useEffect(() => {
    if (!comments) say()
  }, [comments])

  useEffect(() => {
    if (!active || sleeping || idle) {
      held.current = false
      react('rest')
      say()
      return
    }
    let peek: number
    let comment: number
    function schedulePeek() {
      peek = window.setTimeout(() => {
        if (!held.current && !endPose.current) react(Math.random() < .22 ? 'land' : 'peek', 1750)
        schedulePeek()
      }, between(32_000, 74_000))
    }
    function scheduleComment() {
      comment = window.setTimeout(() => {
        if (!held.current && !endSpeech.current && !hasHint) say(messages.comment())
        scheduleComment()
      }, between(420_000, 720_000))
    }
    if (motion > 0 && !hasHint) schedulePeek()
    if (!preview && comments) scheduleComment()
    return () => {
      clearTimeout(peek)
      clearTimeout(comment)
    }
  }, [active, character, comments, hasHint, idle, messages, motion, preview, sleeping])

  useEffect(() => {
    if (hasHint && !held.current) {
      react('rest')
      say()
    }
  }, [hasHint])

  const pose: Pose = held.current ? 'lifted' :
    sleeping ? 'sleep' : idle ? 'doze' :
    guiding ? (guiding.phase === 'moving' ? 'walk' : 'point') : reaction
  return {
    pose,
    direction: guiding ? guiding.direction : undefined,
    speech: active && !sleeping && !idle && !hasHint ? speech : undefined,
    hasHint,
    hold() {
      held.current = true
      say()
      react('lifted')
    },
    release() {
      held.current = false
      react('land', 620)
    }
  }
}
