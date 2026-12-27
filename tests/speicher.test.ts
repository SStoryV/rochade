import { expect, test } from 'vitest'
import { outdated } from '../src/state/disk.ts'
import { mark, merge } from '../src/state/local.ts'
import { backupDue } from '../src/state/plan.ts'
import { fresh, hydrate, withOlder, type SavedGame, type State } from '../src/state/store.ts'
import { CLOUD_GAMES, split } from '../src/web.ts'

const game = (id: string, date: number, more: Partial<SavedGame> = {}): SavedGame => ({ id, date, moves: ['e2e4'], result: '1-0', reason: 'matt', color: 'w', level: 'l1', time: 'frei', ...more })
const at = (savedAt: number, games: SavedGame[] = [], more: Partial<State> = {}): State => ({ ...fresh(), savedAt, games, ...more })
const ids = (s: State | null) => s!.games.map((g) => g.id).join()

test('der jüngere Stand gilt, Partien aus der Datenbank bleiben', () => {
  expect(ids(merge(at(5, [game('neu', 9)]), [], at(4), [game('a', 1), game('b', 2)]))).toBe('neu,b,a')
  expect(ids(merge(at(3, [game('alt', 9)]), ['a'], at(4), [game('a', 1)]))).toBe('a')
  expect(ids(merge(null, [], at(4), [game('a', 1)]))).toBe('a'); expect(merge(null, [], null, [])).toBeNull()
})
test('gelöschte Partien kehren nicht zurück, geänderte gelten in der neuen Fassung', () => {
  expect(ids(merge(at(5), ['a'], at(4), [game('a', 1), game('b', 2)]))).toBe('b')
  const s = merge(at(5, [game('a', 1, { reviewed: 7, review: ['x'] })]), [], at(4), [game('a', 1)])!; expect(s.games).toHaveLength(1); expect(s.games[0].reviewed).toBe(7)
  expect(mark(game('a', 1))).not.toBe(mark(game('a', 1, { reviewed: 7 })))
})
test('eine beendete Partie läuft nach dem Neustart nicht weiter', () => {
  const live = { id: 'a', moves: ['e2e4'], color: 'w' as const, level: 'l1', base: 300, inc: 0, clock: { w: 1, b: 1 } }
  expect(merge(at(5, [], { live }), [], null, [game('a', 1)])!.live).toBeNull(); expect(merge(at(5, [], { live }), [], null, [])!.live).toEqual(live)
  expect(hydrate({ v: 1, live: { id: 'x' }, games: [null, { id: 3 }, game('a', 1)] })).toMatchObject({ live: null, games: [{ id: 'a' }] })
})
test('Tagesstände: die neuesten sieben bleiben, der Stand vor einem Eingriff zählt nicht mit', () => {
  const k = [...Array(9)].map((_, i) => `tag:2026-12-0${i + 1}`); expect(outdated(['stand', 'vor', ...k])).toEqual(k.slice(0, 2)); expect(outdated(k.slice(0, 7))).toEqual([])
})
test('der Seitenspeicher nimmt die neuesten Partien, ältere bleiben auf dem Gerät', () => {
  const all = [...Array(CLOUD_GAMES + 20)].map((_, i) => game('g' + i, 1e6 - i)), d = split(at(1, all) as never), n = [0, 1, 2].flatMap((i) => (d['partien' + i] as { games: SavedGame[] }).games)
  expect(n).toHaveLength(CLOUD_GAMES); expect(withOlder(at(2, n), all).games).toHaveLength(all.length)
  expect(withOlder(at(2, n.slice(1)), all).games).toHaveLength(CLOUD_GAMES - 1)
})
test('Erinnerung an die Sicherung erst, wenn etwas zu verlieren ist', () => {
  const now = +new Date('2026-12-20T12:00'), days = (n: number) => Object.fromEntries([...Array(n)].map((_, i) => [`2026-12-${String(i + 10)}`, { partien: 1 }]))
  expect(backupDue(at(1, [], { days: days(4) }), now)).toBe(false); expect(backupDue(at(1, [], { days: days(5) }), now)).toBe(true); expect(backupDue(at(1, [], { days: days(9), backup: now - 864e5 }), now)).toBe(false)
})
