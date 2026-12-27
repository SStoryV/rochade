import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { VERDICT, VERDICTS, verdictOf, type Score } from '../src/chess/classify.ts'
import { grabs, offer, see } from '../src/chess/exchange.ts'
import { explainMove } from '../src/chess/explain.ts'
import { pack, reviewGame, Reviewer, unpack, type Eval } from '../src/chess/review.ts'
import { GameTree, START_FEN } from '../src/chess/tree.ts'
import { ownTally, pathOf, REVIEW_BUDGET, reviewOf, storeReview } from '../src/state/analysis.ts'
import { SHARDS, shardOf } from '../src/web.ts'
import { fresh, hydrate, type SavedGame } from '../src/state/store.ts'

const at = (sans: string, fen?: string) => { const c = new Chess(fen); for (const s of sans.split(' ').filter(Boolean)) c.move(s); return c.fen() }
const uci = (fen: string, san: string) => { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion ?? '') }
/** Feste Rechnungen statt Engine. Werte in Centipawns aus Sicht von Weiß, "#n" als Matt. */
function fixed(table: [fen: string, ...[san: string, v: number | string][]][], rest: number | string = 0) {
  const score = (v: number | string): Score => (typeof v === 'string' ? { mate: +v.slice(1) } : { cp: v }), m = new Map(table.map(([f, ...l]) => [f, l]))
  return async (fen: string): Promise<Eval> => { const l = m.get(fen); if (!l) { const x = new Chess(fen).moves({ verbose: true })[0]; return { lines: [{ ...score(rest), pv: [x.from + x.to] }], best: x.from + x.to } } const lines = l.map(([s, v]) => ({ ...score(v), pv: s.split(' ').reduce<[string[], string]>(([p, f], y) => { const u = uci(f, y); return [[...p, u], at(y, f)] }, [[], fen])[0] })); return { lines, best: lines[0].pv[0] } }
}
const rate = (fen: string, san: string, table: Parameters<typeof fixed>[0], rest?: number | string, o: { book?: boolean; prev?: { fen: string; uci: string } } = {}) => new Reviewer(fixed(table, rest)).move({ fen, uci: uci(fen, san), ply: 0, ...o })

describe('Abtausch', () => {
  it('rechnet Schlagfolgen auf einem Feld', () => {
    expect(see(new Chess('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1'), 'e5').gain).toBe(0)
    expect(see(new Chess('4k3/8/8/4p3/8/5N2/8/4K3 w - - 0 1'), 'e5').gain).toBe(1)
    expect(grabs(new Chess('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1'))[0]).toMatchObject({ sq: 'd5', gain: 9, uci: 'e4d5' })
  })
  it('erkennt Opfer, aber keinen Abtausch und keine verlorene Figur', () => {
    const legal = at('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'); expect(offer(legal, uci(legal, 'Nxe5'))).toMatchObject({ sq: 'd1', accept: 'g4d1' })
    const spanish = at('e4 e5 Nf3 Nc6 Bb5 a6'); expect(offer(spanish, uci(spanish, 'Bxc6'))).toBeNull()
expect(offer('N7/1k6/8/8/8/8/8/4K3 w - - 0 1', 'e1d1')).toBeNull() // Der Springer ist ohnehin verloren
    expect(offer('4k3/8/8/8/8/1p6/N7/4K3 w - - 0 1', 'e1d1')).toMatchObject({ sq: 'a2', net: 3 }) // Er hätte Felder gehabt
  })
})

