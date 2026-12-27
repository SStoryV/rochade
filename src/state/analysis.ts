import { useSyncExternalStore } from 'react'
import { VERDICTS, type Verdict } from '../chess/classify.ts'
import { pack, phaseOf, unpack, type GameReview, type Phase } from '../chess/review.ts'
import { reviewMoves } from '../chess/rate.ts'
import { replay } from '../chess/tree.ts'
import { tasksOf } from '../chess/insight.ts'
import { addTasks } from './fehler.ts'
import { shardOf } from '../web.ts'
import { get, update, type SavedGame, type State } from './store.ts'

export interface Job { id: string; part: number; error?: string }
let job: Job | null = null, ac: AbortController | null = null
const subs = new Set<() => void>(), set = (j: Job | null) => { job = j; subs.forEach((f) => f()) }
export const useJob = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => job)

export function pathOf(g: { moves: string[]; fen?: string }) { const c = replay(g.moves, g.fen), v = c.history({ verbose: true }); return v.length ? [v[0].before, ...v.map((m) => m.after)] : [c.fen()] }
const memo = new WeakMap<string[], GameReview | null>()
export function reviewOf(g?: SavedGame): GameReview | null {
  if (!g?.review) return null
  if (!memo.has(g.review)) memo.set(g.review, unpack(g.review, pathOf(g), g.moves))
  return memo.get(g.review)!
}

/** Zugweise Bewertungen brauchen Platz. Ältere Partien behalten Genauigkeit und Zählung und werden beim Öffnen neu gerechnet. */
export const REVIEW_BUDGET = 180000
export function storeReview(s: State, id: string, r: GameReview) {
  const g = s.games.find((x) => x.id === id); if (!g) return
  const few = (k: 'w' | 'b') => Object.fromEntries(VERDICTS.filter((v) => r.counts[k][v]).map((v) => [v, r.counts[k][v]])) as Partial<Record<Verdict, number>>
  g.accuracy = r.accuracy; g.tally = { w: few('w'), b: few('b') }; g.review = pack(r); g.reviewed = Date.now()
  let room = REVIEW_BUDGET
  for (const x of s.games.filter((x) => shardOf(x.id) === shardOf(id)).sort((a, b) => (b.reviewed ?? 0) - (a.reviewed ?? 0))) if (x.review) { room -= x.review.reduce((a, l) => a + l.length + 3, 0); if (room < 0 && x !== g) delete x.review }
}

/** Bewertet eine gespeicherte Partie im Hintergrund, auch wenn die Seite wechselt. */
export async function analyseGame(id: string, again = false) {
  const g = get().games.find((x) => x.id === id)
  if (!g || !g.moves.length || (!again && reviewOf(g)?.rich) || (job?.id === id && !job.error)) return
  ac?.abort(); const c = (ac = new AbortController()); set({ id, part: 0 })
  try {
    const fens = pathOf(g), r = await reviewMoves(fens, g.moves, (part) => { if (!c.signal.aborted) set({ id, part }) }, c.signal)
    if (!r || c.signal.aborted) return
    const first = !g.accuracy
    update((s) => { storeReview(s, id, r); if (g.mode !== 'zwei') addTasks(s, id, tasksOf(r, g.color), !first) })
    set(null)
  } catch (e) { if (!c.signal.aborted) set({ id, part: 0, error: (e as Error).message }) }
}
/** Wertet alle offenen Partien nacheinander aus, die neueste zuerst. */
export interface Batch { done: number; total: number }
let batch: Batch | null = null
export const useBatch = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => batch)
export async function analyseAll() {
  if (batch) return
  const ids = get().games.filter((g) => g.moves.length > 1 && !g.accuracy).map((g) => g.id); batch = { done: 0, total: ids.length }; subs.forEach((f) => f())
  for (const id of ids) { await analyseGame(id); if (batch === null || !get().games.find((g) => g.id === id)?.accuracy) break; batch = { ...batch, done: batch.done + 1 }; subs.forEach((f) => f()) }
  batch = null; subs.forEach((f) => f())
}
export function stopAll() { batch = null; stopAnalysis(); subs.forEach((f) => f()) }

export function stopAnalysis() { ac?.abort(); ac = null; if (job) set(null) }

/** Zählung der eigenen Züge über alle bewerteten Partien. */
/** Eigene Genauigkeit je Partiephase über die letzten ausgewerteten Partien. Eine Phase zählt erst ab drei eigenen Zügen in einer Partie. */
export function ownPhases(games: SavedGame[], max = 20) {
  const sum: Record<Phase, number[]> = { eroeffnung: [], mittelspiel: [], endspiel: [] }; let n = 0
  for (const g of games) {
    if (n >= max) break
    if (g.mode === 'zwei') continue
    const r = reviewOf(g); if (!r) continue; n++
    const own = r.moves.filter((m) => m.mover === g.color).map((m) => phaseOf(m.fen, m.ply))
    for (const p of Object.keys(sum) as Phase[]) { const v = r.phases[g.color][p]; if (v !== null && own.filter((x) => x === p).length >= 3) sum[p].push(v) }
  }
  return { games: n, phases: (Object.keys(sum) as Phase[]).map((id) => ({ id, n: sum[id].length, acc: sum[id].length ? sum[id].reduce((a, b) => a + b, 0) / sum[id].length : null })) }
}
export function ownTally(games: SavedGame[]) {
  const n = Object.fromEntries(VERDICTS.map((v) => [v, 0])) as Record<Verdict, number>; let count = 0
  for (const g of games) { if (g.mode === 'zwei' || !g.tally) continue; count++; for (const v of VERDICTS) n[v] += g.tally[g.color][v] ?? 0 }
  return { games: count, n, total: VERDICTS.reduce((a, v) => a + n[v], 0) }
}
