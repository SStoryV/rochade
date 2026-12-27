import { Chess } from 'chess.js'
import type { Score } from './classify.ts'

export interface EngineLine extends Score { depth: number; pv: string[] }

/** Liest eine info-Zeile. Bewertungen werden auf die Sicht von Weiß umgerechnet. */
export function parseInfo(line: string, turn: 'w' | 'b'): { idx: number; nps?: number; line: EngineLine } | null {
  if (!line.startsWith('info') || / (upper|lower)bound/.test(line)) return null
  const m = line.match(/ depth (\d+)\b.* score (cp|mate) (-?\d+)/), pv = line.match(/ pv (.+)$/)
  if (!m || !pv) return null
  const v = +m[3] * (turn === 'w' ? 1 : -1) || 0
  return { idx: +(line.match(/ multipv (\d+)/)?.[1] ?? 1) - 1, nps: +(line.match(/ nps (\d+)/)?.[1] ?? 0) || undefined, line: { depth: +m[1], pv: pv[1].trim().split(' '), ...(m[2] === 'cp' ? { cp: v } : { mate: v }) } }
}

export function pvToSan(fen: string, pv: string[], max = 10) {
  const c = new Chess(fen), out: string[] = []
  for (const u of pv.slice(0, max)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san) } catch { break } }
  return out
}

export interface Level { id: string; name: string; text: string; elo: number; kind: 'soft' | 'elo' | 'full'; depth?: number; temp?: number; movetime?: number }
/** soft: Auswahl unter mehreren Kandidaten mit Streuung. elo: Stockfishs eigene Stärkebegrenzung (ab 1320). */
export const LEVELS: Level[] = [
  { id: 'l1', name: 'Neuling', text: 'Lässt oft Figuren stehen', elo: 400, kind: 'soft', depth: 3, temp: 320 },
  { id: 'l2', name: 'Anfänger', text: 'Übersieht einfache Drohungen', elo: 700, kind: 'soft', depth: 5, temp: 170 },
  { id: 'l3', name: 'Hobbyspieler', text: 'Spielt solide mit Aussetzern', elo: 1000, kind: 'soft', depth: 7, temp: 85 },
  { id: 'l4', name: 'Vereinsspieler', text: 'Stockfish auf 1400 Elo begrenzt', elo: 1400, kind: 'elo', movetime: 500 },
  { id: 'l5', name: 'Turnierspieler', text: 'Stockfish auf 1750 Elo begrenzt', elo: 1750, kind: 'elo', movetime: 600 },
  { id: 'l6', name: 'Experte', text: 'Stockfish auf 2100 Elo begrenzt', elo: 2100, kind: 'elo', movetime: 700 },
  { id: 'l7', name: 'Meister', text: 'Stockfish auf 2500 Elo begrenzt', elo: 2500, kind: 'elo', movetime: 900 },
  { id: 'l8', name: 'Maximum', text: 'Stockfish ohne Begrenzung', elo: 3200, kind: 'full', movetime: 1500 },
]

/** Wählt einen Zug zufällig, gewichtet nach Bewertungsverlust in Centipawns. */
export function softPick(lines: EngineLine[], turn: 'w' | 'b', temp: number, rnd = Math.random) {
  const val = (l: EngineLine) => (l.mate !== undefined ? Math.sign(l.mate || -1) * 3000 : l.cp ?? 0) * (turn === 'w' ? 1 : -1)
  const best = Math.max(...lines.map(val)), w = lines.map((l) => Math.exp((Math.max(val(l), -3000) - best) / temp))
  let r = rnd() * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lines.length; i++) if ((r -= w[i]) <= 0) return lines[i].pv[0]
  return lines[0].pv[0]
}
