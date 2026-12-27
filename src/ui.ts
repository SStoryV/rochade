export { liftSound, moveSound, sound } from './sound/player.ts'
import { parentOf } from './nav.ts'
import { asset, WEB } from './web.ts'
import { useEffect, useRef, useState } from 'react'
import { today, update, type Area } from './state/store.ts'

/** Kleine Navigation über den Adressanker, damit Vor und Zurück im Browser funktionieren. */
export const go = (path: string) => { if (WEB) { stack.push(path); dispatchEvent(new Event('hashchange')) } else location.hash = '#/' + path }
const stack = ['start']
if (WEB && typeof document !== 'undefined') document.addEventListener('click', (e) => { const a = (e.target as Element).closest?.('a[href^="#/"]'); if (a) { e.preventDefault(); go(decodeURIComponent(a.getAttribute('href')!.slice(2))) } })
export const toTop = (smooth = false) => document.querySelector('main')?.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
export const back = () => { if (WEB) { if (stack.length > 1) stack.pop(); else stack[0] = parentOf(read())?.path ?? 'start'; dispatchEvent(new Event('hashchange')) } else if (moved) history.back(); else go(parentOf(read())?.path ?? 'start') }
/** Wurde die App direkt auf einer Unterseite geöffnet, führt Zurück zur übergeordneten Seite statt aus der App heraus. */
let moved = false
if (typeof window !== 'undefined') addEventListener('hashchange', () => { moved = true })
const read = () => WEB ? stack[stack.length - 1].split('/') : decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/')
export function useRoute() {
  const [r, set] = useState(read)
  // Ein Tippen zwischen Anzeige und Anmeldung zählt mit.
  useEffect(() => { const f = () => { set(read()); toTop() }; addEventListener('hashchange', f); set((x) => (x.join('/') === read().join('/') ? x : read())); return () => removeEventListener('hashchange', f) }, [])
  return r
}

export function useKeys(map: Record<string, () => void>) {
  const ref = useRef(map); ref.current = map
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const h = ref.current[e.key]; if (h) { e.preventDefault(); h() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
}

let hidden = 0, lost = 0
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hidden ||= Date.now(); else if (hidden) { lost += Date.now() - hidden; hidden = 0 } })
/** Uhr der Zeitspiele. Sie steht, solange die App im Hintergrund ist, zum Beispiel bei einem Anruf. */
export const playClock = () => (hidden || Date.now()) - lost

/** Zählt nur Zeit, in der das Fenster sichtbar ist und in den letzten zwei Minuten etwas passiert ist. */
export function useTraining(area: Area) {
  useEffect(() => {
    let last = Date.now()
    const act = () => { last = Date.now() }
    const id = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - last < 120000) update((s) => { const d = (s.time[today()] ??= {}); d[area] = (d[area] ?? 0) + 10 }) }, 10000)
    addEventListener('pointerdown', act); addEventListener('keydown', act)
    return () => { clearInterval(id); removeEventListener('pointerdown', act); removeEventListener('keydown', act) }
  }, [area])
}
export const fmtDuration = (s: number) => s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`

export const BACKGROUNDS: Record<string, string> = { kohle: 'Kohle', wald: 'Wald', nacht: 'Nacht', pflaume: 'Pflaume', kaffee: 'Kaffee' }
/** Holzbretter haben ein Bild, die Farben gelten dann für Koordinaten und als Ersatz, bis es geladen ist. */
export const BOARDS: Record<string, { title: string; light: string; dark: string; img?: string }> = {
  walnuss: { title: 'Walnussholz', light: '#e2c193', dark: '#8a5a37', img: 'walnuss' }, ahorn: { title: 'Ahorn und Kirsche', light: '#ecd6b0', dark: '#b67b46', img: 'ahorn' },
  himmel: { title: 'Himmel', light: '#f1f5fb', dark: '#5596f2' }, wiese: { title: 'Wiese', light: '#eceed3', dark: '#6f9b52' },
  petrol: { title: 'Petrol', light: '#e9ede8', dark: '#5d8a8c' }, nuss: { title: 'Nussbaum', light: '#ecd9b9', dark: '#ae7d57' }, schiefer: { title: 'Schiefer', light: '#dde3ea', dark: '#7d90a5' },
  moos: { title: 'Moos', light: '#eceed6', dark: '#7a9461' }, ziegel: { title: 'Ziegel', light: '#f2e2d8', dark: '#b8705c' }, tinte: { title: 'Tinte', light: '#a9b4c4', dark: '#4d5d75' },
}
export const boardStyle = (id: string) => { const b = BOARDS[id] ?? BOARDS.himmel; return { '--light': b.light, '--dark': b.dark, ...(b.img && { '--face': `url(${new URL(asset(`boards/${b.img}.webp`), location.href).href}) 0 0 / 100% 100%` }) } as React.CSSProperties }
export const PIECES: Record<string, string> = { rochade: 'Rochade', staunton: 'Staunton Holz', cburnett: 'Klassisch', merida: 'Merida', rhosgfx: 'Terrakotta', mpchess: 'Kontur', celtic: 'Keltisch', spatial: 'Relief', chessnut: 'Chessnut', fantasy: 'Fantasy' }
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
