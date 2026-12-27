import { expect, test } from 'vitest'
import { pool } from '../src/pages/Tactics.tsx'
import { hydrate, markSolved, get, recordPuzzle } from '../src/state/store.ts'

const card = (box: number) => ({ box, due: 0, reps: 1, lapses: 1, last: 1 })
test('ältere Stände: nur wirklich gelöste Aufgaben zählen', () => {
  const s = hydrate({ v: 1, puzzles: { rating: 900, solved: 2, failed: 2, recent: ['a', 'b', 'c', 'd'] }, srs: { 'puzzle:b': card(0), 'puzzle:c': card(1) } })!
  expect(s.puzzles.done).toEqual(['a', 'c', 'd']); expect(s.puzzles.rating).toBe(900)
  expect(hydrate({ v: 1 })!.puzzles.done).toEqual([])
  expect(hydrate({ v: 1, puzzles: { recent: ['a'], done: ['x', 'x', 3] } })!.puzzles.done).toEqual(['x'])
})
test('jede Aufgabe zählt einmal, verfehlte erst nach der Lösung', () => {
  recordPuzzle('p1', [], 1000, true, false); recordPuzzle('p1', [], 1000, true, false); recordPuzzle('p2', [], 1000, false, false); expect(get().puzzles.done).toEqual(['p1'])
  markSolved('p2'); markSolved('p2'); expect(get().puzzles.done).toEqual(['p1', 'p2'])
})
test('ungelöste Aufgaben kommen zuerst, am Ende wieder alle', () => {
  const d = { source: '', themes: [], puzzles: ['a', 'b', 'c'].map((id) => [id, '', '', 1000, []]) } as never
  expect(pool(d, 'zufall', 'auto', 1000, ['b'], ['a'])).toEqual([2]); expect(pool(d, 'zufall', 'auto', 1000, ['b', 'c'], ['a'])).toEqual([1, 2]); expect(pool(d, 'zufall', 'auto', 1000, [], ['a', 'b', 'c'])).toEqual([0, 1, 2])
})
