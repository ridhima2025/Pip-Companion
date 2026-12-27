import type { CSSProperties } from 'react'
import { Hand, MoonStar, Sun } from 'lucide-react'
import type { Snapshot } from '../../shared/bridge'
import { characters, dimensions } from '../../shared/catalog'
import { Character } from '../characters/Character'
import { Bubble } from '../companion/Bubble'
import { usePersonality } from '../companion/usePersonality'
import './preview.css'

export function Preview({ state }: { state: Snapshot }) {
  const p = state.preferences
  const { pose, speech } = usePersonality(state, true)
  const name = characters[p.character].name
  const { width, height } = dimensions(p)
  const scale = Math.min((.9 * p.size + 55) / width, (.76 * p.size + 74) / height)
  const style = {
    '--art-height': height * scale + 'px',
    '--gap': 11 + height * scale * p.motion * .0015 + 'px'
  } as CSSProperties

  return <section className="preview" aria-label="Live preview" style={style}>
    <div className="scene" />
    <div className="sky" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <div className="live">Live preview</div>
    <Bubble message={speech} />
    <button className="on-snow" aria-label={`Greet ${name}`} onClick={() => window.pip.sayHello()} tabIndex={-1}>
      <Character preferences={p} pose={pose} scale={scale} />
    </button>
    <div className="caption">
      <h2><i/>{name}<i/></h2>
      <div className="actions">
        <button onClick={() => window.pip.sayHello()}><Hand size={17} />Say hi</button>
        <button onClick={() => window.pip.change({ sleeping: !p.sleeping })}>
          {p.sleeping ? <Sun size={17} /> : <MoonStar size={17} />}
          {p.sleeping ? 'Wake up' : 'Sleep'}
        </button>
      </div>
    </div>
  </section>
}
