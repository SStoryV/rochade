import { describe, expect, test } from 'vitest'
import { Chess } from 'chess.js'
import { deal, deckOf, deckStats } from '../src/chess/cards.ts'
import { epd } from '../src/chess/course.ts'
import { branches, heroBefore, heroToMove } from '../src/chess/training.ts'
import { fenOf, guards, knightMoves, knightTask, shortest, SPEEDS, stage, STAGES, starsFor, type Speed } from '../src/chess/springer.ts'
import { memoryBoard, boardFen, readMove, spoken } from '../src/chess/blind.ts'
import { helped } from '../src/state/srs.ts'
import { courses } from '../src/data.ts'

const seeded = (a: number) => () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32 }
describe('Eröffnungskarten', () => {
  const deck = deckOf(courses())
  test('jede Karte ist eigene Stellung mit legalen Kurszügen', () => {
    expect(new Set(deck.map((c) => c.key)).size).toBe(deck.length); expect(deck.length).toBeGreaterThan(500)
    for (const c of deck) { const x = new Chess(c.fen); expect(x.turn()).toBe(c.side); const legal = x.moves(); for (const a of c.answers) expect(legal).toContain(a.san) }
  })
  test('alle Kurszüge der Farbe gelten, auch aus einem anderen Kurs', () => {
    for (const c of courses()) for (const l of c.lines) l.fens.forEach((f, i) => { if (i < 4 || i >= l.sans.length || !heroToMove(c.side, i)) return; expect(deck.find((x) => x.key === c.side + epd(f))!.answers.map((a) => a.uci)).toContain(l.ucis[i]) })
  })
  test('gibt erst Fälliges, dann Neues, zuletzt Sicheres', () => {
    const now = 1e12, few = deck.slice(0, 12), srs = Object.fromEntries(few.slice(0, 8).map((c, i) => [c.key, { box: i < 3 ? 1 : 4, due: i < 3 ? now - 1 : now + 1e9 + i, reps: 1, lapses: i, last: 0 }]))
    const keys = (n: number) => new Set(deal(few, srs, n, now, seeded(4)).map((c) => few.indexOf(c)))
    expect(keys(3)).toEqual(new Set([0, 1, 2])); expect(keys(7)).toEqual(new Set([0, 1, 2, 8, 9, 10, 11])); expect(keys(8)).toContain(3); expect(keys(99).size).toBe(12)
    expect(deckStats(few, srs, now)).toEqual({ all: 12, fresh: 4, due: 3, safe: 5, open: 3 })
  })
  test('Tiefe begrenzt die Züge, der Weg führt zur Stellung', () => {
    const d = deckOf(courses(), 'kurz'); expect(d.length).toBeGreaterThan(50); expect(d.length).toBeLessThan(deck.length); expect(Math.max(...d.map((c) => c.move))).toBe(5)
    for (const c of deck) { const x = new Chess(); for (const m of c.way) x.move(m); expect(epd(x.fen())).toBe(epd(c.fen)) }
  })
  test('ein Tipp hebt die Stufe nicht an', () => { const c = { box: 2, due: 5, reps: 3, lapses: 1, last: 0 }; expect(helped(c, 1000)).toEqual({ box: 2, due: 1000 + 864e5, reps: 4, lapses: 1, last: 1000 }); expect(helped(undefined, 0).box).toBe(0) })
})
describe('Ansehen im Kurs', () => {
  test('zurück führt immer auf einen eigenen Zug oder zum Anfang', () => {
    for (const side of ['w', 'b'] as const) for (let p = 0; p < 20; p++) { const q = heroBefore(side, p); expect(q).toBeLessThanOrEqual(Math.max(0, p - 1)); expect(q === 0 || heroToMove(side, q)).toBe(true); expect(p - q).toBeLessThanOrEqual(2) }
  })
  test('Antworten des Gegners enthalten immer den Zug der Variante', () => { for (const c of courses()) for (const l of c.lines) for (let i = 1; i < l.sans.length; i++) if (!heroToMove(c.side, i)) expect(branches(c, l.fens[i]).map((w) => w.uci)).toContain(l.ucis[i]) })
})
describe('Springerlauf', () => {
  const SP = Object.keys(SPEEDS) as Speed[]
  test('gedeckte Felder stimmen mit chess.js überein', () => {
    const r = seeded(11)
    for (let i = 0; i < 300; i++) {
      const t = knightTask(i % 14, SP[i % 3], r), by = guards(t.foes), x = new Chess(); x.clear(); for (const f of t.foes) x.put({ type: f.piece.toLowerCase() as 'q', color: 'b' }, f.sq as 'a1')
      for (const f of 'abcdefgh') for (let n = 1; n <= 8; n++) expect(by.has(f + n), `${JSON.stringify(t.foes)} ${f + n}`).toBe(x.isAttacked((f + n) as 'a1', 'b'))
    }
  })
  test('jede Aufgabe ist sicher lösbar, der Weg ist der kürzeste', () => {
    const r = seeded(3)
    for (let i = 0; i < 400; i++) {
      const t = knightTask(i % 20, SP[i % 3], r), p = shortest(t.from, t.to, t.foes)!, by = guards(t.foes); expect(p.length - 1).toBe(t.min); expect(t.min).toBeGreaterThanOrEqual(i % 3 ? 3 : 2); expect(t.min).toBeLessThanOrEqual(i % 3 ? 6 : 4)
      p.forEach((s, k) => { expect(by.has(s)).toBe(false); expect(t.foes.some((f) => f.sq === s)).toBe(false); if (k) expect(knightMoves(p[k - 1])).toContain(s) })
    }
  })
  test('der nächste Lauf beginnt, wo der letzte endete', () => { const r = seeded(9); let same = 0; for (let i = 0; i < 100; i++) if (knightTask(i % 12, 'mittel', r, 'd4').from === 'd4') same++; expect(same).toBeGreaterThan(85) })
  test('Stellung für das Brett', () => expect(fenOf('a1', [{ sq: 'h8', piece: 'Q' }, { sq: 'd4', piece: 'P' }])).toBe('7q/8/8/8/3p4/8/8/N7 w - - 0 1'))
  test('dreißig feste, lösbare Stufen, die schwerer werden', () => {
    const all = [...Array(STAGES)].map((_, i) => stage(i + 1)); expect(all).toEqual([...Array(STAGES)].map((_, i) => stage(i + 1))); expect(new Set(all.map((t) => JSON.stringify(t))).size).toBe(STAGES)
    for (const t of all) expect(shortest(t.from, t.to, t.foes)!.length - 1).toBe(t.min)
    const avg = (k: number) => all.slice(k * 10, k * 10 + 10).reduce((a, t) => a + t.min, 0) / 10; expect(avg(1)).toBeGreaterThan(avg(0)); expect(avg(2)).toBeGreaterThan(avg(1))
  })
  test('Sterne', () => { expect([starsFor(4, 4, 0, false), starsFor(5, 4, 0, false), starsFor(4, 4, 1, false), starsFor(4, 4, 0, true), starsFor(9, 4, 3, true)]).toEqual([3, 2, 2, 2, 1]) })
})
describe('Blindschach', () => {
  const at = (sans: string[]) => { const c = new Chess(); for (const s of sans) c.move(s); return c.fen() }, san = (fen: string, t: string) => readMove(fen, t)?.san ?? null, start = new Chess().fen()
  test('liest deutsche, englische und lange Schreibweise', () => {
    for (const t of ['Sf3', 'Nf3', 'sf3', 'g1f3', 'g1-f3', ' Sf3 ']) expect(san(start, t), t).toBe('Nf3')
    expect(san(start, 'e4')).toBe('e4'); expect(san(start, 'e2e4')).toBe('e4'); expect(san(start, 'Sf6')).toBeNull(); expect(san(start, 'quatsch')).toBeNull(); expect(san(start, '')).toBeNull()
    const ital = at(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']); for (const t of ['0-0', 'O-O', 'o-o', 'e1g1']) expect(san(ital, t), t).toBe('O-O'); expect(san(ital, 'O-O-O')).toBeNull(); expect(san(ital, 'Lxf7+')).toBe('Bxf7+'); expect(san(ital, 'lb5')).toBe('Bb5'); expect(san(ital, 'd4')).toBe('d4')
  })
  test('Bauer auf der b-Linie, Mehrdeutiges und Umwandlung', () => {
    const f = at(['b4', 'a5']); expect(san(f, 'bxa5')).toBe('bxa5'); expect(san(f, 'b5')).toBe('b5')
    const two = '4k3/8/8/8/8/8/4K3/R6R w - - 0 1'; expect(san(two, 'Td1')).toBeNull(); expect(san(two, 'Tad1')).toBe('Rad1'); expect(san(two, 'Rhd1')).toBe('Rhd1')
    const up = '8/P3k3/8/8/8/8/4K3/8 w - - 0 1'; expect(san(up, 'a8')).toBe('a8=Q'); expect(san(up, 'a8=S')).toBe('a8=N'); expect(san(up, 'a8T')).toBe('a8=R')
  })
  test('jeder legale Zug wird aus beiden Schreibweisen wiedererkannt', () => {
    const r = seeded(21), DE: Record<string, string> = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' }
    for (let g = 0; g < 8; g++) { const c = new Chess(); for (let i = 0; i < 90 && !c.isGameOver(); i++) { const ms = c.moves({ verbose: true }); if (i % 22 === g * 2) for (const m of ms) { expect(san(c.fen(), m.san), c.fen() + ' ' + m.san).toBe(m.san); const de = m.san.replace(/[KQRBN]/g, (x) => DE[x]); expect(san(c.fen(), de), c.fen() + ' ' + de).toBe(m.san); expect(spoken(c.fen(), m.san)).toMatch(/Rochade|[a-h] [1-8]/) } c.move(ms[Math.floor(r() * ms.length)]) } }
  })
  test('Ansage', () => { const f = at(['e4', 'd5']); expect(spoken(f, 'exd5')).toBe('Bauer e schlägt d 5'); expect(spoken(at(['f3', 'e5', 'g4']), 'Qh4#')).toBe('Dame h 4, matt') })
  test('Merkstellungen sind regelgerecht und ohne doppelte Figur', () => {
    const r = seeded(8); for (let i = 0; i < 300; i++) { const n = 3 + i % 10, b = memoryBoard(n, r); expect(b).toHaveLength(n); expect(new Set(b.map((x) => x.sq)).size).toBe(n); expect(new Set(b.map((x) => x.code)).size).toBe(n); expect(() => new Chess(boardFen(b))).not.toThrow() }
  })
})
