import { useState, type CSSProperties } from 'react'
import {
  Check, Scaling, Eclipse, Wind, MessagesSquare, Eye, Sparkles, Timer, BellOff, AlertTriangle, Navigation, type LucideIcon
} from 'lucide-react'
import { characters, errorMotions, limits, themes, type Character, type ErrorMotion, type Preferences, type Theme } from '../../shared/catalog'
import { displayLanguage, type EditorView } from '../../shared/assistance'
import { Portrait } from '../characters/Character'

export function ChooseCharacter({ value }: { value: Character }) {
  return <section>
    <h2 id="character-label">Character</h2>
    <div className="choices" role="group" aria-labelledby="character-label">
      {(Object.keys(characters) as Character[]).map(character =>
        <button key={character} aria-pressed={value === character}
          onClick={() => window.pip.change({ character })}>
          <Portrait character={character} />
          {characters[character].name}
          <span className="choice-tick">{value === character && <Check size={12} strokeWidth={3.2} />}</span>
        </button>)}
    </div>
  </section>
}

export function ChooseTheme({ value }: { value: Theme }) {
  return <section className="theme-row">
    <h2 id="theme-label">Colour theme</h2>
    <span className="theme-name">{themes[value]}</span>
    <div className="swatches" role="group" aria-labelledby="theme-label">
      {(Object.keys(themes) as Theme[]).map(theme =>
        <button key={theme} aria-label={themes[theme]} title={themes[theme]}
          aria-pressed={value === theme} data-theme={theme}
          onClick={() => window.pip.change({ theme })}>
          {value === theme && <Check size={16} strokeWidth={3} />}
        </button>)}
    </div>
  </section>
}

interface SliderProps {
  field: keyof typeof limits
  label: string
  icon: LucideIcon
  value: number
}

function Slider({ field, label, icon: Icon, value }: SliderProps) {
  const { min, max } = limits[field]
  const [draft, setDraft] = useState<number>()
  const current = draft ?? value
  const percent = ((current - min) * 100) / (max - min)
  const text = field === 'size' ? current + ' px' :
    field === 'pauseMs' ? (current / 1000).toFixed(1) + 's' :
    field === 'glideMs' ? (current <= 300 ? 'Quick' : current >= 900 ? 'Slow' : (current / 1000).toFixed(1) + 's') :
    field === 'motion' && current === 0 ? 'Off' : current + '%'
  return <label className="slider">
    <Icon size={17} />
    <span>{label}</span>
    <input type="range" min={min} max={max} value={current} aria-valuetext={text}
      style={{ '--fill': percent + '%' } as CSSProperties}
      onPointerDown={() => setDraft(value)}
      onChange={event => {
        const n = event.target.valueAsNumber
        if (draft !== undefined) setDraft(n)
        window.pip.change({ [field]: n })
      }}
      onLostPointerCapture={() => setDraft(undefined)}
      onPointerUp={() => setDraft(undefined)}
      onBlur={() => setDraft(undefined)}
    />
    <span className="value" aria-hidden="true">{text}</span>
  </label>
}

export function Appearance({ preferences: p }: { preferences: Preferences }) {
  return <section className="sliders" aria-label="Appearance">
    <Slider icon={Scaling} field="size" label="Size" value={p.size} />
    <Slider icon={Eclipse} field="opacity" label="Opacity" value={p.opacity} />
    <Slider icon={Wind} field="motion" label="Motion" value={p.motion} />
  </section>
}

export function Options({ preferences: p, editor, chatMode }: {
  preferences: Preferences
  editor: EditorView
  chatMode: 'ollama' | 'offline'
}) {
  const statusText = editor.status === 'connected'
    ? editor.file
      ? `${editor.editor} · ${editor.file.name} (${displayLanguage(editor.file.language)})`
      : `${editor.editor} connected`
    : editor.status === 'unavailable'
      ? 'Editor link unavailable'
      : 'Waiting for VS Code or VSCodium'

  return <section className="options" aria-label="Behaviour">
    <div className="editor-status" data-status={editor.status}>
      <span className="status-dot" aria-hidden="true" />
      <span>{statusText}</span>
      <span className="ai-badge">{chatMode === 'ollama' ? 'Ollama AI' : 'Offline AI'}</span>
    </div>
    <button role="switch" aria-checked={p.assistance} onClick={() => window.pip.change({ assistance: !p.assistance })}>
      <Sparkles size={18} /> Editor hints <span className="switch" />
    </button>
    {p.assistance && <>
      <Slider icon={Timer} field="pauseMs" label="Pause" value={p.pauseMs} />
      <button role="switch" aria-checked={p.silent} onClick={() => window.pip.change({ silent: !p.silent })}>
        <BellOff size={18} /> Silent mode <span className="switch" />
      </button>
      <button role="switch" aria-checked={p.includeWarnings} onClick={() => window.pip.change({ includeWarnings: !p.includeWarnings })}>
        <AlertTriangle size={18} /> Include warnings <span className="switch" />
      </button>
      <div className="motion-row" role="group" aria-label="Error movement">
        <Navigation size={18} />
        <span>On error</span>
        <div className="motion-pills">
          {(Object.keys(errorMotions) as ErrorMotion[]).map(mode =>
            <button key={mode} type="button" aria-pressed={p.errorMotion === mode}
              onClick={() => window.pip.change({ errorMotion: mode })}>
              {errorMotions[mode]}
            </button>)}
        </div>
      </div>
      {p.errorMotion !== 'stay' && <Slider icon={Timer} field="glideMs" label="Glide" value={p.glideMs} />}
      <div className="motion-row" role="group" aria-label="Chat theme">
        <Sparkles size={18} />
        <span>Chat look</span>
        <div className="motion-pills">
          <button type="button" aria-pressed={p.chatTheme === 'light'}
            onClick={() => window.pip.change({ chatTheme: 'light' })}>Light</button>
          <button type="button" aria-pressed={p.chatTheme === 'dark'}
            onClick={() => window.pip.change({ chatTheme: 'dark' })}>Dark</button>
        </div>
      </div>
    </>}
    <button role="switch" aria-checked={p.comments} onClick={() => window.pip.change({ comments: !p.comments })}>
      <MessagesSquare size={18} /> Occasional comments <span className="switch" />
    </button>
    <button role="switch" aria-checked={p.visible} onClick={() => window.pip.change({ visible: !p.visible })}>
      <Eye size={18} /> Show on desktop <span className="switch" />
    </button>
  </section>
}
