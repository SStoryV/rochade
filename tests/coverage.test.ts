import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { courses, type Explorer } from '../src/data.ts'
import { biggestGap, coverage } from '../src/state/coverage.ts'

const ex = JSON.parse(readFileSync('public/data/explorer.json', 'utf8')) as Explorer, all = courses(), of = (...ids: string[]) => all.filter((c) => ids.includes(c.id))

it('zeigt ohne Repertoire die Lücken mit Schwarz nach Häufigkeit', () => {
  const list = coverage([], all, ex)
  expect(list.map((c) => c.side)).toEqual(['b'])
  expect(list[0].known).toBe(0)
  expect(list[0].replies.slice(0, 2).map((r) => r.san)).toEqual(['e4', 'd4'])
  expect(biggestGap(list)!.reply.san).toBe('e4')
})
it('rechnet Kurse der richtigen Farbe und dem richtigen ersten Zug zu', () => {
  const [b] = coverage(of('caro-kann'), all, ex), e4 = b.replies.find((r) => r.san === 'e4')!, d4 = b.replies.find((r) => r.san === 'd4')!
  expect(e4.mine.map((c) => c.id)).toEqual(['caro-kann'])
  expect(d4.mine).toEqual([])
  expect(d4.offer.length).toBeGreaterThan(0)
  expect(d4.offer.every((c) => c.side === 'b' && c.lines.some((l) => l.sans[0] === 'd4'))).toBe(true)
  expect(b.known).toBeCloseTo(e4.share)
})
it('prüft mit Weiß die Antworten auf den eigenen ersten Zug', () => {
  const list = coverage(of('italian-game', 'caro-kann'), all, ex), w = list.find((c) => c.side === 'w')!
  expect(w.first).toBe('e4')
  expect(w.replies.find((r) => r.san === 'e5')!.mine.map((c) => c.id)).toEqual(['italian-game'])
  expect(w.replies.find((r) => r.san === 'c5')!.mine).toEqual([])
})
it('Anteile bleiben zwischen 0 und 1 und seltene Züge fehlen', () => {
  for (const c of coverage(all, all, ex)) { expect(c.known).toBeLessThanOrEqual(1); for (const r of c.replies) { expect(r.share).toBeGreaterThanOrEqual(0.035); expect(r.share).toBeLessThanOrEqual(1) } }
})
