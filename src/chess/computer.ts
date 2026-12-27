import { Chess } from 'chess.js'
import type { Analysis, SearchOptions } from './engine.ts'
import { softPick, type Level } from './uci.ts'

const legal = (c: Chess, u: string | null | undefined) => !!u && c.moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion ?? '') === u)

/**
 * Zug des Computers. Ohne Zugmöglichkeit oder nach einem Abbruch kommt null, sonst immer ein legaler Zug.
 * Eine leere oder unmögliche Antwort wird mit einer schlichten Suche wiederholt. Bleibt auch die leer, gibt es einen Fehler und keinen stillen Stillstand.
 */
export async function computerMove(search: (o: SearchOptions) => Promise<Analysis>, fen: string, moves: string[], lv: Level, signal?: AbortSignal): Promise<string | null> {
  const c = new Chess(fen); for (const u of moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  const n = c.moves().length; if (!n) return null
  const soft = lv.kind === 'soft', a = await search(soft ? { moves, depth: lv.depth, multipv: Math.min(24, n), signal } : { moves, movetime: lv.movetime, elo: lv.kind === 'elo' ? lv.elo : undefined, signal })
  if (signal?.aborted) return null
  const u = soft && a.lines.length ? softPick(a.lines, c.turn(), lv.temp!) : a.best; if (legal(c, u)) return u
  const b = await search({ moves, depth: 8, signal }); if (signal?.aborted) return null
  if (legal(c, b.best)) return b.best
  throw new Error('Stockfish hat keinen Zug geliefert.')
}
