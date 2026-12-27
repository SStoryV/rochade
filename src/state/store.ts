import { CLOUD_GAMES, openCloud, WEB } from '../web.ts'
import { keepBefore, keepDay } from './disk.ts'
import { pageSavedAt, readLocal, saveLocal, withoutGames } from './local.ts'
import { useSyncExternalStore } from 'react'
import { review, type Card } from './srs.ts'
import type { Notation } from '../chess/san.ts'
import type { Task } from '../chess/insight.ts'
import type { Verdict } from '../chess/classify.ts'

export type FullArea = 'spiel' | 'ueben' | 'ansehen'
export interface Settings {
  theme: 'system' | 'light' | 'dark'; board: string; pieces: string; notation: Notation
  bg: string; tones: string; look: number; sound: boolean; coords: boolean; legal: boolean; animation: boolean; coach?: 'auto' | 'neu' | 'mittel' | 'stark'; threads: number; hash: number; lines: number
  /** Lautstärke 0 bis 100, Töne der Menüs, Trainingsziel in Minuten pro Tag. */
  volume: number; menu: boolean; /** Leises Geräusch beim Aufnehmen einer Figur. */ lift: boolean; goal: number
  /** Vollbild je Bereich. Fehlt der Wert, gilt es am Handy beim Spielen, Üben und Prüfen. */
  full: Partial<Record<FullArea, boolean>>
  /** Pfeil für den eigenen nächsten Zug beim Ansehen einer Eröffnung. */
  guide: boolean
  /** Züge des Gegners vorlesen. */
  speak: boolean
}
export interface SavedGame { id: string; date: number; moves: string[]; result: string; reason: string; color: 'w' | 'b'; level: string; time: string; fen?: string; accuracy?: { w: number | null; b: number | null }; mode?: Mode; tally?: Record<'w' | 'b', Partial<Record<Verdict, number>>>; review?: string[]; reviewed?: number; /** Nur bei importierten Partien. */ foe?: string; foeElo?: number; event?: string; blind?: Blind }
/** 1: Gegner verdeckt, 2: nur Steine ohne Figurenart, 3: ganz blind. */
export type Blind = 1 | 2 | 3
export const blindOf = (x?: Blind | 0 | boolean): Blind | 0 => (x === true ? 3 : x || 0)
export interface LiveGame { id: string; moves: string[]; color: 'w' | 'b'; level: string; base: number; inc: number; clock: { w: number; b: number }; fen?: string; mode?: Mode; helped?: boolean; /** Blindschach: Stufe und schon verbrauchte Blicke. */ blind?: Blind | 0 | boolean; peeks?: number }
export type Mode = 'bot' | 'trainer' | 'zwei' | 'import'
export type Category = 'bullet' | 'blitz' | 'schnell' | 'frei'
export interface Mistake { fen: string; played: string; expected: string; source: string; count: number; last: number; /** Fundstellen als Partie:Halbzug. */ games?: string[]; task?: Omit<Task, 'fen' | 'played' | 'expected' | 'ply'> }
export interface LineStat { guided: number; tests: number; perfect: number; /** Beim Üben fehlerfrei und ohne Tipp. */ clean?: number }
export type Area = 'eroeffnungen' | 'taktik' | 'spielen' | 'lernen' | 'analyse'
/** Was an einem Tag geschafft wurde. Daraus liest der Trainingsplan seinen Stand. */
export type Kind = 'aufgaben' | 'varianten' | 'wiederholt' | 'partien' | 'lektionen' | 'endspiele' | 'sprint' | 'felder' | 'meister' | 'karten'
export interface PlanItem { kind: Kind; title: string; why: string; href: string; need: number; min: number }
export type RatingKey = Category | 'taktik'
export interface Study { id: string; name: string; at: number; pgn: string }
export interface Run { at: number; score: number }
export interface State {
  v: 1; savedAt: number; settings: Settings
  srs: Record<string, Card>; lines: Record<string, LineStat>
  puzzles: { rating: number; solved: number; failed: number; streak: number; best: number; themes: Record<string, [number, number]>; recent: string[]; /** Jede selbst gelöste Aufgabe einmal. */ done: string[] }
  mistakes: Record<string, Mistake>; lessons: Record<string, { done: number[]; finished: boolean }>
  time: Record<string, Partial<Record<Area, number>>>; games: SavedGame[]; live: LiveGame | null; custom: string[]; ratings: Record<Category, { value: number; games: number }>; daily: Record<string, boolean>; time_control: string
  days: Record<string, Partial<Record<Kind, number>>>; trend: Record<string, Partial<Record<RatingKey, number>>>
  plan: { day: string; goal: number; items: PlanItem[] } | null
  /** Bestenlisten der Zeitspiele, je Spielart die letzten Läufe. */
  /** Von Hand abgehakte Punkte der App-Prüfung mit Zeitpunkt. */
  checks: Record<string, number>
  runs: Record<string, { best: number; last: Run[] }>
  endgames: Record<string, { tries: number; wins: number; best: number }>
  /** Gespeicherte Analysen als PGN mit Varianten und Kommentaren. */
  studies: Study[]
  /** Meisterpartien: bestes Ergebnis beim Mitraten in Prozent. */
  masters: Record<string, { runs: number; best: number }>
  /** Kurse, die zum eigenen Repertoire gehören. */
  repertoire: string[]
  /** Wiederholungsplan der Eröffnungskarten, getrennt von den Varianten. */
  cards: Record<string, Card>
  /** Sterne je Stufe des Springerlaufs. */
  stages: Record<string, number>
  blind: Partial<Record<Blind, { games: number; wins: number; peeks: number }>>
  /** Zeitpunkt der letzten Sicherungsdatei. */
  backup: number
}

