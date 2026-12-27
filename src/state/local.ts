import { keepBroken, readDisk, snapshots, writeDisk } from './disk.ts'
import { hydrate, type SavedGame, type State } from './store.ts'

/**
 * Speichern auf dem Gerät, in zwei Schritten: Der Seitenspeicher nimmt sofort alles auf, was noch nicht sicher in der Datenbank liegt,
 * die Datenbank danach den Stand und nur die geänderten Partien. Keine Partie liegt dauerhaft doppelt.
 */
const KEY = 'rochade'
export const mark = (g: SavedGame) => [g.moves.length, g.result, g.date, g.reviewed ?? '', g.review?.length ?? '', g.accuracy?.w ?? '', g.accuracy?.b ?? ''].join('|')
/** Partien, die bestätigt in der Datenbank liegen, mit ihrem Kennzeichen. */
let safe = new Map<string, string>()
/** Partien, deren Schreibvorgang noch läuft. */
const onway = new Set<string>()

export interface Loaded { state: State | null; /** Tag des Stands, aus dem gerettet wurde. */ rescued?: string }
const parse = (raw: string | null | undefined) => { if (!raw) return null; try { return hydrate(JSON.parse(raw)) } catch { return null } }
const byDate = (a: SavedGame, b: SavedGame) => b.date - a.date

/** Führt beide Speicher zusammen. Es gilt der jüngere Stand, Partien aus der Datenbank bleiben in jedem Fall erhalten. */
export function merge(page: State | null, gone: string[], disk: State | null, stored: SavedGame[]): State | null {
  const s = page && (!disk || page.savedAt >= disk.savedAt) ? page : disk; if (!s) return null
  const all = new Map(stored.map((g) => [g.id, g])); if (s === page) for (const id of gone) all.delete(id)
  for (const g of s.games) all.set(g.id, g)
  return { ...s, live: s.live && all.has(s.live.id) ? null : s.live, games: [...all.values()].sort(byDate) }
}
export async function readLocal(): Promise<Loaded> {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY) } catch { /* gesperrt */ }
  const d = await readDisk(), page = parse(raw), disk = parse(d?.stand), stored: SavedGame[] = []
  safe = new Map(); for (const [id, x] of d?.games ?? []) try { const g = JSON.parse(x) as SavedGame; if (g?.id === id && Array.isArray(g.moves)) { stored.push(g); safe.set(id, mark(g)) } } catch { /* einzelne beschädigte Partie überspringen, der Eintrag bleibt liegen */ }
  let gone: string[] = []; try { gone = JSON.parse(raw ?? '{}').gone ?? [] } catch { /* unlesbar */ }
  const state = merge(page, gone, disk, stored); if (state) return { state }
  if (raw) await keepBroken(raw)
  // Kein Stand ist lesbar: der jüngste frühere Stand und alle einzeln gespeicherten Partien.
  for (const x of await snapshots()) { const old = parse(x.body); if (old && x.key !== 'vor') return { state: merge(old, [], null, stored), rescued: x.key.slice(4) } }
  return { state: stored.length ? merge(hydrate({ v: 1 }), [], null, stored) : null, rescued: stored.length ? 'partien' : undefined }
}

const text = (s: State, games: SavedGame[], more: object = {}) => JSON.stringify({ ...s, games, ...more })
export const withoutGames = (s: State) => text(s, [])
/** Meldet, ob der Stand auf mindestens einem Weg vollständig gesichert ist. */
export async function saveLocal(s: State): Promise<boolean> {
  const dirty = s.games.filter((g) => safe.get(g.id) !== mark(g)), ids = new Set(s.games.map((g) => g.id)), gone = [...new Set([...safe.keys(), ...onway])].filter((id) => !ids.has(id))
  let page = true
  try { localStorage.setItem(KEY, text(s, dirty, gone.length ? { gone } : {})) } catch { page = false }
  const marks = dirty.map((g) => [g.id, mark(g)] as const); for (const [id] of marks) onway.add(id)
  const disk = await writeDisk(withoutGames(s), dirty.map((g) => [g.id, JSON.stringify(g)]), gone)
  for (const [id] of marks) onway.delete(id)
  if (disk) { for (const [id, m] of marks) safe.set(id, m); for (const id of gone) safe.delete(id) }
  return page || disk
}
/** Jüngerer Stand eines zweiten Fensters. */
export const pageSavedAt = () => { try { return Number(JSON.parse(localStorage.getItem(KEY) ?? '{}').savedAt) || 0 } catch { return 0 } }
