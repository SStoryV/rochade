import { epd, type Course } from './course.ts'
import { GameTree } from './tree.ts'

/** Züge aus echten Partien je Stellung: SAN, Weißsiege, Remis, Schwarzsiege. */
export type Row = [string, number, number, number]
export type Book = Map<string, { san: string; uci: string; line: string }[]>
export const OWN_MOVES = 8
/** Weniger Partien sagen nichts darüber aus, was Gegner wirklich spielen. */
const ENOUGH = 20

/** Alle Kurszüge je Stellung, unabhängig von der Zugfolge dorthin. */
export function bookOf(c: Course): Book {
  const out: Book = new Map()
  for (const l of c.lines) l.sans.forEach((san, i) => { const k = epd(l.fens[i]), have = out.get(k) ?? []; if (!have.some((x) => x.san === san)) have.push({ san, uci: l.ucis[i], line: l.name }); out.set(k, have) })
  return out
}
/** Gemeinsamer Anfang aller Varianten. Von dort an entscheidet der Gegner. */
export function stem(c: Course): string[] {
  const [a, ...rest] = c.lines; let n = 0
  while (n < a.ucis.length && rest.every((l) => l.ucis[n] === a.ucis[n])) n++
  return a.ucis.slice(0, Math.min(n, a.ucis.length - 2))
}
export interface Reply { san: string; from: 'partien' | 'kurs'; share?: number; games?: number }
/** Wählt den Gegnerzug so häufig, wie er in echten Partien vorkommt. Seltenes unter 3 Prozent bleibt außen vor. */
export function replyFor(rows: Row[] | undefined, book: Book, fen: string, rnd = Math.random): Reply | null {
  const n = (r: Row) => r[1] + r[2] + r[3], total = rows?.reduce((a, r) => a + n(r), 0) ?? 0
  if (rows && total >= ENOUGH) {
    const l = rows.filter((r) => n(r) / total >= 0.03), sum = l.reduce((a, r) => a + n(r), 0); let x = rnd() * sum
    for (const r of l) if ((x -= n(r)) < 0) return { san: r[0], from: 'partien', share: n(r) / total, games: total }
  }
  const own = book.get(epd(fen)); return own ? { san: own[Math.floor(rnd() * own.length)].san, from: 'kurs' } : null
}
/** Der ganze Kurs als Zugbaum mit Erläuterungen, typischen Fehlern und Nebenvarianten. */
export function courseTree(c: Course): GameTree {
  const t = new GameTree()
  for (const l of c.lines) {
    let n = t.root
    l.sans.forEach((san) => { n = t.add(n, san)!; n.comment ??= c.comments[epd(n.fen)] })
  }
  for (const l of c.lines) for (const w of l.wrong) { let n = t.root; for (const s of l.sans.slice(0, w.ply)) n = t.add(n, s)!; const x = epd(n.fen) === epd(w.fen) ? t.add(n, w.san) : null; if (x) { x.nag ??= 2; x.comment ??= w.text } }
  return t
}
