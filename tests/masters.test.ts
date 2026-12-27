import { readFileSync } from 'node:fs'
import { aheadPlies, pickAhead } from '../src/chess/ahead.ts'
import type { PuzzleTable } from '../src/chess/puzzle.ts'
import { expect, test } from 'vitest'
import { Chess } from 'chess.js'
import { MASTERS, MG_GROUPS, plyOf, keyOf, resultOf } from '../src/content/masters.ts'
import { nextMaster, percentOf, pointsFor } from '../src/state/masters.ts'
import { searchAll } from '../src/components/Search.tsx'

test('jede Meisterpartie ist legal und passt zu ihrem Ergebnis', () => {
  expect(new Set(MASTERS.map((g) => g.id)).size).toBe(MASTERS.length)
  for (const g of MASTERS) {
    const c = new Chess(), moves = g.moves.split(' '), first = (g.from - 1) * 2 + (g.hero === 'b' ? 1 : 0)
    for (const m of moves) expect(c.move(m).san, `${g.id} ${m}`).toBe(m)
    if (c.isCheckmate()) expect(c.turn(), g.id).not.toBe(g.hero)
    expect(first, g.id).toBeLessThan(moves.length - 6); expect(MG_GROUPS.some((x) => x.id === g.group)).toBe(true); expect(resultOf(g)).toMatch(/1-0|0-1/)
    const own = Object.keys(g.notes).filter((k) => k.endsWith(g.hero)); expect(own.length, g.id).toBeGreaterThanOrEqual(3)
    for (const k of Object.keys(g.notes)) { expect(plyOf(k), `${g.id} ${k}`).toBeLessThan(moves.length); expect(keyOf(plyOf(k))).toBe(k) }
  }
})
test('Punkte belohnen den gleichen Zug und fast gleich gute Ideen', () => {
  expect([pointsFor(true, 0, false), pointsFor(false, 1, false), pointsFor(false, 4, false), pointsFor(false, 9, false), pointsFor(true, 0, true), pointsFor(false, 0, true)]).toEqual([3, 2, 1, 0, 1, 0])
  expect(percentOf([3, 3, 0])).toBe(67); expect(percentOf([])).toBe(0)
})
test('nächste Partie und Suche', () => {
  expect(nextMaster({ masters: {} }).id).toBe(MASTERS[0].id); expect(nextMaster({ masters: { [MASTERS[0].id]: { runs: 1, best: 5 } } }).id).toBe(MASTERS[1].id)
  expect(searchAll('fischer').some((h) => h.path === 'meister/byrne-fischer')).toBe(true)
})
test('Vorausdenken wählt passende Längen und keine Umwandlung als Lösung', () => {
  const d = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as PuzzleTable, used = new Set<number>()
  for (let n = 0; n < 30; n++) { const i = pickAhead(d, n, used); expect(i).toBeGreaterThanOrEqual(0); expect(used.has(i)).toBe(false); used.add(i); const m = d.puzzles[i][2].split(' '); expect(m.length).toBe(aheadPlies(n) + 2); expect(m.at(-1)!.length).toBe(4) }
})
