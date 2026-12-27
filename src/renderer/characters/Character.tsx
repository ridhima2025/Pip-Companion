import type { ComponentType, CSSProperties, ReactNode } from 'react'
import { dimensions, type Character as CharacterId, type Preferences } from '../../shared/catalog'
import { Gojo } from './Gojo'
import { Jelly } from './Jelly'
import './motion.css'

export type Pose = 'rest' | 'peek' | 'hello' | 'lifted' | 'land' | 'doze' | 'sleep' | 'walk' | 'point'
export interface ArtProps { pose: Pose; animate?: boolean }

// TypeScript reminds us to supply art for every character in the catalog.
const artwork: Record<CharacterId, ComponentType<ArtProps>> = { gojo: Gojo, jelly: Jelly }

export function Portrait({ character }: { character: CharacterId }) {
  const Art = artwork[character]
  return <span className={`portrait ${character}`}><Art pose="rest" /></span>
}

interface Props extends ArtProps {
  preferences: Preferences
  scale?: number
  direction?: 'left' | 'right'
  target?: ReactNode
}

export function Character({ preferences, pose, scale = 1, direction = 'left', target }: Props) {
  const Art = artwork[preferences.character]
  const { width, height } = dimensions(preferences)
  const { opacity, motion, glideMs } = preferences
  // Fit whole strides into the trip, with at least one footfall on a quick move.
  const strides = Math.max(1, Math.round(glideMs / 500))
  const style = {
    width: width * scale,
    height: height * scale,
    opacity: opacity / 100,
    '--power': motion / 50,
    '--breath': (6 - motion * 0.031) + 's',
    '--hop': (1.03 - motion * 0.003) + 's',
    '--stride': Math.max(300, glideMs / strides) + 'ms',
    '--swing': Math.min(1.2, .6 + motion * .008),
    '--unit': preferences.size * scale / 100 + 'px'
  } as CSSProperties
  const asleep = pose === 'sleep' || pose === 'doze'
  return (
    <div className="character" data-character={preferences.character}
         data-pose={pose} data-direction={direction} data-still={motion === 0} style={style}>
      <div className="ground" />
      {pose === 'point' && target && <span className="point-target" aria-hidden="true">{target}</span>}
      <div className="bounce">
        <div className="breath">
          <Art pose={pose} animate={motion > 0} />
        </div>
      </div>
      {asleep && <span className="snores" aria-hidden="true"><b>z</b><b>z</b><b>Z</b></span>}
      {pose === 'hello' && <span className="delight" aria-hidden="true">
        <svg viewBox="0 0 32 30">
          <path d="M16 28C10 23 2 17 2 10C2 1 12 0 16 7C21 0 30 1 30 10C30 17 22 23 16 28Z" fill="#ff87ac" stroke="white" strokeWidth="2.8"/>
          <path d="M7 10Q7 7 10 7" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        </svg>
        <i/><i/>
      </span>}
    </div>
  )
}
