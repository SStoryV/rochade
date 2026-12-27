import { Chess } from 'chess.js'

/** Richtig ist der Lösungszug. Ein anderes sofortiges Matt zählt ebenfalls. */
export function checkPuzzleMove(fen: string, uci: string, expected: string) {
  if (uci === expected) return true
  const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return c.isCheckmate()
}
export interface PuzzleRow { id: string; fen: string; moves: string[]; rating: number; themes: string[] }
/** Datenbankformat: Der erste Zug gehört dem Gegner und führt erst zur Aufgabenstellung. */
export const toItem = (p: PuzzleRow) => ({ id: p.id, fen: p.fen, setup: p.moves[0], solution: p.moves.slice(1), rating: p.rating, themes: p.themes })
export interface PuzzleTable { themes: string[]; puzzles: [string, string, string, number, number[]][] }
export const itemAt = (d: PuzzleTable, i: number) => { const [id, fen, m, rating, t] = d.puzzles[i]; return toItem({ id, fen, moves: m.split(' '), rating, themes: t.map((x) => d.themes[x]) }) }
/** Für alle Tage steht dieselbe Reihenfolge fest: Das Datum bestimmt die Aufgabe. */
export function dailyIndex(d: PuzzleTable, day: string) {
  const all = d.puzzles.flatMap((x, i) => (x[3] >= 1100 && x[3] < 1700 ? [i] : [])); let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  return all[h % all.length]
}
