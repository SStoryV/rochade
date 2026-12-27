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

export const BACKGROUNDS: Record<string, string> = { klub: 'Klub', kohle: 'Kohle', wald: 'Wald', nacht: 'Nacht', pflaume: 'Pflaume', kaffee: 'Kaffee' }
/** light und dark gelten auch für Koordinaten und als Ersatz, bis das Bild geladen ist. hl ist die Farbe der Hervorhebungen, rim der Rahmen. */
export interface BoardLook { title: string; kind: 'echt' | 'flach'; light: string; dark: string; img?: true; hl?: string; rim?: string; mark?: string }
export const BOARDS: Record<string, BoardLook> = {
  walnuss: { title: 'Walnuss', kind: 'echt', light: '#dfbd8b', dark: '#7d5236', img: true, hl: '#d6e05a', rim: '#3a2217', mark: '#6b4128' }, ahorn: { title: 'Ahorn und Kirsche', kind: 'echt', light: '#e8c899', dark: '#a7663c', img: true, hl: '#d9e257', rim: '#5a2c17', mark: '#8c4f2a' },
  eiche: { title: 'Räuchereiche', kind: 'echt', light: '#cbc1b2', dark: '#5b5652', img: true, hl: '#c9e06a', rim: '#24211f', mark: '#4a4541' }, marmor: { title: 'Grüner Marmor', kind: 'echt', light: '#e4e2dc', dark: '#3f6e58', img: true, hl: '#f2d25a', rim: '#16241d', mark: '#335a48' }, stein: { title: 'Sandstein und Schiefer', kind: 'echt', light: '#cdc6ba', dark: '#69757f', img: true, hl: '#f0cf62', rim: '#262b30', mark: '#545f68' },
  filz: { title: 'Filz', kind: 'flach', light: '#efe8d4', dark: '#55826a' }, himmel: { title: 'Himmel', kind: 'flach', light: '#f1f5fb', dark: '#5596f2' }, wiese: { title: 'Wiese', kind: 'flach', light: '#eceed3', dark: '#6f9b52' },
  petrol: { title: 'Petrol', kind: 'flach', light: '#e9ede8', dark: '#5d8a8c' }, nuss: { title: 'Nussbaum', kind: 'flach', light: '#ecd9b9', dark: '#ae7d57' }, schiefer: { title: 'Schiefer', kind: 'flach', light: '#dde3ea', dark: '#7d90a5' },
  moos: { title: 'Moos', kind: 'flach', light: '#eceed6', dark: '#7a9461' }, ziegel: { title: 'Ziegel', kind: 'flach', light: '#f2e2d8', dark: '#b8705c' }, tinte: { title: 'Tinte', kind: 'flach', light: '#a9b4c4', dark: '#4d5d75' },
}
export const boardOf = (id: string) => BOARDS[id] ?? BOARDS.walnuss
/** small: verkleinertes Bild für Vorschaubretter. */
export const boardStyle = (id: string, small = false) => { const k = BOARDS[id] ? id : 'walnuss', b = BOARDS[k]; return { '--light': b.light, '--dark': b.dark, '--rim': b.rim ?? `color-mix(in oklab, ${b.dark}, #0b0d0c 62%)`, ...(b.hl && { '--hl': b.hl }), ...(b.mark && { '--mark': b.mark }), ...(b.img && { '--face': `url(${boardUrl(k, small)}) 0 0 / 100% 100%` }) } as React.CSSProperties }
export const boardUrl = (id: string, small = false) => new URL(asset(`boards/${id}${small ? '-klein' : ''}.webp`), location.href).href
export const PIECES: Record<string, { title: string; text: string; kind: 'flach' | 'linie' | 'raum' }> = {
  metall: { title: 'Metall', text: 'Silber und Anthrazit', kind: 'flach' }, gold: { title: 'Gold', text: 'Gold und Bronze', kind: 'flach' }, rosegold: { title: 'Roségold', text: 'Roségold und Amethyst', kind: 'flach' }, furnier: { title: 'Holz', text: 'Ahorn und Nussbaum', kind: 'flach' }, glas: { title: 'Glas', text: 'Klar und rauchig', kind: 'flach' }, neon: { title: 'Neon', text: 'Türkis und Pink', kind: 'flach' },
  rochade: { title: 'Rochade', text: 'Eigener Satz, schlicht', kind: 'linie' }, cburnett: { title: 'Klassisch', text: 'Wie im Schachbuch', kind: 'linie' }, merida: { title: 'Merida', text: 'Fein gezeichnet', kind: 'linie' }, rhosgfx: { title: 'Terrakotta', text: 'Warm und rund', kind: 'linie' }, mpchess: { title: 'Kontur', text: 'Kräftige Linien', kind: 'linie' },
  celtic: { title: 'Keltisch', text: 'Mit Knotenmuster', kind: 'linie' }, spatial: { title: 'Relief', text: 'Mit Lichtkante', kind: 'linie' }, chessnut: { title: 'Chessnut', text: 'Schlicht', kind: 'linie' }, fantasy: { title: 'Fantasy', text: 'Verspielt', kind: 'linie' },
  klub: { title: 'Klub', text: 'Ahorn und Ebenholz', kind: 'raum' }, staunton: { title: 'Staunton', text: 'Buchsbaum und Rosenholz', kind: 'raum' }, messing: { title: 'Messing', text: 'Messing und Stahl', kind: 'raum' }, marmor: { title: 'Marmor', text: 'Weißer und grüner Marmor', kind: 'raum' },
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