describe('Zugbewertung', () => {
  it('Stufen der objektiven Qualität', () => { expect([0, 1.9, 2, 5, 10, 20].map((l) => verdictOf(l, false))).toEqual(['exzellent', 'exzellent', 'gut', 'ungenau', 'fehler', 'patzer']); expect(verdictOf(0, false)).not.toBe('beste') })
  it('jede Bewertung hat ein eigenes Kürzel', () => { expect(VERDICTS).toHaveLength(14); expect(new Set(VERDICTS.map((v) => VERDICT[v].code)).size).toBe(14) })
  it('bester Zug nur, wenn die Engine ihn wählt', async () => {
    const t: any = [[START_FEN, ['e4', 30], ['d4', 28]], [at('e4'), ['e5', 30]], [at('d4'), ['d5', 28]]]
    expect((await rate(START_FEN, 'e4', t)).verdict).toBe('beste'); expect((await rate(START_FEN, 'd4', t)).verdict).toBe('exzellent')
  })
  it('Theorie nur aus der Datenbank und nie bei groben Fehlern', async () => {
    const f = at('f3 e5'), t: any = [[f, ['e4', -80]], [at('f3 e5 g4'), ['Qh4', '#-1']]]
    expect((await rate(START_FEN, 'e4', [[START_FEN, ['e4', 30]]], 30, { book: true })).verdict).toBe('buch')
    expect((await rate(f, 'g4', t, 0, { book: true })).verdict).toBe('patzer')
  })
  it('erzwungen heißt: kein anderer legaler Zug', async () => { const f = '6k1/8/8/8/8/8/5PPP/r5K1 w - - 0 1', g = '7k/8/8/8/8/1r6/r7/3R3K b - - 0 1'; expect(new Chess(f).moves()).toHaveLength(0); expect(new Chess(g).moves().length).toBeGreaterThan(0); const e = '4R1k1/5ppp/8/8/8/2b5/8/6K1 b - - 0 1'; expect(new Chess(e).moves()).toHaveLength(0); const one = 'k7/8/1K6/8/8/8/8/1R6 b - - 0 1'; expect(new Chess(one).moves()).toEqual(['Kb8']); expect((await rate(one, 'Kb8', [], '#1')).verdict).toBe('erzwungen') })
  it('großartig verlangt einen klaren Abstand zum zweitbesten Zug', async () => {
    const f = at('e4 e5 Nf3 Nc6 Bc4 Nf6'), n = at('Ng5', f), t = (second: number): any => [[f, ['Ng5', 40], ['d3', second]], [n, ['d5', 40]]]
    expect((await rate(f, 'Ng5', t(-150))).verdict).toBe('grossartig'); expect((await rate(f, 'Ng5', t(20))).verdict).toBe('beste')
    expect((await rate(f, 'Ng5', [[f, ['Ng5', 1000], ['d3', 700]], [n, ['d5', 1000]]] as any)).verdict).toBe('beste') // Gewonnen ist es so oder so
  })
  const legal = at('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'), took = at('Nxe5 Bxd1', legal)
  it('brillant nur bei korrektem, notwendigem Opfer', async () => {
    const t = (v: number, second: number): any => [[legal, ['Nxe5', v], ['h3', second]], [at('Nxe5', legal), ['dxe5', v]], [took, ['Bxf7+', '#2']]]
    const r = await rate(legal, 'Nxe5', t(220, 60)); expect(r.verdict).toBe('brillant'); expect(r.line[0]).toBe('g4d1'); expect(explainMove(legal, r)).toContain('Bxd1')
    expect((await rate(legal, 'Nxe5', t(1200, 900))).verdict).not.toBe('brillant') // schon völlig gewonnen
    expect((await rate(legal, 'Nxe5', [[legal, ['h3', 60], ['Nxe5', -500]], [at('Nxe5', legal), ['Bxd1', -500]], [took, ['Bxf7+', -500]]])).verdict).toBe('patzer') // Opfer ohne Gegenwert
    expect((await rate(legal, 'Nxe5', [[legal, ['h3', 150], ['Nxe5', 100]], [at('Nxe5', legal), ['dxe5', 100]], [took, ['Bxf7+', 100]]])).verdict).toBe('interessant') // spielbar, nicht am besten
  })
  it('trickreich trennt praktische Schwierigkeit von objektiver Qualität', async () => {
    // Immergrüne Partie vor 19.Rad1. Der verlockende Schlagzug auf f3 verliert wegen Rxe7+.
    const f = at('e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8'), n = at('Rad1', f), lure = at('Qxf3', n)
    const r = await rate(f, 'Rad1', [[f, ['Be4', 88], ['Rad1', 54]], [n, ['Qh3', 54], ['Bd4', 200]], [lure, ['Rxe7+', 560]]])
    expect(r.verdict).toBe('trickreich'); expect(r.quality).toBe('gut'); expect(r.hard).toBeGreaterThan(0); expect(explainMove(f, r)).toMatch(/Qxf3.*Rxe7\+/)
    const best = await rate(f, 'Rad1', [[f, ['Rad1', 54], ['Be4', 50]], [n, ['Qh3', 54], ['Bd4', 200]], [lure, ['Rxe7+', 560]]]); expect(best.verdict).toBe('beste'); expect(best.hard).toBeGreaterThan(0)
  })
  it('verpasster Gewinn und verpasste Chance', async () => {
    const f = at('e4 e5 Qh5 Nf6'), t: any = [[f, ['Qxe5+', 900]], [at('Qh4', f), ['Nc6', 20]]]
    expect((await rate(f, 'Qh4', t)).verdict).toBe('gewinnverpasst')
    // Der Gegner hat gerade gepatzt, Weiß bleibt aber nur im Ausgleich.
    const p = at('e4 e5 Nf3'), q = at('Qg5', at('e4 e5 Nf3')), r = await rate(q, 'd3', [[p, ['Nc6', 30]], [q, ['Nxg5', 330]], [at('d3', q), ['Qd8', 40]]], 0, { prev: { fen: p, uci: 'd8g5' } })
    expect(r.verdict).toBe('chanceverpasst'); expect(r.bestSan).toBe('Nxg5'); expect(explainMove(q, r)).toContain('Nxg5')
  })
  it('ein Fehlerurteil wird mit längerer Rechnung geprüft', async () => {
    const f = START_FEN, n = at('d4'), asked: number[] = []
    const r = await new Reviewer(async (fen, effort) => { asked.push(effort); return fen === f ? { lines: [{ cp: 30, pv: ['e2e4'] }], best: 'e2e4' } : { lines: [{ cp: effort > 1 ? 28 : -300, pv: ['d7d5'] }], best: 'd7d5' } }).move({ fen: f, uci: 'd2d4', ply: 0 })
    expect(n).toBeTruthy(); expect(r.verdict).toBe('exzellent'); expect(asked).toContain(3)
  })
})

