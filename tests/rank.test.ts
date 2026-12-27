import { expect, test } from 'vitest'
import { BOTS } from '../src/content/bots.ts'
import { LEVELS } from '../src/chess/uci.ts'
import { awards, categoryOf, eloAfter, leagueOf, streakOf } from '../src/state/rank.ts'
import { fresh, hydrate, today } from '../src/state/store.ts'

test('Zeitklassen', () => { expect([[60, 0], [120, 1], [180, 0], [300, 0], [600, 0], [900, 10], [0, 0]].map(([b, i]) => categoryOf(b, i))).toEqual(['bullet', 'bullet', 'blitz', 'blitz', 'schnell', 'schnell', 'frei']) })
test('Elo', () => { expect(eloAfter(1000, 1000, 1)).toBe(1016); expect(eloAfter(1000, 1000, 0.5)).toBe(1000); expect(eloAfter(100, 3000, 0)).toBe(100) })
test('Serie zählt Tage in Folge und verzeiht nur den heutigen', () => {
  const now = new Date(2026, 2, 2, 12), day = (n: number) => today(new Date(2026, 2, 2 - n, 12)), t = (...n: number[]) => Object.fromEntries(n.map((x) => [day(x), { taktik: 60 }]))
  expect(streakOf(t(0, 1, 2), now)).toBe(3); expect(streakOf(t(1, 2), now)).toBe(2); expect(streakOf(t(2, 3), now)).toBe(0); expect(streakOf({}, now)).toBe(0)
})
test('Stufen und Auszeichnungen', () => { expect(leagueOf(0)).toMatchObject({ level: 1, into: 0, name: 'Holz' }); expect(leagueOf(100)).toMatchObject({ level: 6, name: 'Stein' }); expect(awards(fresh()).some((a) => a.done)).toBe(false) })
test('Die Wahl von Figuren, Brett und Tönen bleibt erhalten', () => {
  for (const pieces of ['rochade', 'merida', 'staunton']) { const s: any = fresh(); s.settings = { ...s.settings, pieces, board: 'moos', tones: 'glas' }; expect(hydrate(s)!.settings).toMatchObject({ pieces, board: 'moos', tones: 'glas' }) }
})
test('Jede Stufe hat genau einen Gegner', () => { expect(BOTS.map((b) => b.level)).toEqual(LEVELS.map((l) => l.id)) })
test('Alte Stände bekommen einmalig das neue Aussehen und behalten ihren Fortschritt', () => {
  const old: any = fresh(); old.settings = { ...old.settings, look: undefined, board: 'moos', pieces: 'merida' }; delete old.ratings; delete old.daily; old.puzzles.solved = 7
  const n = hydrate(old)!; expect(n.settings.board).toBe('himmel'); expect(n.puzzles.solved).toBe(7); expect(n.ratings.blitz.value).toBe(800)
  n.settings.board = 'moos'; expect(hydrate(n)!.settings.board).toBe('moos')
})
