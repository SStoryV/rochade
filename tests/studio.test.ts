import { expect, test } from 'vitest'
import { finalScore, GameTree, passFen, START_FEN } from '../src/chess/tree.ts'
import { parsePgn, toPgn } from '../src/chess/pgn.ts'
import { fresh, hydrate, saveStudy, STUDY_ROOM } from '../src/state/store.ts'
import { ownPhases } from '../src/state/analysis.ts'
import { join, split } from '../src/web.ts'

test('Drohung: dieselbe Stellung mit der anderen Seite am Zug', () => {
  expect(passFen(START_FEN)).toContain(' b KQkq - ')
  expect(passFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toBeNull() // Matt
  expect(passFen('4k3/8/8/8/8/8/4q3/K6R w - - 0 1')).toContain(' b - - ')
  expect(passFen('4k3/8/8/8/4q3/8/8/4K3 w - - 0 1')).toBeNull() // Schach
  expect(passFen('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3')!.split(' ')[3]).toBe('-')
})
test('Analysen behalten Varianten, Zeichen und Kommentare', () => {
  const t = new GameTree(), a = t.add(t.root, 'e4')!, b = t.add(a, 'e5')!; t.add(a, 'c5'); b.comment = 'klassisch'; t.mark(a, 1); t.mark(b, 6)
  const s = fresh(), id = saveStudy(s, { name: '  ', pgn: toPgn(t) }, 5)!, g = parsePgn(s.studies[0].pgn)[0]
  expect(s.studies[0].name).toBe('Ohne Namen'); expect(g.tree.root.children[0].nag).toBe(1); expect(g.tree.root.children[0].children.map((x) => x.san)).toEqual(['e5', 'c5']); expect(g.tree.root.children[0].children[0].comment).toBe('klassisch')
  saveStudy(s, { id, name: 'Neu', pgn: 'x' }); expect(s.studies.map((x) => x.name)).toEqual(['Neu']); t.mark(a, 1); expect(a.nag).toBeUndefined()
  expect(saveStudy(s, { name: 'zu groß', pgn: 'x'.repeat(STUDY_ROOM) })).toBeNull(); expect(s.studies).toHaveLength(1)
})
test('Analysen überstehen Sicherung und Aufteilung, alte Stände laden ohne sie', () => {
  const s = fresh(); saveStudy(s, { name: 'A', pgn: '1. e4 *' }, 1)
  expect((join(split(s) as never) as { studies: unknown[] }).studies).toEqual(s.studies); expect(hydrate(JSON.parse(JSON.stringify(s)))!.studies).toEqual(s.studies)
  const { studies: _, masters: __, ...old } = s; expect(hydrate(old)!.studies).toEqual([]); expect(hydrate(old)!.masters).toEqual({}); expect(hydrate(join({ ...split(old) } as never))!.studies).toEqual([])
})
test('beendete Stellungen haben ein festes Ergebnis', () => {
  expect(finalScore('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')).toEqual({ mate: -0.5 }); expect(finalScore('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ cp: 0 }); expect(finalScore(START_FEN)).toBeNull()
})
test('Genauigkeit nach Phase zählt nur eigene, ausgewertete Partien', () => {
  expect(ownPhases([]).games).toBe(0); expect(ownPhases([{ id: '1', date: 0, moves: ['e2e4'], result: '1-0', reason: 'matt', color: 'w', level: '1', time: 'frei' }]).phases.every((p) => p.acc === null)).toBe(true)
})