/** Nummer des Aussehens. Wer nie etwas daran geändert hat, bekommt mit einer neuen Nummer die neuen Voreinstellungen. */
const LOOK = 3
const cores = typeof navigator === 'undefined' ? 4 : navigator.hardwareConcurrency || 4
export const fresh = (): State => ({
  v: 1, savedAt: 0,
  settings: { theme: 'dark', board: 'walnuss', pieces: 'metall', bg: 'klub', tones: 'holz', look: LOOK, notation: 'figurine', sound: true, coords: true, legal: true, animation: true, threads: Math.max(1, Math.min(6, Math.floor(cores / 2))), hash: 128, lines: 3, volume: 80, menu: true, lift: true, full: {}, goal: 20, guide: true, speak: false },
  srs: {}, lines: {}, puzzles: { rating: 1000, solved: 0, failed: 0, streak: 0, best: 0, themes: {}, recent: [], done: [] },
  mistakes: {}, lessons: {}, time: {}, games: [], live: null, custom: [], daily: {}, time_control: '5+0', days: {}, trend: {}, plan: null, runs: {}, endgames: {}, masters: {}, studies: [], repertoire: [], cards: {}, stages: {}, blind: {}, checks: {}, backup: 0,
  ratings: { bullet: { value: 800, games: 0 }, blitz: { value: 800, games: 0 }, schnell: { value: 800, games: 0 }, frei: { value: 800, games: 0 } },
})

