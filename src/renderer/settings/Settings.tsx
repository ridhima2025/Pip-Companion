import { Check, RotateCcw, TriangleAlert } from 'lucide-react'
import type { Snapshot } from '../../shared/bridge'
import icon from '../art/pip.svg'
import { Appearance, ChooseCharacter, ChooseTheme, Options } from './Controls'
import { Preview } from './Preview'
import './settings.css'

export default function Settings({ state }: { state: Snapshot }) {
  const p = state.preferences
  return <main className="settings" data-theme={p.theme}>
    <header className="titlebar">
      <h1><img src={icon} alt="" width="23" height="23" /> Pip Settings</h1>
      <button className="done" onClick={() => window.pip.closeSettings()}>Done</button>
    </header>
    <div className="workspace">
      <Preview state={state} />
      <div className="controls">
        <ChooseCharacter value={p.character} />
        <ChooseTheme value={p.theme} />
        <Appearance preferences={p} />
        <Options preferences={p} editor={state.editor} chatMode={state.chat.mode} />
        <footer>
          <button onClick={() => window.pip.restoreDefaults()}><RotateCcw size={14} /> Reset defaults</button>
          {state.saveFailed
            ? <span role="alert"><TriangleAlert size={15} /> Couldn’t save</span>
            : <span><Check size={15} /> Auto-save on</span>}
        </footer>
      </div>
    </div>
  </main>
}
