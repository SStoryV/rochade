import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { Chess } from 'chess.js'
import { bookOf, courseTree, replyFor, stem } from '../src/chess/praxis.ts'
import { epd } from '../src/chess/course.ts'
import { courses } from '../src/data.ts'
import { parsePgn, toPgn } from '../src/chess/pgn.ts'
import { START_FEN } from '../src/chess/tree.ts'

const ex = JSON.parse(readFileSync(new URL('../public/data/explorer.json', import.meta.url), 'utf8'))
describe('Praxistest', () => {
  test('Gegnerzüge folgen der Häufigkeit und sind legal', () => {
    const none = new Map(), seen: Record<string, number> = {}; for (let i = 0; i < 1000; i++) { const r = replyFor(ex.positions[epd(START_FEN)], none, START_FEN, () => i / 1000)!; seen[r.san] = (seen[r.san] ?? 0) + 1; new Chess().move(r.san) }
    expect(seen.e4).toBeGreaterThan(550); expect(seen.d4).toBeGreaterThan(150); expect(seen.h4 ?? 0).toBe(0)
  })
  test('wenige Partien reichen nicht, dann antwortet der Kurs, sonst niemand', () => {
    const c = courses().find((x) => x.id === 'slawisch')!, b = bookOf(c), f = c.lines[0].fens[6]
    expect(replyFor([['Nc3', 1, 0, 1]], b, f, () => 0)).toEqual({ san: 'Nc3', from: 'kurs' }); expect(replyFor(undefined, new Map(), f)).toBeNull()
  })
  test.each(courses().map((c) => [c.id, c] as const))('%s: Anfang, Kurszüge und Zugbaum passen zusammen', (_, c) => {
    const s = stem(c), t = courseTree(c), end = c.lines.map((l) => epd(l.fens.at(-1)!)), leaves: string[] = [], walk = (n: typeof t.root) => { if (!n.children.length) leaves.push(epd(n.fen)); n.children.forEach(walk) }; walk(t.root)
    for (const l of c.lines) expect(l.ucis.slice(0, s.length)).toEqual(s)
    for (const e of end) { let hit = false; const f = (n: typeof t.root) => { hit ||= epd(n.fen) === e; n.children.forEach(f) }; f(t.root); expect(hit).toBe(true) }
    expect(bookOf(c).get(epd(c.lines[0].fens[0]))!.length).toBeGreaterThan(0); expect(leaves.length).toBeGreaterThanOrEqual(1)
    const again = parsePgn(toPgn(t))[0].tree; expect(toPgn(again)).toBe(toPgn(t))
  })
})
