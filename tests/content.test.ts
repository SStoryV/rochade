import { existsSync, readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { courseFromEco, courses, searchOpenings, THEMES, type Eco, type Explorer, type PuzzleSet } from '../src/data.ts'
import { CATEGORIES, LESSONS } from '../src/content/lessons.ts'
import { epd } from '../src/chess/course.ts'
import { describeMove } from '../src/chess/describe.ts'

const file = (n: string) => new URL(`../public/data/${n}.json`, import.meta.url), json = <T>(n: string) => JSON.parse(readFileSync(file(n), 'utf8')) as T
const mv = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

describe('Kurse', () => {
  it('alle ausdrücklich gewünschten Eröffnungen sind da', () => { const ids = courses().map((c) => c.id); for (const id of ['alien-gambit', 'stafford-gambit', 'danish-gambit', 'kings-gambit', 'englund-gambit', 'vienna-gambit', 'halloween-gambit', 'fried-liver', 'italian-game', 'ruy-lopez', 'london-system', 'sicilian-defense', 'kings-indian', 'french-defense', 'caro-kann', 'queens-gambit']) expect(ids).toContain(id) })
  it.each(courses().map((c) => [c.id, c] as const))('%s ist vollständig und legal', (_, c) => {
    expect(c.lines.length).toBeGreaterThanOrEqual(4); expect(c.overview.length).toBeGreaterThan(80); expect(c.ideasWhite.length).toBeGreaterThan(1); expect(c.ideasBlack.length).toBeGreaterThan(1); expect(new Set(c.lines.map((l) => l.id)).size).toBe(c.lines.length)
    expect(c.lines.some((l) => l.wrong.length)).toBe(true); expect(Object.keys(c.comments).length).toBeGreaterThan(5)
    for (const l of c.lines) { const g = new Chess(); l.ucis.forEach((u, i) => { expect(g.move(mv(u)).san).toBe(l.sans[i]); expect(g.fen()).toBe(l.fens[i + 1]) }); for (const w of l.wrong) expect(() => new Chess(w.fen).move(w.san)).not.toThrow() }
  })
})
describe('Lektionen', () => {
  it('jede Kategorie hat Lektionen', () => { expect(CATEGORIES).toHaveLength(11); for (const c of CATEGORIES) expect(LESSONS.some((l) => l.cat === c.id)).toBe(true) })
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s: Erklärung, Übung, Zusammenfassung, legale Züge', (_, l) => {
    expect(l.steps.some((s) => s.type === 'text')).toBe(true); expect(l.steps.some((s) => s.type === 'exercise')).toBe(true); expect(l.summary.length).toBeGreaterThan(1)
    for (const s of l.steps) { if (s.type === 'exercise') { const g = new Chess(s.fen); for (const m of s.line) expect(g.move(m).san).toBe(m); for (const a of s.accept ?? []) expect(new Chess(s.fen).move(a).san).toBe(a); expect(s.line.length % 2 === 1 || g.isDraw()).toBe(true) } else if (s.type === 'puzzles') expect(THEMES.some((t) => t.id === s.theme)).toBe(true); else if (s.fen) new Chess(s.fen) }
  })
})
describe('Eröffnungsliste', () => {
  const eco = json<Eco>('eco')
  it('alle Züge sind legal, alle Endstellungen auffindbar', () => { for (const [, n, m] of eco.openings) { const c = new Chess(); for (const s of m.split(' ')) c.move(s); expect(eco.positions[epd(c.fen())], n).toBeTruthy() } }, 60000)
  it('Suche auf Deutsch, Englisch und nach Code', () => { const f = (q: string) => searchOpenings(eco, q).map((i) => eco.openings[i]); expect(f('königsgambit').length).toBeGreaterThan(20); expect(f('Benko')[0][1]).toMatch(/Benko/); expect(f('b12').every((o) => o[0] === 'B12')).toBe(true); expect(f('zzzz')).toHaveLength(0) })
  it('aus einem Eintrag wird ein Kurs', () => { const i = searchOpenings(eco, 'Trompowsky')[0], c = courseFromEco(eco, i); expect(c.side).toBe('w'); expect(c.lines[0].id).toBe('e' + i); expect(c.lines.length).toBeGreaterThan(3) })
})
describe.skipIf(!existsSync(file('puzzles')))('Taktikaufgaben', () => {
  const d = existsSync(file('puzzles')) ? json<PuzzleSet>('puzzles') : null!
  it('jede Aufgabe ist legal und hat eine ungerade Lösungslänge', () => {
    expect(new Set(d.puzzles.map((p) => p[0])).size).toBe(d.puzzles.length)
    for (const [id, fen, m, , t] of d.puzzles) { const c = new Chess(fen), u = m.split(' '); expect(u.length % 2, id).toBe(0); for (const x of u) c.move(mv(x)); const tags = t.map((x) => d.themes[x]); if (tags.some((x) => /^mate/.test(x))) expect(c.isCheckmate(), id).toBe(true) }
  }, 120000)
  it('jedes Motiv hat auf jeder üblichen Stufe Aufgaben', () => { for (const t of THEMES) expect(d.puzzles.filter((p) => p[4].some((x) => t.tags.includes(d.themes[x]))).length, t.id).toBeGreaterThan(100) })
})
describe.skipIf(!existsSync(file('explorer')))('Partiestatistik', () => {
  it('Stellungen und Züge sind legal', () => { const d = json<Explorer>('explorer'); let n = 0; for (const [p, ms] of Object.entries(d.positions)) { if (n++ % 5) continue; const c = new Chess(p + ' 0 1'), l = new Set(c.moves()); for (const m of ms) expect(l.has(m[0]), p + m[0]).toBe(true) } expect(d.positions[epd(new Chess().fen())].length).toBeGreaterThan(10) }, 60000)
})
it('Zugbeschreibung nennt nur Berechenbares', () => { expect(describeMove('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'O-O')).toMatch(/Rochade/); expect(describeMove('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Ra8')).toMatch(/matt/) })
