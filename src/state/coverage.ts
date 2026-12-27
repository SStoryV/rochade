import { Chess } from 'chess.js'
import { epd, type Course } from '../chess/course.ts'
import type { Explorer } from '../data.ts'

/** Ein Zug des Gegners und die Kurse, die darauf eine Antwort haben. */
export interface Reply { san: string; /** Anteil an den gezählten Partien, 0 bis 1. */ share: number; mine: Course[]; offer: Course[] }
/** first ist der eigene erste Zug mit Weiß. Mit Schwarz ist er leer, weil der Gegner beginnt. */
export interface Cover { side: 'w' | 'b'; first: string; known: number; replies: Reply[] }

const EASY = ['Einsteiger', 'Mittel']
const ease = (c: Course) => { const i = EASY.indexOf(c.level); return i < 0 ? 9 : i }
/** Seltene Züge lohnen keinen eigenen Kurs und würden nur nach Lücken aussehen. */
const MIN = 0.035

function table(ex: Explorer, moves: string[]): [string, number][] {
  const c = new Chess(); for (const m of moves) c.move(m)
  const p = ex.positions[epd(c.fen())] ?? [], total = p.reduce((a, x) => a + x[1] + x[2] + x[3], 0)
  return total ? p.map(([san, w, d, b]) => [san, (w + d + b) / total]) : []
}

/** Worauf ist das Repertoire vorbereitet? Gemessen an echten Partien: erster Zug von Weiß, und bei eigenen weißen Zügen die Antwort von Schwarz. */
export function coverage(mine: Course[], all: Course[], ex: Explorer): Cover[] {
  const out: Cover[] = [], starts = (c: Course, moves: string[]) => c.lines.some((l) => moves.every((m, i) => l.sans[i] === m))
  const firsts = [...new Set(mine.filter((c) => c.side === 'w').flatMap((c) => c.lines.map((l) => l.sans[0])))]
  for (const [side, first] of [...firsts.map((x) => ['w', x] as const), ['b', ''] as const]) {
    const before = first ? [first] : [], list = table(ex, before)
    const replies = list.filter(([, share]) => share >= MIN).map(([san, share]) => {
      const way = [...before, san], fits = (c: Course) => c.side === side && starts(c, way)
      return { san, share, mine: mine.filter(fits), offer: all.filter((c) => !mine.includes(c) && fits(c)).sort((a, b) => ease(a) - ease(b)) }
    })
    if (replies.length) out.push({ side, first, replies, known: replies.reduce((a, x) => a + (x.mine.length ? x.share : 0), 0) })
  }
  return out
}
/** Die größte Lücke, für die es einen Kurs gibt. */
export const biggestGap = (list: Cover[]) => list.flatMap((c) => c.replies.map((r) => ({ cover: c, reply: r }))).filter((x) => !x.reply.mine.length && x.reply.offer.length).sort((a, b) => b.reply.share - a.reply.share)[0] ?? null
