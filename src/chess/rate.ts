import { loadData, type Eco } from '../data.ts'
import { epd } from './course.ts'
import { engine } from './engine.ts'
import { Reviewer, reviewGame, type GameReview, type MoveReview, type Probe } from './review.ts'

/** Eine Nachprüfung bekommt die dreifache Zeit. Drei Varianten zeigen, wie gut die Alternativen sind. */
const probeWith = (ms: number, signal?: AbortSignal): Probe => (fen, effort) => engine.search(fen, { movetime: ms * effort, multipv: 3, signal })

export async function reviewMoves(fens: string[], ucis: string[], onStep: (part: number) => void, signal: AbortSignal): Promise<GameReview | null> {
  const eco = await loadData<Eco>('eco')
  return reviewGame(fens, ucis, probeWith(Math.max(250, Math.min(450, 32000 / fens.length)), signal), (f) => !!eco?.positions[epd(f)], (d) => onStep(d / ucis.length), signal)
}
/** Bewertet einen einzelnen Zug, während gespielt oder geübt wird. book entscheidet der Aufrufer, sonst gilt die Eröffnungsliste. */
export async function rateMove(fen: string, uci: string, o: { ply?: number; book?: boolean; prev?: { fen: string; uci: string }; signal?: AbortSignal; after?: string; ms?: number } = {}): Promise<MoveReview | null> {
  const eco = o.book === undefined && o.after ? await loadData<Eco>('eco') : null
  try { const r = await new Reviewer(probeWith(o.ms ?? 220, o.signal)).move({ fen, uci, ply: o.ply ?? 0, prev: o.prev, book: o.book ?? !!(o.after && eco?.positions[epd(o.after)]) }); return o.signal?.aborted ? null : r } catch (e) { if (o.signal?.aborted) return null; throw e }
}
