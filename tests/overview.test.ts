import { describe, expect, it } from 'vitest'
import { accuracyOf, changeOf, greeting, seriesOf, weekOf } from '../src/state/overview.ts'
import { fresh, type SavedGame } from '../src/state/store.ts'

const at = (d: string) => new Date(d + 'T21:15')
describe('Überblick', () => {
  it('zeigt die Woche von Montag bis Sonntag, auch am Sonntag', () => {
    const s = { ...fresh(), time: { '2026-12-21': { taktik: 125 }, '2026-12-27': { taktik: 600, spielen: 660 }, '2026-12-28': { taktik: 999 } } }
    const w = weekOf(s, at('2026-12-27'))
    expect(w.map((d) => d.key)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
    expect([w[0].min, w[1].min, w[6].min]).toEqual([2, 0, 21]); expect(w.filter((d) => d.now).map((d) => d.key)).toEqual(['2026-12-27']); expect(w.some((d) => d.ahead)).toBe(false)
    expect(weekOf(s, at('2026-12-28')).filter((d) => d.ahead)).toHaveLength(6)
  })
  it('kommt mit Jahreswechsel und Zeitumstellung zurecht', () => {
    expect(weekOf(fresh(), at('2027-01-01')).map((d) => d.key)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    for (const d of ['2026-03-29', '2026-10-25']) expect(new Set(weekOf(fresh(), at(d)).map((x) => x.key)).size).toBe(7)
  })
  it('vergleicht Wertungen nur, wenn es einen älteren Wert gibt', () => {
    const s = { ...fresh(), trend: { '2026-12-26': { taktik: 1080 }, '2026-12-10': { taktik: 1040 }, '2026-12-20': { taktik: 1065, blitz: 820 }, '2026-12-27': { taktik: 1083 } } }, x = seriesOf(s, 'taktik')
    expect(x.map((p) => p.y)).toEqual([1040, 1065, 1080, 1083]); expect(changeOf(x, 7, at('2026-12-27'))).toBe(18)
    expect(changeOf(seriesOf(s, 'blitz'), 7, at('2026-12-27'))).toBeNull(); expect(changeOf(x.slice(2), 7, at('2026-12-27'))).toBeNull(); expect(changeOf([], 7)).toBeNull()
  })
  it('mittelt die Genauigkeit der eigenen Seite und lässt Partien zu zweit weg', () => {
    const g = (w: number | null, color: 'w' | 'b' = 'w', mode?: 'zwei'): SavedGame => ({ id: String(Math.random()), date: 1, moves: ['e2e4'], result: '1-0', reason: 'matt', color, level: 'l1', time: '5+0', mode, accuracy: { w, b: 10 } })
    expect(accuracyOf({ games: [] })).toEqual({ value: null, change: null, list: [] })
    const x = accuracyOf({ games: [g(90), g(80), g(0, 'w', 'zwei'), g(null), g(70), g(60), g(50)] }, 2); expect(x.value).toBe(85); expect(x.change).toBeNull(); expect(x.list).toEqual([50, 60, 70, 80, 90])
    expect(accuracyOf({ games: [90, 80, 70, 60, 50, 60, 70].map((v) => g(v)) }, 3).change).toBe(23)
  })
  it('grüßt passend zur Uhrzeit', () => { expect([2, 7, 13, 20].map((h) => greeting(h))).toEqual(['Noch wach?', 'Guten Morgen', 'Guten Tag', 'Guten Abend']) })
})
