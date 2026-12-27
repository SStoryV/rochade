import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { branches, heroToMove, judge, pickLine } from '../src/chess/training.ts'
import { INTERVALS, isDue, dueKeys, review, type Card } from '../src/state/srs.ts'
import { fresh, get, hydrate, ratingAfter, recordPuzzle, replaceAll, addMistake } from '../src/state/store.ts'
import { courses, courseFromPgn, readCustom } from '../src/data.ts'
import { lossOf, verdictOf, winPct } from '../src/chess/classify.ts'
import { LEVELS, parseInfo, softPick } from '../src/chess/uci.ts'
import { checkPuzzleMove } from '../src/chess/puzzle.ts'
import { reviewGame } from '../src/chess/review.ts'
import { GameTree, START_FEN } from '../src/chess/tree.ts'

describe('Eröffnungstraining', () => {
  const pgn = '1. e4 e5 2. Nf3 {Springer raus.} Nc6 (2... Nf6 3. Nxe5) 3. Bc4', c = courseFromPgn(pgn, 'Test', 'w'), [a, b] = c.lines
  it('PGN wird zu Linien mit Kommentaren', () => { expect(c.lines).toHaveLength(2); expect(a.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']); expect(b.sans).toEqual(['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5']); expect(Object.values(c.comments)).toContain('Springer raus.') })
  it('erkennt richtige, fremde und unbekannte Züge', () => { expect(judge(c, a, 0, 'e2e4', 'e4', false).kind).toBe('right'); expect(judge(c, a, 0, 'd2d4', 'd4', false).kind).toBe('unknown'); expect(judge(c, a, 3, 'g8f6', 'Nf6', false).kind).toBe('other-line'); expect(judge(c, a, 3, 'g8f6', 'Nf6', true)).toEqual({ kind: 'switch', line: b }) })
  it('Kurserklärung für bekannte Fehler', () => { let n = 0; for (const k of courses()) for (const l of k.lines) for (const w of l.wrong) { const uci = (() => { const m = new Chess(w.fen).move(w.san); return m.from + m.to + (m.promotion ?? '') })(); const r = judge(k, l, w.ply, uci, w.san, false); expect(['known', 'other-line']).toContain(r.kind); n++ } expect(n).toBeGreaterThan(40) })
  it('legal ist nicht richtig: In jedem Kurs gilt nur der Kurszug', () => {
    for (const k of courses()) for (const l of k.lines) l.sans.forEach((_, i) => { if (!heroToMove(k.side, i)) return; for (const m of new Chess(l.fens[i]).moves({ verbose: true })) { const u = m.from + m.to + (m.promotion ?? ''); if ((judge(k, l, i, u, m.san, false).kind === 'right') !== (u === l.ucis[i])) throw new Error(`${k.id} ${l.id} ${m.san}`) } })
  }, 60000)
  it('Abzweigungen und Zugrecht', () => { expect(branches(c, a.fens[3]).map((x) => x.san).sort()).toEqual(['Nc6', 'Nf6']); expect(heroToMove('w', 0)).toBe(true); expect(heroToMove('b', 0)).toBe(false) })
  it('Auswahl meidet die letzte Linie und gewichtet', () => { for (let i = 0; i < 20; i++) expect(pickLine(c, () => 1, a.id)).toBe(b); expect(pickLine(c, (l) => (l === a ? 0 : 1), undefined, () => 0.5)).toBe(b) })
  it('eigene Kurse als Text', () => { expect(readCustom('pgn|b|Mein Kurs\n1. d4 Nf6').side).toBe('b'); expect(() => readCustom('pgn|w|X\n1. e5')).toThrow() })
})

describe('Wiederholung', () => {
  it('Abstände wachsen, Fehler werfen zurück', () => {
    let c: Card | undefined, t = 1e12
    for (let i = 1; i < 7; i++) { c = review(c, true, t); expect(c.box).toBe(i); expect(c.due - t).toBe(INTERVALS[i] * 864e5); t = c.due }
    const f = review(c, false, t); expect(f.box).toBe(4); expect(f.due - t).toBe(600000); expect(f.lapses).toBe(1); expect(isDue(f, t + 600000)).toBe(true)
  })
  it('zu frühes Üben zählt nicht als Stufe', () => { const c = review(undefined, true, 1000); expect(review(c, true, 2000).box).toBe(1) })
  it('oft Vergessenes zuerst', () => expect(dueKeys({ a: { box: 0, due: 1, reps: 1, lapses: 0, last: 0 }, b: { box: 0, due: 2, reps: 3, lapses: 2, last: 0 }, c: { box: 1, due: 99, reps: 1, lapses: 0, last: 0 } }, 10)).toEqual(['b', 'a']))
})

describe('Spielstand', () => {
  it('ergänzt alte und verwirft kaputte Stände', () => { expect(hydrate(null)).toBeNull(); expect(hydrate({ v: 2 })).toBeNull(); const h = hydrate({ v: 1, settings: { look: 2, board: 'nuss' }, srs: [] })!; expect(h.settings.board).toBe('nuss'); expect(h.settings.hash).toBe(128); expect(h.srs).toEqual({}) })
  it('übersteht Speichern und Laden', () => { replaceAll(fresh()); recordPuzzle('x', ['fork'], 1200, false, true); addMistake(START_FEN, 'f3', 'e4', 'T'); addMistake(START_FEN, 'f3', 'e4', 'T'); const s = hydrate(JSON.parse(JSON.stringify(get())))!; expect(s).toEqual(get()); expect(Object.values(s.mistakes)[0].count).toBe(2); expect(s.puzzles.themes.fork).toEqual([0, 1]); expect(s.srs['puzzle:x'].lapses).toBe(1) })
  it('Wertung passt sich an', () => { expect(ratingAfter(1000, 1000, true, 0)).toBe(1020); expect(ratingAfter(1000, 1400, false, 0)).toBeGreaterThan(995); expect(ratingAfter(1000, 1000, false, 50)).toBe(990) })
})

describe('Taktik und Bewertung', () => {
  it('Lösungsprüfung lässt andere Mattzüge gelten', () => { const f = '6k1/5ppp/8/8/8/8/5PPP/RR4K1 w - - 0 1'; expect(checkPuzzleMove(f, 'a1a8', 'a1a8')).toBe(true); expect(checkPuzzleMove(f, 'b1b8', 'a1a8')).toBe(true); expect(checkPuzzleMove(f, 'a1a7', 'a1a8')).toBe(false) })
  it('Urteile', () => { expect(winPct({ cp: 0 })).toBe(50); expect(winPct({ mate: -3 })).toBe(0); expect(lossOf({ cp: 0 }, { cp: -500 }, 'w')).toBeGreaterThan(30); expect(lossOf({ cp: 0 }, { cp: -500 }, 'b')).toBe(0); expect(verdictOf(12, false)).toBe('fehler'); expect(verdictOf(12, true)).toBe('beste') })
  it('Engine-Ausgabe aus Sicht von Weiß', () => { const l = 'info depth 12 seldepth 20 multipv 2 score cp 35 nodes 9 nps 1000 pv e7e5 g1f3'; expect(parseInfo(l, 'b')).toEqual({ idx: 1, nps: 1000, line: { depth: 12, pv: ['e7e5', 'g1f3'], cp: -35 } }); expect(parseInfo('info depth 3 score cp 5 upperbound pv e2e4', 'w')).toBeNull() })
  it('schwache Stufen streuen, starke Züge bleiben am häufigsten', () => {
    const L = [{ depth: 5, cp: 50, pv: ['a'] }, { depth: 5, cp: -50, pv: ['b'] }, { depth: 5, cp: -900, pv: ['c'] }], n = (t: number) => { const k: any = { a: 0, b: 0, c: 0 }; let x = 7; for (let i = 0; i < 4000; i++) k[softPick(L, 'w', t, () => (x = (x * 16807) % 2147483647) / 2147483647)]++; return k }
    const weak = n(LEVELS[0].temp!), mid = n(LEVELS[2].temp!); expect(weak.a).toBeGreaterThan(weak.b); expect(weak.c).toBeGreaterThan(20); expect(mid.c).toBeLessThan(5); expect(mid.a).toBeGreaterThan(weak.a)
  })
  it('Partieanalyse findet den Patzer', async () => {
    const t = GameTree.fromMoves(['f2f3', 'e7e5', 'g2g4', 'd8h4']), m = t.mainline(), sc = [30, -60, -50, -9999]
    const fens = [START_FEN, ...m.map((n) => n.fen)], best = ['e2e4', 'e7e5', 'e2e4', 'd8h4']
    const r = (await reviewGame(fens, m.map((n) => n.uci), async (f) => { const i = fens.indexOf(f); return { lines: [{ ...(i === 3 ? { mate: -1 } : { cp: sc[i] }), pv: [best[i]] }], best: best[i] } }, () => false))!
    expect(r.moves[2].verdict).toBe('patzer'); expect(r.moves[2].bestSan).toBe('e4'); expect(r.moves[3].verdict).toBe('beste'); expect(r.counts.w.patzer).toBe(1); expect(r.accuracy.b).toBeGreaterThan(99)
  })
})
