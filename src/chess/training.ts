import { epd, type Course, type CourseLine } from './course.ts'

export const heroToMove = (side: 'w' | 'b', ply: number) => (ply % 2 === 0) === (side === 'w')
/** Der letzte Halbzug vor `ply`, an dem man selbst dran war. Gibt es keinen, der Anfang. */
export const heroBefore = (side: 'w' | 'b', ply: number) => { let p = ply - 1; while (p > 0 && !heroToMove(side, p)) p--; return Math.max(0, p) }
export const heroMoves = (line: CourseLine, side: 'w' | 'b') => line.sans.filter((_, i) => heroToMove(side, i)).length

export type Answer =
  | { kind: 'right' }
  | { kind: 'switch'; line: CourseLine }
  | { kind: 'known'; text: string }
  | { kind: 'other-line'; line: CourseLine }
  | { kind: 'unknown' }

/** Beurteilt einen Zug gegen die Linie. Bei gemischtem Training darf der Zug zu einer anderen Kurslinie wechseln. */
export function judge(course: Course, line: CourseLine, ply: number, uci: string, san: string, mixed: boolean): Answer {
  if (line.ucis[ply] === uci) return { kind: 'right' }
  const here = epd(line.fens[ply])
  const other = course.lines.find((l) => l !== line && l.ucis[ply] === uci && l.ucis.slice(0, ply).join() === line.ucis.slice(0, ply).join())
  if (other && mixed) return { kind: 'switch', line: other }
  for (const l of [line, ...course.lines]) for (const w of l.wrong) if (w.san === san && epd(w.fen) === here) return { kind: 'known', text: w.text }
  return other ? { kind: 'other-line', line: other } : { kind: 'unknown' }
}

/** Fortsetzungen aus dem Kurs in dieser Stellung, auch über Zugumstellung. */
export function branches(course: Course, fen: string) {
  const here = epd(fen), out = new Map<string, { san: string; uci: string; lines: { line: CourseLine; ply: number }[] }>()
  for (const line of course.lines) line.fens.forEach((f, i) => {
    if (i >= line.sans.length || epd(f) !== here) return
    const e = out.get(line.ucis[i]) ?? { san: line.sans[i], uci: line.ucis[i], lines: [] }
    e.lines.push({ line, ply: i }); out.set(line.ucis[i], e)
  })
  return [...out.values()]
}

/** Gewichtete Auswahl: fällige und oft vergessene Linien kommen häufiger dran. */
export function pickLine(course: Course, weight: (l: CourseLine) => number, avoid?: string, rnd = Math.random): CourseLine {
  const pool = course.lines.length > 1 ? course.lines.filter((l) => l.id !== avoid) : course.lines
  let r = rnd() * pool.reduce((a, l) => a + weight(l), 0)
  for (const l of pool) if ((r -= weight(l)) <= 0) return l
  return pool[pool.length - 1]
}
