import { Chess, type Square } from 'chess.js'
import { VALUE } from './describe.ts'

export const parts = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const uciOf = (m: { from: string; to: string; promotion?: string }) => m.from + m.to + (m.promotion ?? '')

/** Statischer Abtausch: Materialgewinn der Seite am Zug auf einem Feld, wenn beide nur dort schlagen, solange es sich lohnt. */
export function see(c: Chess, sq: string): { gain: number; uci: string | null } {
  const m = c.moves({ verbose: true }).filter((x) => x.to === sq && x.captured).sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0]
  if (!m) return { gain: 0, uci: null }
  c.move(m); const gain = VALUE[m.captured!] - see(c, sq).gain; c.undo()
  return gain > 0 ? { gain, uci: uciOf(m) } : { gain: 0, uci: null }
}
/** Lohnende Schlagzüge der Seite am Zug, nach statischem Gewinn sortiert. */
export function grabs(c: Chess) {
  return [...new Set(c.moves({ verbose: true }).filter((m) => m.captured).map((m) => m.to))].map((sq) => ({ sq: sq as string, type: c.get(sq)?.type ?? 'p', ...see(c, sq) })).filter((g) => g.gain > 0).sort((a, b) => b.gain - a.gain)
}

/**
 * Bietet der Zug Material an? net zählt den Verlust nach Abzug dessen, was der Zug selbst gewinnt.
 * Eine Figur, die ohnehin verloren war, ist kein Opfer.
 */
export function offer(fen: string, uci: string): { sq: string; net: number; accept: string } | null {
  const c = new Chess(fen), us = c.turn(), m = c.move(parts(uci)), got = (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0)
  for (const g of grabs(c)) {
    const net = g.gain - got
    if (g.type === 'p' || net < 2) continue
    if (!lostAnyway(fen, us, g.sq === m.to ? m.from : g.sq, uci)) return { sq: g.sq, net, accept: g.uci! }
  }
  return null
}
function lostAnyway(fen: string, us: 'w' | 'b', from: string, played: string) {
  const f = fen.split(' ')
  if (new Chess(fen).inCheck()) return false
  f[1] = us === 'w' ? 'b' : 'w'; f[3] = '-'
  try { if (see(new Chess(f.join(' ')), from).gain < 2) return false } catch { return false }
  const c = new Chess(fen)
  return !c.moves({ square: from as Square, verbose: true }).some((m) => { if (uciOf(m) === played) return false; c.move(m); const safe = see(c, m.to).gain - (m.captured ? VALUE[m.captured] : 0) < 1; c.undo(); return safe })
}
