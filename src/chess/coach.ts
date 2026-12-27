import { explainMove } from './explain.ts'
import { rateMove } from './rate.ts'
import type { MoveReview } from './review.ts'
import { VERDICT } from './classify.ts'

export interface Advice { review: MoveReview; text: string }
/** Bewertet den gerade gespielten Zug und erklärt ihn. */
export async function advise(fen: string, uci: string, after: string, ply: number, prev: { fen: string; uci: string } | undefined, signal: AbortSignal): Promise<Advice | null> {
  const review = await rateMove(fen, uci, { after, ply, prev, signal }); if (!review) return null
  return { review, text: `${VERDICT[review.verdict].label}! `.replace(/(Ungenauigkeit|Fehler|Patzer|verpasst|Gut|Erzwungen|Theoriezug)! /, '$1. ') + explainMove(fen, review) }
}