/** Ergänzt fehlende Felder und verwirft Daten, die kein gültiger Spielstand sind. */
export function hydrate(raw: unknown): State | null {
  if (!raw || typeof raw !== 'object' || (raw as State).v !== 1) return null
  const r = raw as State, f = fresh(), obj = <T,>(x: T, d: T): T => (x && typeof x === 'object' && !Array.isArray(x) ? x : d)
  // Stände aus der ersten Fassung wechseln einmalig auf das neue Aussehen. Aus der zweiten nur, was noch auf der alten Voreinstellung steht: Eine eigene Wahl bleibt.
  const v = r.settings?.look ?? 0, w = r.settings, d = f.settings, plain = v === 2 && w.board === 'himmel' && w.pieces === 'rochade'
  const old = v >= LOOK ? {} : { look: LOOK, ...(v < 2 && { theme: d.theme }), ...((v < 2 || plain) && { board: d.board, pieces: d.pieces }), ...((v < 2 || !w.bg || w.bg === 'kohle') && { bg: d.bg }) }
  return {
    ...f, savedAt: Number(r.savedAt) || 0, settings: { ...f.settings, ...obj(r.settings, f.settings), ...old }, ratings: { ...f.ratings, ...obj(r.ratings, f.ratings) }, daily: obj(r.daily, {}), time_control: r.time_control ?? f.time_control, srs: obj(r.srs, {}), lines: obj(r.lines, {}),
    puzzles: { ...f.puzzles, ...obj(r.puzzles, f.puzzles), done: solvedBefore(r) }, mistakes: obj(r.mistakes, {}), lessons: obj(r.lessons, {}), time: obj(r.time, {}),
    games: Array.isArray(r.games) ? r.games.filter((g) => g && typeof g.id === 'string' && Array.isArray(g.moves)) : [], live: r.live && Array.isArray(r.live.moves) && r.live.clock && !(Array.isArray(r.games) && r.games.some((g) => g?.id === r.live!.id)) ? r.live : null, custom: Array.isArray(r.custom) ? r.custom : [],
    days: obj(r.days, {}), trend: obj(r.trend, {}), plan: r.plan && Array.isArray(r.plan.items) ? r.plan : null, runs: obj(r.runs, {}), endgames: obj(r.endgames, {}), masters: obj(r.masters, {}), studies: Array.isArray(r.studies) ? r.studies.filter((x) => typeof x?.pgn === 'string') : [], repertoire: Array.isArray(r.repertoire) ? r.repertoire : [], cards: obj(r.cards, {}), stages: obj(r.stages, {}), blind: obj(r.blind, {}), checks: obj(r.checks, {}), backup: Number(r.backup) || 0,
  }
}

/** Ältere Stände kennen nur die letzten Versuche. Wer eine Aufgabe verfehlt hat, besitzt dazu eine Karte: ohne Karte war sie auf Anhieb gelöst. */
function solvedBefore(r: State): string[] {
  const p = r.puzzles as Partial<State['puzzles']> | undefined
  if (Array.isArray(p?.done)) return [...new Set(p.done.filter((x) => typeof x === 'string'))]
  return Array.isArray(p?.recent) ? p.recent.filter((id) => typeof id === 'string' && (!r.srs?.['puzzle:' + id] || r.srs['puzzle:' + id].box > 0)) : []
}

let state = fresh(), version = 0, timer = 0, server = false
const subs = new Set<() => void>()
export let saveStatus: 'ok' | 'cloud' | 'local' | 'error' = 'local'
/** Gesetzt, wenn der letzte Stand beschädigt war und ein früherer geladen wurde. */
export let rescued = ''
export const clearRescued = () => { rescued = ''; emit() }

