import { describe, expect, it } from 'vitest'
import { control, factsOf, loose } from '../src/chess/facts.ts'
import { pickJudged, pointsFor, verdictOf, type Judged } from '../src/chess/urteil.ts'
import { checklist } from '../src/content/checks.ts'
import { PLACES } from '../src/nav.ts'
import { START_FEN } from '../src/chess/tree.ts'

const say = (fen: string) => factsOf(fen).map((f) => f.text)
describe('Stellung lesen', () => {
  it('zeigt, wer auf welches Feld wirkt', () => { const c = control(START_FEN); expect(c.f3).toBe('w'); expect(c.f6).toBe('b'); expect(c.e4).toBeUndefined(); expect(control('4k3/8/8/3p4/8/4N3/8/4K3 w - - 0 1').d5).toBe('w'); expect(control('4k3/8/4p3/3P4/8/8/6B1/4K3 w - - 0 1').d5).toBe('n') })
  it('findet ungedeckte angegriffene Figuren', () => { expect(loose('4k3/8/8/3n4/8/8/6B1/4K3 w - - 0 1')).toEqual([{ square: 'd5', color: 'b', type: 'n' }]); expect(loose('4k3/8/4p3/3n4/8/8/6B1/4K3 w - - 0 1')).toEqual([]) })
  it('zählt das Material', () => {
    expect(say(START_FEN)[0]).toBe('Das Material ist gleich.')
    expect(say('4k3/8/8/8/8/8/8/RN2K3 w - - 0 1')[0]).toBe('Weiß hat einen Turm und einen Springer mehr.')
    expect(say('r3k3/8/8/8/8/8/P7/1BN1K3 w - - 0 1')[0]).toBe('Weiß hat einen Läufer, einen Springer und einen Bauern, Schwarz dafür einen Turm.')
  })
  it('erkennt Doppelbauern, Einzelbauern, Freibauern und offene Linien', () => {
    const t = say('3rk3/5ppp/8/P7/8/2P5/2P2PPP/4K3 b - - 0 1')
    expect(t).toContain('Weiß hat Doppelbauern auf der c-Linie.'); expect(t).toContain('Weiß hat vereinzelte Bauern auf der a-Linie und c-Linie.'); expect(t).toContain('Weiß hat einen weit vorgerückten Freibauern auf a5.'); expect(t).toContain('Schwarz hat einen Turm auf einer offenen Linie.')
  })
})
describe('Einschätzen', () => {
  it('teilt Bewertungen in fünf Urteile und verteilt Punkte', () => { expect([3, 1, 0.1, -1, -3].map(verdictOf)).toEqual([2, 1, 0, -1, -2]); expect([pointsFor(1, 1), pointsFor(1, 2), pointsFor(-2, 2)]).toEqual([2, 1, 0]) })
  it('zieht ohne Wiederholung und mischt die Urteile', () => {
    const all = [...Array(300)].map((_, i) => [`f${i}`, i < 260 ? 0 : i < 275 ? 1 : i < 290 ? -1 : 3, '', '']) as Judged['positions']
    for (let k = 0; k < 40; k++) { const x = pickJudged(all, 10); expect(new Set(x.map((y) => y[0])).size).toBe(10); expect(x.filter((y) => y[1] === 0).length).toBeLessThanOrEqual(7) }
    expect(pickJudged(all.slice(0, 4), 10)).toHaveLength(4)
  })
})
describe('Checkliste', () => {
  it('hat eindeutige Punkte und führt nur zu Seiten, die es gibt', () => { for (const d of ['pc', 'iphone'] as const) { const s = checklist(d).flatMap((p) => p.steps); expect(new Set(s.map((x) => x.id)).size).toBe(s.length); for (const x of s) if (x.href) expect(PLACES.some((p) => p.id === x.href), x.href).toBe(true) } })
})
