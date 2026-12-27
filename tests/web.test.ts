import { expect, test } from 'vitest'
import { fresh, hydrate } from '../src/state/store.ts'
import { join, split } from '../src/web.ts'

test('Aufgeteilter Stand kommt vollständig zurück und bleibt unter der Größengrenze', () => {
  const s = fresh(); s.savedAt = 5; s.puzzles.solved = 9; s.srs.a = { box: 1 } as never
  s.games = Array.from({ length: 300 }, (_, i) => ({ id: String(i), date: i, moves: Array(200).fill('e2e4'), result: '1-0', reason: 'matt', color: 'w', level: 'l1', time: '5+0' }) as never)
  const d = split(JSON.parse(JSON.stringify(s)))
  for (const v of Object.values(d)) expect(JSON.stringify(v).length).toBeLessThan(256 * 1024)
  expect(hydrate(join(d as never))).toEqual(s); expect(join({})).toBeNull()
})