const emit = () => { version++; subs.forEach((f) => f()) }
export async function load() {
  const found = await readLocal(), local = found.state; let remote: State | null = null
  if (WEB) { rescued = found.rescued ?? ''; state = local ?? state; await Promise.race([connect(state.savedAt), new Promise((r) => setTimeout(r, 5000))]); emit(); return }
  try {
    const r = await fetch('/api/state', { headers: { 'X-Rochade': '1' } })
    if (r.ok && r.headers.get('content-type')?.includes('json')) { server = true; saveStatus = 'ok'; remote = hydrate(await r.json()) }
  } catch { /* ohne Startprogramm wird nur im Browser gespeichert */ }
  state = remote && local ? (!found.rescued && local.savedAt > remote.savedAt ? local : remote) : remote ?? local ?? state
  if (state === local) rescued = found.rescued ?? ''
  emit()
}
let cloud: Awaited<ReturnType<typeof openCloud>> = null, busy = false, again = false
/** Ein Gerät ohne neueren Stand übernimmt den gespeicherten, auch wenn die Antwort erst nach dem Start eintrifft. */
async function connect(bootedAt: number) {
  try {
    const c = await openCloud(); if (!c) return
    const r = hydrate(c.stored); if (r && r.savedAt > bootedAt) state = withOlder(r, state.games)
    cloud = c; saveStatus = 'cloud'; emit(); if (!r || r.savedAt < state.savedAt) void push()
  } catch { /* ohne Seitenspeicher bleibt der Stand auf diesem Gerät */ }
}
/** Der Seitenspeicher fasst nur die neuesten Partien. Ältere bleiben auf dem Gerät erhalten. */
export function withOlder(r: State, mine: SavedGame[]): State {
  if (r.games.length < CLOUD_GAMES) return r
  const last = Math.min(...r.games.map((g) => g.date)), have = new Set(r.games.map((g) => g.id)); return { ...r, games: [...r.games, ...mine.filter((g) => g.date <= last && !have.has(g.id))] }
}
async function push() {
  if (!cloud) return
  if (busy) { again = true; return }
  busy = true
  try { await cloud.write(state); if (saveStatus !== 'cloud') { saveStatus = 'cloud'; emit() } } catch { if (saveStatus !== 'error') { saveStatus = 'error'; emit() } }
  await new Promise((r) => setTimeout(r, 2000)); busy = false
  if (again) { again = false; void push() }
}
async function flush() {
  clearTimeout(timer); timer = 0
  state.savedAt = Date.now()
  if (day !== today()) { day = today(); void keepDay(day, withoutGames(state)) }
  const local = saveLocal(state), body = server ? JSON.stringify(state) : ''
  if (WEB && cloud) { void push(); return }
  let ok = await local
  if (server) try { ok = (await fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Rochade': '1' }, body, keepalive: body.length < 60000 })).ok } catch { ok = false }
  const next = ok ? (server ? 'ok' : 'local') : 'error'
  if (next !== saveStatus) { saveStatus = next; emit() }
}
export const get = () => state
/** Die Partie, die gerade wirklich läuft. Eine beendete bleibt bis zum Verlassen der Seite sichtbar, zählt hier aber nicht. */
export const running = (s: State) => (s.live && !s.games.some((g) => g.id === s.live!.id) ? s.live : null)
/** Speichert den Stand und liest ihn zur Kontrolle wieder ein. */
export async function verifySaving(): Promise<boolean> {
  await flush(); const at = state.savedAt
  if (cloud) return saveStatus === 'cloud'
  try { const r = server ? hydrate(await (await fetch('/api/state', { headers: { 'X-Rochade': '1' }, cache: 'no-store' })).json()) : (await readLocal()).state; return !!r && r.savedAt === at && r.games.length === state.games.length } catch { return false }
}
/** Tag des letzten aufgehobenen Tagesstands. */
let day = ''
export function update(fn: (s: State) => void) { fn(state); emit(); if (!timer && typeof window !== 'undefined') timer = window.setTimeout(flush, 600) }
/** Speichert sofort, etwa nach jedem Zug einer Partie. */
export const updateNow = (fn: (s: State) => void) => { fn(state); emit(); if (typeof window !== 'undefined') void flush() }
/** Ersetzt den ganzen Stand. Der bisherige bleibt vollständig als früherer Stand liegen. */
export async function replaceAll(s: State) { const had = JSON.stringify(state), kept = typeof indexedDB === 'undefined' || await keepBefore(had); state = s; emit(); if (typeof window !== 'undefined') await flush(); return kept }
if (typeof window !== 'undefined') {
  const now = () => { if (timer) void flush() }
  window.addEventListener('pagehide', now)
  // iOS beendet Apps im Hintergrund ohne weiteres Ereignis. Deshalb wird schon beim Verlassen gespeichert.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') now() })
  // Ein zweites Fenster hat gespeichert: dessen jüngeren Stand übernehmen, statt ihn später zu überschreiben.
  window.addEventListener('storage', () => { if (!timer && pageSavedAt() > state.savedAt) void readLocal().then((x) => { if (x.state && !timer && x.state.savedAt > state.savedAt) { state = x.state; emit() } }) })
}

/** Ein einzelner Wert aus dem Spielstand. Die Ansicht zeichnet sich nur neu, wenn sich genau dieser Wert ändert. Nur für Texte, Zahlen und Schalter gedacht. */
export const usePick = <T extends string | number | boolean>(f: (s: State) => T): T => useSyncExternalStore(listen, () => f(get()))
const listen = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useStore(): State {
  useSyncExternalStore(listen, () => version)
  return state
}

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Zählt eine erledigte Übung für den heutigen Tag. */
export function count(s: State, kind: Kind, n = 1) {
  const d = (s.days[today()] ??= {}); d[kind] = (d[kind] ?? 0) + n
}
/** Merkt sich den letzten Wert des Tages, daraus entsteht der Verlauf. */
export function noteRating(s: State, key: RatingKey, value: number) {
  (s.trend[today()] ??= {})[key] = value
}
export function noteRun(s: State, id: string, score: number, at = Date.now()) {
  const r = (s.runs[id] ??= { best: 0, last: [] }), record = score > r.best
  r.best = Math.max(r.best, score); r.last = [{ at, score }, ...r.last].slice(0, 30); return record
}

/** Der Platz ist begrenzt, damit der gesamte Stand sicher speicherbar bleibt. */
export const STUDY_ROOM = WEB ? 200000 : 20e6
export function saveStudy(s: State, x: { id?: string; name: string; pgn: string }, at = Date.now()): string | null {
  const rest = s.studies.filter((y) => y.id !== x.id); if (rest.reduce((a, y) => a + y.pgn.length, x.pgn.length) > STUDY_ROOM) return null
  const id = x.id ?? 'a' + at; s.studies = [{ id, name: x.name.trim() || 'Ohne Namen', pgn: x.pgn, at }, ...rest]; return id
}

export const grade = (key: string, ok: boolean) => update((s) => { s.srs[key] = review(s.srs[key], ok); if (key.startsWith('line:')) count(s, 'varianten') })
export const addMistake = (fen: string, played: string, expected: string, source: string) => update((s) => {
  const k = fen.split(' ').slice(0, 4).join(' ') + '|' + played, m = s.mistakes[k]
  s.mistakes[k] = { ...m, fen, played, expected, source, count: (m?.count ?? 0) + 1, last: Date.now() }
  const keys = Object.keys(s.mistakes)
  if (keys.length > (WEB ? 400 : 5000)) { const old = keys.sort((a, b) => s.mistakes[a].last - s.mistakes[b].last)[0]; delete s.mistakes[old]; delete s.srs['fehler:' + old] }
})

/** Elo-Schritt für die Taktikwertung. */
export const ratingAfter = (rating: number, puzzle: number, ok: boolean, played: number) => {
  const k = played < 30 ? 40 : 20
  return Math.round(Math.max(300, Math.min(3200, rating + k * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((puzzle - rating) / 400))))))
}
/** Eine Variante gilt als angefangen, egal in welcher Übungsart. */
export const beginLine = (key: string) => { if (!get().lines[key]) update((s) => { s.lines[key] = { guided: 0, tests: 0, perfect: 0 } }) }
/** Auch mit Umweg gelöst zählt. Die gezeigte Lösung zählt nicht. */
export const markSolved = (id: string) => { if (!get().puzzles.done.includes(id)) update((s) => { s.puzzles.done.push(id) }) }
export const recordPuzzle = (id: string, themes: string[], rating: number, ok: boolean, rated: boolean) => update((s) => {
  const p = s.puzzles
  if (rated) { p.rating = ratingAfter(p.rating, rating, ok, p.solved + p.failed); noteRating(s, 'taktik', p.rating) }
  count(s, 'aufgaben')
  if (ok) { p.solved++; p.streak++; p.best = Math.max(p.best, p.streak) } else { p.failed++; p.streak = 0 }
  for (const t of themes) { const x = (p.themes[t] ??= [0, 0]); x[ok ? 0 : 1]++ }
  if (ok && !p.done.includes(id)) p.done.push(id)
  p.recent = [id, ...p.recent.filter((x) => x !== id)].slice(0, 600)
  const key = 'puzzle:' + id
  if (!ok || s.srs[key]) s.srs[key] = review(s.srs[key], ok)
})
