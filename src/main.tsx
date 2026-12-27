import { loadPieces } from './web.ts'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree'
import './styles/base.css'
import './styles/shell.css'
import './styles/board.css'
import './styles/pages.css'
import { Shell } from './components/Shell.tsx'
import { load } from './state/store.ts'
import { startApp } from './pwa.ts'
import { loadSounds, menuSounds } from './sound/player.ts'

// Das Startprogramm beendet sich, sobald kein Fenster mehr verbunden ist.
if (location.port === '47615') new EventSource('/api/alive')
void Promise.all([load(), loadPieces().catch(() => {})]).then(() => {
  menuSounds(); void loadSounds()
  void startApp()
  createRoot(document.getElementById('root')!).render(<Shell />)
  const el = document.getElementById('splash')!
  setTimeout(() => { el.classList.add('weg'); setTimeout(() => el.remove(), 300) }, Math.max(0, 700 - performance.now()))
})
