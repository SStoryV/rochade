import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { canMate, endOf, GameTree, replay } from '../src/chess/tree.ts'
import { parsePgn, toPgn } from '../src/chess/pgn.ts'

const perft = (c: Chess, d: number): number => { if (!d) return 1; const m = c.moves({ verbose: true }); if (d === 1) return m.length; let n = 0; for (const x of m) { c.move(x); n += perft(c, d - 1); c.undo() } return n }
const legal = (fen: string, from: string, to: string, promotion?: string) => { try { new Chess(fen).move({ from, to, promotion }); return true } catch { return false } }

describe('Zuggenerator gegen bekannte Perft-Werte', () => {
  it.each([
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 3, 8902],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ])('%s Tiefe %i', (fen, d, n) => expect(perft(new Chess(fen), d)).toBe(n), 60000)
})

describe('Sonderregeln', () => {
  it('Rochade: erlaubt, durch Schach verboten, nach Königszug verboten', () => {
    expect(legal('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'g1')).toBe(true)
    expect(legal('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1', 'c1')).toBe(true)
    expect(legal('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1')).toBe(false)
    expect(legal('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'c1')).toBe(true)
    expect(legal('4r1k1/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1')).toBe(false)
    const c = replay(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1e2', 'g8f6', 'e2e1', 'd7d6'])
    expect(c.moves()).not.toContain('O-O')
  })
  it('En passant nur unmittelbar danach', () => {
    const c = replay(['e2e4', 'a7a6', 'e4e5', 'd7d5']); expect(c.moves()).toContain('exd6')
    c.move('a3'); c.move('a5'); expect(c.moves()).not.toContain('exd6')
    c.undo(); c.undo(); c.move('exd6'); expect(c.get('d5')).toBeUndefined()
  })
  it('Umwandlung in alle vier Figuren', () => { for (const p of ['q', 'r', 'b', 'n']) { const c = new Chess('8/P6k/8/8/8/8/8/K7 w - - 0 1'); c.move({ from: 'a7', to: 'a8', promotion: p }); expect(c.get('a8')?.type).toBe(p) } })
  it('Gefesselte Figuren und Züge ins Schach sind illegal', () => {
    expect(legal('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1', 'e2', 'c3')).toBe(false)
    expect(legal('4k3/8/8/8/8/8/r7/4K3 w - - 0 1', 'e1', 'e2')).toBe(false)
    expect(new GameTree().add(new GameTree().root, 'Ke2')).toBeNull()
  })
})

describe('Partieende', () => {
  it('Matt', () => { const e = endOf(replay(['f2f3', 'e7e5', 'g2g4', 'd8h4'])); expect(e).toEqual({ result: '0-1', reason: 'matt' }) })
  it('Patt', () => expect(endOf(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))?.reason).toBe('patt'))
  it('Dreifache Wiederholung', () => { const r = ['g1f3', 'g8f6', 'f3g1', 'f6g8']; expect(endOf(replay(r))).toBeNull(); expect(endOf(replay([...r, ...r]))?.reason).toBe('wiederholung') })
  it('50-Züge-Regel', () => { expect(endOf(new Chess('7k/8/8/8/8/8/R7/K7 w - - 99 80'))).toBeNull(); expect(endOf(replay(['a2a3'], '7k/8/8/8/8/8/R7/K7 w - - 99 80'))?.reason).toBe('50zuege') })
  it('Unzureichendes Material', () => { for (const f of ['8/8/4k3/8/8/3K4/8/8 w - - 0 1', '8/8/4k3/8/8/3KN3/8/8 w - - 0 1', '8/8/4k3/8/8/3KB3/8/8 w - - 0 1']) expect(endOf(new Chess(f))?.reason).toBe('material') })
  it('Zeitüberschreitung: Mattmaterial', () => { expect(canMate('8/8/4k3/8/8/3KN3/8/8 w - - 0 1', 'w')).toBe(false); expect(canMate('8/8/4k3/8/8/3KP3/8/8 w - - 0 1', 'w')).toBe(true); expect(canMate('8/8/4k3/8/8/3KP3/8/8 w - - 0 1', 'b')).toBe(false) })
})

describe('PGN', () => {
  const src = '[White "A \\"x\\" B"]\n[Black "C"]\n\n1. e4 {Zentrum} e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nf3! Nc6 $2 3. Bb5 1/2-1/2'
  it('liest Varianten, Kommentare, Bewertungen', () => {
    const [g] = parsePgn(src); expect(g.headers.White).toBe('A "x" B'); expect(g.result).toBe('1/2-1/2')
    expect(g.tree.mainline().map((n) => n.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']); expect(g.tree.mainline()[2].nag).toBe(1); expect(g.tree.mainline()[0].comment).toBe('Zentrum')
    expect(g.tree.root.children[0].children.map((n) => n.san)).toEqual(['e5', 'c5']); expect(g.tree.root.children[0].children[1].children.map((n) => n.san)).toEqual(['Nf3', 'c3'])
  })
  it('Schreiben und Lesen ergibt denselben Baum', () => { const shape = (n: any): any => [n.san, n.nag, n.comment, n.children.map(shape)], [a] = parsePgn(src), [b] = parsePgn(toPgn(a.tree, a.headers, a.result)); expect(shape(b.tree.root)).toEqual(shape(a.tree.root)); expect(b.headers.White).toBe(a.headers.White) })
  it('Startstellung, mehrere Partien, illegale Züge', () => {
    const t = new GameTree('4k3/8/8/8/8/8/4P3/4K3 b - - 0 5'); t.add(t.root, 'Kd7'); expect(parsePgn(toPgn(t))[0].tree.root.fen).toBe(t.root.fen)
    expect(parsePgn('1. e4 *\n\n1. d4 d5 1-0')).toHaveLength(2); expect(() => parsePgn('1. e4 e4')).toThrow(/nicht legal/)
  })
})
