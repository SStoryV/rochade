import { loadDrawn, preload } from './web.ts'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree'
import '@fontsource-variable/gabarito'
import './styles/base.css'
import './styles/shell.css'
import './styles/board.css'
import './styles/pages.css'
import './styles/start.css'
import './styles/play.css'
import './styles/training.css'
import './styles/openings.css'
import './styles/progress.css'
import { Shell } from './components/Shell.tsx'
import { get, load } from './state/store.ts'
import { startApp } from './pwa.ts'
import { boardOf, boardUrl } from './ui.ts'
import { loadSounds, menuSounds } from './sound/player.ts'

// Das Startprogramm beendet sich, sobald kein Fenster mehr verbunden ist.
if (location.port === '47615') new EventSource('/api/alive')
void load().then(() => { const s = get().settings; return preload(s.pieces, ...(boardOf(s.board).img ? [boardUrl(s.board), boardUrl(s.board, true)] : [])) }).then(() => {
  menuSounds(); void loadSounds()
  void startApp()
  createRoot(document.getElementById('root')!).render(<Shell />)
  const el = document.getElementById('splash')!
  setTimeout(() => { el.classList.add('weg'); setTimeout(() => el.remove(), 300) }, Math.max(0, 350 - performance.now()))
  // Die übrigen Figurensätze kommen, wenn alles andere steht.
  setTimeout(() => void loadDrawn(), 4000)
})
