import { describe, expect, it } from 'vitest'
import { byFoe, dueAhead, lossesBy, ticksOf, trained } from '../src/state/stats.ts'
import { today, type SavedGame } from '../src/state/store.ts'

const game = (level: string, color: 'w' | 'b', result: string, reason = 'matt', mode = 'bot') => ({ id: level + color + result + reason, date: 1, moves: ['e2e4'], result, reason, color, level, time: 'frei', mode }) as unknown as SavedGame

describe('Teilstriche', () => {
  it('nimmt runde Werte und schließt den Bereich ein', () => {
    expect(ticksOf(831, 1009)).toEqual([800, 900, 1000, 1100])
    expect(ticksOf(0, 42)).toEqual([0, 20, 40, 60])
    expect(ticksOf(0, 3)).toEqual([0, 1, 2, 3])
  })
  it('kommt mit einem einzigen Wert zurecht', () => {
    const t = ticksOf(1000, 1000); expect(t.length).toBeGreaterThan(1); expect(t[0]).toBeLessThanOrEqual(1000); expect(t.at(-1)).toBeGreaterThanOrEqual(1000)
  })
  it('liefert nie unzählige Striche', () => { for (const [a, b] of [[0, 1], [0, 7], [12, 13], [0, 100], [3, 98765], [790, 799]]) { const t = ticksOf(a, b); expect(t.length).toBeLessThanOrEqual(6); expect(t[0]).toBeLessThanOrEqual(a); expect(t.at(-1)).toBeGreaterThanOrEqual(b) } })
})

describe('Trainingszeit', () => {
  const now = new Date(2026, 4, 20, 9), day = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n); return today(d) }
  const time = { [day(0)]: { taktik: 600 }, [day(6)]: { spielen: 300, taktik: 60 }, [day(7)]: { lernen: 900 }, [day(14)]: { lernen: 5000 } }
  it('zählt genau die letzten Tage', () => { expect(trained({ time }, 7, 0, now)).toBe(960); expect(trained({ time }, 7, 7, now)).toBe(900) })
  it('überspringt die Zeitumstellung nicht', () => { const at = new Date(2026, 2, 30, 0, 30), k = new Date(2026, 2, 28, 12); expect(trained({ time: { [today(k)]: { taktik: 120 } } }, 3, 0, at)).toBe(120) })
})

describe('Bilanzen', () => {
  const games = [game('l1', 'w', '1-0'), game('l1', 'b', '1-0', 'zeit'), game('l1', 'b', '1/2-1/2', 'patt'), game('l4', 'w', '0-1', 'zeit'), game('l4', 'w', '0-1', 'matt', 'trainer'), game('l1', 'w', '0-1', 'matt', 'zwei')]
  it('rechnet Punkte je Bot, ohne Trainer und ohne Partien zu zweit', () => { expect(byFoe({ games })).toEqual([{ level: 'l1', n: 3, points: 1.5 }, { level: 'l4', n: 1, points: 0 }]) })
  it('zählt die Gründe eigener Niederlagen', () => { expect(lossesBy({ games })).toEqual([['zeit', 2], ['matt', 1]]) })
})

describe('Kommende Wiederholungen', () => {
  const now = new Date(2026, 4, 20, 9), at = (d: number, h: number) => new Date(2026, 4, 20 + d, h).getTime(), card = (due: number) => ({ box: 1, due, reps: 1, lapses: 0, last: 0 })
  it('ordnet Überfälliges dem heutigen Tag zu', () => {
    const l = dueAhead({ srs: { a: card(0), b: card(at(0, 23)), c: card(at(1, 0)), d: card(at(6, 23)), e: card(at(7, 1)) } }, 7, now)
    expect(l.map((x) => x.n)).toEqual([2, 1, 0, 0, 0, 0, 1])
  })
})
