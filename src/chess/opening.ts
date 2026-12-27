import { Chess, type Color } from 'chess.js'
import type { Course } from './course.ts'
import { epd } from './course.ts'
import { castled, mayCastle, undeveloped } from './strategy.ts'
import type { MoveReview } from './review.ts'

interface Book { openings: [string, string, string][]; positions: Record<string, [number, number]> }
export interface OpeningReview {
  eco: string; name: string; variation: string | null; idx: number
  /** Halbzüge Theorie insgesamt und eigene Züge darunter. */
  theory: number; own: number
  /** Erster Zug außerhalb der Theorie. null, wenn die Partie in der Theorie endete. */
  left: MoveReview | null
  /** Bekannte Fortsetzungen an dieser Stelle, die am besten belegten zuerst. */
  known: { san: string; name: string | null }[]
  /** Eröffnungsziele, die nach zehn Zügen offen waren. */
  open: string[]
  course: { id: string; title: string; ideas: string[] } | null
}
export function openingReview(book: Book, fens: string[], ucis: string[], moves: MoveReview[], me: Color | undefined, courses: Course[]): OpeningReview | null {
  let t = 0; while (t < ucis.length && book.positions[epd(fens[t + 1])]) t++
  let idx = -1; for (let i = t; i > 0 && idx < 0; i--) idx = book.positions[epd(fens[i])]?.[1] ?? -1
  if (!t || idx < 0) return null
  const [eco, full] = book.openings[idx], [name, ...rest] = full.split(': '), c = new Chess(fens[t])
  const known = c.moves({ verbose: true }).flatMap((m) => { const p = book.positions[epd(m.after)]; return p ? [{ san: m.san, n: p[0], name: p[1] >= 0 ? book.openings[p[1]][1] : null }] : [] }).sort((a, b) => b.n - a.n).slice(0, 4).map(({ san, name }) => ({ san, name }))
  const open: string[] = []
  if (me && ucis.length >= 16) {
    const f = fens[Math.min(20, ucis.length)], u = undeveloped(f, me), early = moves.slice(0, 14).find((m) => m.mover === me && m.san[0] === 'Q' && !m.san.includes('x') && undeveloped(m.fen, me).length >= 3)
    if (u.length) open.push(`Nach ${Math.min(10, Math.floor(ucis.length / 2))} Zügen ${u.length === 1 ? 'stand noch eine Leichtfigur' : `standen noch ${u.length} Leichtfiguren`} auf dem Startfeld: ${u.join(', ')}.`)
    if (!castled(f, me)) open.push(mayCastle(f, me) ? 'Du hattest noch nicht rochiert. Der König stand weiter in der Mitte.' : 'Du konntest nicht mehr rochieren. Der König blieb ohne sicheren Platz.')
    if (early) open.push(`Die Dame kam mit ${early.san} früh heraus. Leichtfiguren zuerst zu entwickeln spart Zeit.`)
  }
  const side = me ?? 'w'
  let hit: Course | null = null, depth = 3
  for (const k of courses) if (k.side === side) for (const l of k.lines) { let n = 0; while (n < l.ucis.length && n < ucis.length && epd(l.fens[n + 1]) === epd(fens[n + 1])) n++; if (n > depth) { depth = n; hit = k } }
  return { eco, name, variation: rest.join(': ') || null, idx, theory: t, own: me ? ucis.slice(0, t).filter((_, i) => (i % 2 === 0) === (me === 'w')).length : t, left: moves[t] ?? null, known, open, course: hit && { id: hit.id, title: hit.title, ideas: side === 'w' ? hit.ideasWhite : hit.ideasBlack } }
}
