import { lazy, Suspense, useEffect, useState } from 'react'
import { Flame, RefreshCw, Search as SearchIcon } from './icons.tsx'
import { useRoute } from '../ui.ts'
import { asset } from '../web.ts'
import { engine } from '../chess/engine.ts'
import { clearRescued, rescued, running, saveStatus, useStore } from '../state/store.ts'
import { dueKeys } from '../state/srs.ts'
import { queue } from '../state/fehler.ts'
import { streakOf } from '../state/rank.ts'
import { GROUPS, PLACES, placeOf, tabOf, TABS, type Place, focused } from '../nav.ts'
import { AskHost } from './Ask.tsx'
import { Search } from './Search.tsx'
import { useOffline } from '../pwa.ts'
import { Guard } from './Guard.tsx'
import { Wait } from './Art.tsx'

const load = {
  start: () => import('../pages/Home.tsx'), spielen: () => import('../pages/Play.tsx'), training: () => import('../pages/Training.tsx'), lernen: () => import('../pages/Learn.tsx'),
  eroeffnungen: () => import('../pages/Openings.tsx'), taktik: () => import('../pages/Tactics.tsx'), endspiele: () => import('../pages/Endgames.tsx'), meister: () => import('../pages/Masters.tsx'), koordinaten: () => import('../pages/Coords.tsx'), springer: () => import('../pages/Springer.tsx'), blind: () => import('../pages/Blind.tsx'), analyse: () => import('../pages/Analyse.tsx'),
  partien: () => import('../pages/Games.tsx'), fortschritt: () => import('../pages/Progress.tsx'), einstellungen: () => import('../pages/Settings.tsx'), wiederholen: () => import('../pages/Review.tsx'), design: () => import('../pages/Design.tsx'),
  review: () => import('../pages/GameReview.tsx'), fehler: () => import('../pages/Mistakes.tsx'), mehr: () => import('../pages/More.tsx'), einschaetzen: () => import('../pages/Judge.tsx'), pruefung: () => import('../pages/Check.tsx'),
}
const pages = Object.fromEntries(Object.entries(load).map(([k, f]) => [k, lazy(f)])) as Record<keyof typeof load, React.LazyExoticComponent<React.ComponentType<{ route: string[] }>>>
/** Nach dem Start die übrigen Seiten holen, damit jeder Wechsel sofort da ist. */
const warm = async () => { for (const f of Object.values(load)) { try { await f() } catch { return } await new Promise((r) => setTimeout(r, 40)) } }

/** Statusleiste des Handys und Titelleiste des Fensters in der Farbe des Hintergrunds. */
const tone = () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())
function useLook() {
  const st = useStore().settings
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)'), want = () => (st.theme === 'system' ? (mq.matches ? 'dark' : 'light') : st.theme), d = document.documentElement
    const f = () => { if (d.dataset.theme !== want()) d.dataset.theme = want(); tone() }, o = new MutationObserver(f)
    f(); mq.addEventListener('change', f); o.observe(d, { attributeFilter: ['data-theme'] }); return () => { mq.removeEventListener('change', f); o.disconnect() }
  }, [st.theme])
  useEffect(() => { document.documentElement.dataset.bg = st.bg; tone() }, [st.bg])
  useEffect(() => { engine.configure(st.threads, st.hash) }, [st.threads, st.hash])
}