const game = (id: string, moves: string[], extra: Partial<SavedGame> = {}): SavedGame => ({ id, date: 1, moves, result: '0-1', reason: 'matt', color: 'w', level: 'l1', time: 'frei', ...extra })
describe('Partien und Spielstand', () => {
  const mate = ['f2f3', 'e7e5', 'g2g4', 'd8h4'], tree = GameTree.fromMoves(mate), fens = [START_FEN, ...tree.mainline().map((n) => n.fen)]
  const run = () => reviewGame(fens, mate, fixed([[fens[0], ['e4', 30]], [fens[1], ['e5', -60]], [fens[2], ['e4', -50]], [fens[3], ['Qh4', '#-1']]]), (f) => f === fens[1])
  it('Theorie endet mit dem ersten unbekannten Zug', async () => { const r = (await run())!; expect(r.moves.map((m) => m.verdict)).toEqual(['buch', 'beste', 'patzer', 'beste']); expect(r.counts.w).toMatchObject({ buch: 1, patzer: 1 }); expect(r.phases.w.eroeffnung).toBe(r.accuracy.w) })
  it('Abbruch liefert kein halbes Ergebnis', async () => { const c = new AbortController(); expect(await reviewGame(fens, mate, async () => { c.abort(); return { lines: [], best: null } }, () => false, undefined, c.signal)).toBeNull() })
  it('dreifache Wiederholung zählt als Remis', async () => {
    const m = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' '), fs = [START_FEN, ...GameTree.fromMoves(m).mainline().map((n) => n.fen)]
    const r = (await reviewGame(fs, m, fixed([], 400), () => false))!; expect(r.moves.at(-1)!.after).toEqual({ cp: 0 })
  })
  it('übersteht das Packen', async () => { const r = (await run())!, back = unpack(JSON.parse(JSON.stringify(pack(r))), fens, mate)!; expect(back.counts).toEqual(r.counts); expect(back.moves.map((m) => [m.verdict, m.quality, m.hard, m.bestSan, m.before, m.after, m.line])).toEqual(r.moves.map((m) => [m.verdict, m.quality, m.hard, m.bestSan, m.before, m.after, m.line])); expect(unpack(['kaputt'], fens, mate)).toBeNull(); expect(unpack(['zz0|1|1|0||', '', '', ''], fens, mate)).toBeNull() })
  it('speichert Zählung und begrenzt den Platz', async () => {
    const r = (await run())!, s = fresh(), long = { ...r, moves: Array.from({ length: 300 }, () => r.moves[0]) }
    s.games = Array.from({ length: 60 }, (_, i) => game('g' + i, mate)); for (const g of s.games) storeReview(s, g.id, long)
    for (let i = 0; i < SHARDS; i++) expect(s.games.filter((g) => shardOf(g.id) === i).reduce((a, g) => a + (g.review ? JSON.stringify(g.review).length : 0), 0)).toBeLessThan(REVIEW_BUDGET * 1.1); expect(s.games.every((g) => g.tally?.w.patzer === 1)).toBe(true); expect(s.games.at(-1)!.review).toBeTruthy()
  })
  it('Statistik zählt nur eigene Züge aus Partien gegen Bots', async () => { const r = (await run())!, s = fresh(); s.games = [game('a', mate), game('b', mate, { mode: 'zwei' }), game('c', mate, { color: 'b' })]; for (const g of s.games) storeReview(s, g.id, r); const t = ownTally(s.games); expect(t.games).toBe(2); expect(t.total).toBe(4); expect(t.n.patzer).toBe(1); expect(t.n.beste).toBe(2); expect(reviewOf(s.games[0])!.moves).toHaveLength(4); expect(pathOf(s.games[0])).toEqual(fens) })
  it('alte Partien ohne Bewertung bleiben lesbar', () => { const h = hydrate({ v: 1, games: [game('alt', mate, { accuracy: { w: 50, b: 99 } })] })!; expect(reviewOf(h.games[0])).toBeNull(); expect(ownTally(h.games).total).toBe(0) })
})
