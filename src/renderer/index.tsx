import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { PipBridge, Snapshot } from '../shared/bridge'
import { Companion } from './companion/Companion'
import './theme.css'

declare global {
  interface Window { pip: PipBridge }
}

// Only the settings window needs the painting, icons and form controls.
const Settings = lazy(() => import('./settings/Settings'))
const settings = new URL(location.href).searchParams.get('view') === 'settings'
document.title = settings ? 'Pip Settings' : 'Pip'

function App() {
  const [state, setState] = useState<Snapshot>()
  useEffect(() => {
    const unsubscribe = window.pip.subscribe(setState)
    void window.pip.read().then(initial => setState(latest => latest ?? initial))
    return unsubscribe
  }, [])
  if (!state) return null
  if (settings) return <Suspense fallback={null}><Settings state={state} /></Suspense>
  return <Companion state={state} />
}

createRoot(document.getElementById('root')!).render(<App />)
