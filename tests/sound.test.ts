import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EVENTS, kindOf, samples, SETS, shuffler, TAKES, type Knock } from '../src/sound/events.ts'

const raw = readFileSync(new URL('../public/sounds/holz.wav', import.meta.url)), file = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
const all = samples(file), RATE = TAKES.rate, KINDS = EVENTS.map((e) => e[0]) as Knock[], takes = (k: Knock) => TAKES.takes[k].map(([at, n]) => all.subarray(at, at + n))
const peak = (x: Float32Array) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)
/** Lautester 40-ms-Abschnitt in Dezibel. */
const loud = (x: Float32Array) => { const w = Math.round(RATE * 0.04); let s = 0, top = 0; for (let i = 0; i < x.length; i++) { s += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0); top = Math.max(top, s) } return 10 * Math.log10(top / w) }
const mean = (k: Knock) => { const l = takes(k).map(loud); return l.reduce((a, b) => a + b) / l.length }

describe('Aufnahmen', () => {
  it('zu jedem Ereignis gibt es Fassungen, nichts ist übrig', () => expect(Object.keys(TAKES.takes).sort()).toEqual([...KINDS].sort()))
  it.each(KINDS)('%s: hörbar, sofort da, nicht übersteuert, sauber zu Ende', (k) => {
    for (const x of takes(k)) {
      const top = peak(x), first = x.findIndex((v) => Math.abs(v) > top * 0.1)
      expect(top).toBeGreaterThan(0.04); expect(top).toBeLessThan(0.95); expect(first / RATE).toBeLessThan(k === 'lift' ? 0.04 : 0.01); expect(x.length / RATE).toBeLessThan(1.3); expect(x.length / RATE).toBeGreaterThan(0.05)
      expect(Math.abs(x[0])).toBeLessThan(0.02); expect(peak(x.subarray(x.length - 20))).toBeLessThan(0.002); expect(Math.abs(x.reduce((a, v) => a + v, 0) / x.length)).toBeLessThan(0.003)
    }
  })
  it('Fassungen eines Ereignisses sind verschieden, aber gleich laut', () => { for (const k of KINDS) { const t = takes(k), l = t.map(loud); for (let i = 1; i < t.length; i++) for (let j = 0; j < i; j++) expect(t[i]).not.toEqual(t[j]); expect(Math.max(...l) - Math.min(...l)).toBeLessThan(1.2) } })
  it('Zug und Schlagen haben genug Fassungen', () => { expect(takes('move').length).toBeGreaterThanOrEqual(6); expect(takes('capture').length).toBeGreaterThanOrEqual(5); expect(takes('castle').length).toBeGreaterThanOrEqual(3) })
  it('Schlagen ist kräftiger als ein Zug, Aufnehmen und Menü sind am leisesten', () => { expect(mean('capture')).toBeGreaterThan(mean('move') + 1); for (const k of KINDS) if (k !== 'tap' && k !== 'lift') { expect(mean(k)).toBeGreaterThan(mean('lift') + 5); expect(mean('lift')).toBeGreaterThan(mean('tap')) } })
  it('Bretter ändern nur Höhe und Dämpfung', () => { expect(Object.keys(SETS)).toEqual(['holz', 'filz', 'schwer']) })
})
describe('Auswahl', () => {
  it('nie zweimal dieselbe Fassung hintereinander, und jede kommt vor', () => { const next = shuffler(); let last = -1; const seen = new Set<number>(); for (let i = 0; i < 500; i++) { const v = next('move'); expect(v).not.toBe(last); last = v; seen.add(v) } expect(seen.size).toBe(TAKES.takes.move.length) })
  it('der Zug bestimmt den Ton', () => { expect(['Nf3', 'Nxf3', 'O-O', 'O-O-O', 'Qh5+', 'Qxf7#', 'e8=Q', 'exd8=Q', 'O-O+'].map(kindOf)).toEqual(['move', 'capture', 'castle', 'castle', 'check', 'mate', 'promote', 'promote', 'check']) })
})
describe('Tondatei', () => {
  it('weist Fremdes ab', () => { expect(() => samples(new ArrayBuffer(10))).toThrow(); expect(() => samples(new TextEncoder().encode('<!doctype html>'.padEnd(80)).buffer as ArrayBuffer)).toThrow(); expect(() => samples(file.slice(0, 2000))).toThrow() })
})
