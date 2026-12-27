import { epd, type Course, type CourseLine } from './course.ts'

export interface Deviation { ply: number; expected: { san: string; uci: string }[]; course: Course; line: CourseLine; /** Hast du selbst oder hat der Gegner die Kurszüge verlassen? */ own: boolean }
/** Erste Stelle einer Partie, an der ein Zug nicht mehr zu den Kurslinien passt. Zugumstellungen werden erkannt. */
export function deviation(courses: Course[], side: 'w' | 'b', fens: string[], ucis: string[]): Deviation | null {
  const mine = courses.filter((c) => c.side === side); if (!mine.length) return null
  const at = new Map<string, { course: Course; line: CourseLine; i: number }[]>()
  for (const course of mine) for (const line of course.lines) line.fens.forEach((f, i) => { const k = epd(f); let l = at.get(k); if (!l) at.set(k, (l = [])); l.push({ course, line, i }) })
  for (let p = 0; p < ucis.length; p++) {
    const here = at.get(epd(fens[p])); if (!here) return null
    const next = here.filter((x) => x.line.ucis[x.i]); if (!next.length) return null
    if (next.some((x) => x.line.ucis[x.i] === ucis[p])) continue
    if (at.has(epd(fens[p + 1]))) continue
    const own = (fens[p].split(' ')[1] as 'w' | 'b') === side
    return p < 3 ? null : { ply: p, own, course: next[0].course, line: next[0].line, expected: [...new Map(next.map((x) => [x.line.ucis[x.i], { san: x.line.sans[x.i], uci: x.line.ucis[x.i] }])).values()] }
  }
  return null
}
