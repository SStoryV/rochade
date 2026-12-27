import { isError } from '../chess/classify.ts'
import { reviewOf } from './analysis.ts'
import { ownGames, scoreOf } from './insights.ts'
import { today, type SavedGame, type State } from './store.ts'

/** Runde Teilstriche um einen Wertebereich: Vielfache von 1, 2 oder 5, höchstens etwa n Stufen. */
export function ticksOf(lo: number, hi: number, n = 3): number[] {
  const span = Math.max(hi - lo, 1), raw = span / n, p = 10 ** Math.floor(Math.log10(raw)), step = Math.max(1, [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw - 1e-9)!), out = [Math.floor(lo / step) * step]
  while (out.at(-1)! < hi || out.length < 2) out.push(out.at(-1)! + step)
  return out
}

/** Trainierte Sekunden in einem Zeitraum: die letzten Tage, wahlweise um Tage zurückversetzt. */
export function trained(s: Pick<State, 'time'>, days: number, back = 0, now = new Date()): number {
  let sum = 0
  for (let i = back; i < back + days; i++) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); for (const v of Object.values(s.time[today(d)] ?? {})) sum += v ?? 0 }
  return sum
}

export interface Bin { from: number; to: number; moves: number; errors: number }
/** In welchem Abschnitt der Partie die eigenen Fehler passieren. Gezählt wird je eigenem Zug, sonst wären lange Partien im Vorteil. */
export function errorsByMove(games: SavedGame[], max = 30): { games: number; bins: Bin[] } {
  const bins = [1, 11, 21, 31, 41].map((from, i): Bin => ({ from, to: i === 4 ? Infinity : from + 9, moves: 0, errors: 0 })); let n = 0
  for (const g of games) {
    if (n >= max) break
    if (g.mode === 'zwei' || g.fen) continue
    const r = reviewOf(g); if (!r) continue; n++
    for (const m of r.moves) if (m.mover === g.color) { const b = bins[Math.min(4, Math.floor(m.ply / 20))]; b.moves++; if (isError(m.verdict)) b.errors++ }
  }
  return { games: n, bins }
}

export interface Foe { level: string; n: number; points: number }
/** Bilanz gegen jeden Bot, schwächster zuerst. */
export function byFoe(s: Pick<State, 'games'>): Foe[] {
  const m = new Map<string, Foe>()
  for (const g of ownGames(s)) { if (g.mode !== 'bot') continue; const x = m.get(g.level) ?? { level: g.level, n: 0, points: 0 }; x.n++; x.points += scoreOf(g); m.set(g.level, x) }
  return [...m.values()]
}

/** Wodurch Partien verloren gingen, häufigster Grund zuerst. */
export function lossesBy(s: Pick<State, 'games'>): [string, number][] {
  const m = new Map<string, number>()
  for (const g of ownGames(s)) if (scoreOf(g) === 0 && g.reason) m.set(g.reason, (m.get(g.reason) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}

/** Wie viele Wiederholungen an den nächsten Tagen fällig werden. Überfälliges zählt zu heute, gezählt wird wie unter „Wiederholen“. */
export function dueAhead(s: Pick<State, 'srs'>, days = 7, now = new Date()): { date: Date; n: number }[] {
  const out = [...Array(days)].map((_, i) => { const d = new Date(now); d.setHours(23, 59, 59, 999); d.setDate(d.getDate() + i); return { date: d, n: 0 } })
  for (const c of Object.values(s.srs)) { const i = out.findIndex((d) => c.due <= d.date.getTime()); if (i >= 0) out[i].n++ }
  return out
}
