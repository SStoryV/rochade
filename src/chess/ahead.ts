import type { PuzzleTable } from './puzzle.ts'
/** Wie viele Halbzüge im Kopf gespielt werden: zwei, vier, dann sechs. */
export const aheadPlies = (n: number) => (n < 4 ? 2 : n < 8 ? 4 : 6)
export const aheadRating = (n: number) => Math.min(1900, 650 + n * 90)
/** Aufgabe mit passender Länge nahe der Zielwertung. Der gesuchte Zug ist nie eine Umwandlung. */
export function pickAhead(d: Pick<PuzzleTable, 'puzzles'>, n: number, used: Set<number>, rnd = Math.random): number {
  const len = aheadPlies(n) + 2, want = aheadRating(n), all = d.puzzles.flatMap((p, i) => { const m = p[2].split(' '); return m.length === len && m.at(-1)!.length === 4 && !used.has(i) ? [[i, Math.abs(p[3] - want)] as const] : [] })
  for (const w of [60, 150, 400, 5000]) { const c = all.filter((x) => x[1] <= w); if (c.length >= 5 || (w === 5000 && c.length)) return c[Math.floor(rnd() * c.length)][0] }
  return -1
}