export function Shell() {
  const off = useOffline(), route = useRoute(), s = useStore(), key = (route[0] in pages ? route[0] : 'start') as keyof typeof pages, Page = pages[key], [find, setFind] = useState(false)
  useLook()
  useEffect(() => { const t = setTimeout(() => void warm(), 1200); return () => clearTimeout(t) }, [])
  useEffect(() => {
    const no = (e: Event) => { if (!(e.target as HTMLElement).closest('input, textarea')) e.preventDefault() }
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) setFind(true) } }, open = () => setFind(true)
    addEventListener('contextmenu', no); addEventListener('dragstart', no); addEventListener('keydown', k); addEventListener('suche', open)
    return () => { removeEventListener('contextmenu', no); removeEventListener('dragstart', no); removeEventListener('keydown', k); removeEventListener('suche', open) }
  }, [])
  const due = dueKeys(s.srs).length, wrong = queue(s).filter((x) => x.due).length, place = placeOf(key), tab = tabOf(key), n: Record<string, number> = { start: due, fehler: wrong }, streak = streakOf(s.time)
  const link = (p: Place) => <a key={p.id} href={'#/' + p.id} className={'hue-' + p.hue + (place === p.id ? ' on' : '')} aria-current={place === p.id ? 'page' : undefined} title={p.title}><p.icon size={22} solid={place === p.id} /><span>{p.title}</span>{n[p.id] > 0 && <b className="count" aria-label={`${n[p.id]} fällig`}>{n[p.id] > 99 ? '99+' : n[p.id]}</b>}</a>
  const list = PLACES.filter((p) => !p.hidden)
  return <div className={'app' + (key === 'spielen' && running(s) ? ' ingame' : focused(route) ? ' focus' : '')}>
    <nav className="side" aria-label="Hauptnavigation">
      <a className="brand" href="#/start"><img src={asset('icon.svg')} alt="" width="40" height="40" /><b>Rochade</b></a>
      <button className="find" onClick={() => setFind(true)} title="Suche"><SearchIcon size={19} /><span>Suche</span><kbd>Strg K</kbd></button>
      <div className="side-list">{list.filter((p) => p.group === 'haupt').map(link)}{GROUPS.map(([id, title]) => <div key={id} role="group" aria-label={title}><h2>{title}</h2>{list.filter((p) => p.group === id).map(link)}</div>)}</div>
      <a className={'streaky' + (streak ? ' lit' : '')} href="#/fortschritt" title={`${streak} Tage in Folge trainiert`}><Flame size={24} solid={streak > 0} /><b>{streak}</b><span>{streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}</span></a>
    </nav>
    <main key={route.slice(0, 2).join('/')}>{off === 'neu' && route.length < 2 && !(key === 'spielen' && running(s)) && key !== 'einstellungen' && <div className="banner" role="status"><RefreshCw size={20} /><p>Eine neue Fassung ist da. Dein Fortschritt bleibt erhalten.</p><button className="btn main" onClick={() => location.reload()}>Jetzt aktualisieren</button></div>}{saveStatus === 'error' && <div className="save-err" role="alert"><p>Dein Fortschritt lässt sich gerade nicht speichern, meist ist der Speicher des Geräts voll. Gelöscht wurde nichts. Speichere jetzt eine Sicherung und schaffe Platz, solange die App offen ist.</p><a className="btn" href="#/einstellungen">Zur Sicherung</a></div>}{rescued && <div className="save-err note" role="status"><p>{rescued === 'partien' ? 'Der letzte Stand war beschädigt. Deine Partien sind wiederhergestellt, der Trainingsstand fehlt. Lade dafür eine Sicherung.' : `Der letzte Stand war beschädigt. Geladen ist der vom ${new Date(rescued + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, alle Partien sind da.`}</p><a className="btn" href="#/einstellungen">Sicherung laden</a><button className="btn quiet" onClick={clearRescued}>Verstanden</button></div>}<Guard key={key}><Suspense fallback={<Wait />}><Page route={route} /></Suspense></Guard></main>
    <nav className="tabs" aria-label="Bereiche">{TABS.map((t) => <a key={t.id} href={'#/' + t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined}><t.icon size={25} solid={tab === t.id} /><span>{t.title}</span>{t.id === 'start' && due > 0 && <b className="count" aria-label={`${due} fällig`}>{due > 99 ? '99+' : due}</b>}</a>)}</nav>
    {find && <Search onClose={() => setFind(false)} />}
    <AskHost />
  </div>
}
