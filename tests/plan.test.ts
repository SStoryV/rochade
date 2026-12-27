import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { readMany, namesIn, toArchive } from '../src/chess/importer.ts'
import { deviation } from '../src/chess/repertoire.ts'
import { pickSprint, sprintRating } from '../src/chess/sprint.ts'
import { epd, parseCourse } from '../src/chess/course.ts'
import { searchAll } from '../src/components/Search.tsx'
import { ENDGAMES, EG_GROUPS } from '../src/content/endgames.ts'
import { parentOf, PLACES, tabOf } from '../src/nav.ts'
import { nextEndgame } from '../src/state/endgames.ts'
import { insights } from '../src/state/insights.ts'
import { doneOf, makePlan, nextLine, weakTheme } from '../src/state/plan.ts'
import { count, fresh, hydrate, noteRating, noteRun, type SavedGame } from '../src/state/store.ts'
import { readFileSync } from 'node:fs'

const evans = parseCourse(readFileSync(new URL('../content/courses/evans-gambit.md', import.meta.url), 'utf8'))
const NOW = new Date(2026, 11, 27, 12), DAY = 864e5
const game = (x: Partial<SavedGame> = {}): SavedGame => ({ id: 'g' + Math.random(), date: +NOW - DAY, moves: Array(20).fill('e2e4'), result: '1-0', reason: 'matt', color: 'w', level: 'l3', time: '5+0', accuracy: { w: 80, b: 70 }, ...x })

test('Tagesplan passt ins Ziel, beginnt mit Fälligem und nennt das schwächste Motiv', () => {
  const s = fresh(); s.puzzles.themes = { fork: [1, 9], pin: [8, 2] }
  for (let i = 0; i < 30; i++) s.srs['k' + i] = { box: 1, due: +NOW - DAY, last: 1 } as never
  for (const goal of [10, 20, 30, 45]) {
    s.settings.goal = goal; const p = makePlan(s, NOW)
    expect(p[0].kind).toBe('wiederholt'); expect(p[0].need).toBeLessThanOrEqual(30); expect(new Set(p.map((x) => x.kind)).size).toBe(p.length)
    expect(p.reduce((a, x) => a + x.min, 0)).toBeLessThanOrEqual(goal * 1.3 + 3)
    expect(p.find((x) => x.kind === 'aufgaben')!.href).toContain('fork'); for (const x of p) expect(x.need).toBeGreaterThan(0)
  }
  expect(makePlan(fresh(), NOW).some((x) => x.kind === 'wiederholt')).toBe(false)
})
test('Schwächstes Motiv braucht mindestens fünf Versuche', () => {
  const s = fresh(); s.puzzles.themes = { fork: [0, 4] }; expect(weakTheme(s)).toBeUndefined(); s.puzzles.themes.fork = [0, 5]; expect(weakTheme(s)?.t.id).toBe('fork')
})
test('Erledigtes zählt nur bis zum Soll', () => {
  const s = fresh(), x = { kind: 'aufgaben', need: 5 } as never; expect(doneOf(s, x)).toBe(0); count(s, 'aufgaben', 3); expect(doneOf(s, x)).toBe(3); count(s, 'aufgaben', 9); expect(doneOf(s, x)).toBe(5)
})
test('Nächste Variante kommt zuerst aus dem Repertoire', () => {
  const s = fresh(), other = { ...evans, id: 'zwei', lines: evans.lines.map((l) => ({ ...l, courseId: 'zwei' })) }; expect(nextLine(s, [evans, other])).toBeNull()
  s.srs['line:zwei/' + evans.lines[0].id] = { box: 1, due: 1, last: 5 } as never
  s.repertoire = ['evans-gambit']; expect(nextLine(s, [evans, other])).toMatchObject({ mine: true, course: { id: 'evans-gambit' } }); s.repertoire = []; expect(nextLine(s, [evans, other])).toMatchObject({ mine: false, course: { id: 'zwei' } })
})
test('Tage bleiben alle erhalten, Läufe sind begrenzt', () => {
  const s = fresh(); for (let i = 0; i < 401; i++) s.days[`2020-${i}`] = {}
  count(s, 'partien'); expect(Object.keys(s.days)).toHaveLength(402); noteRating(s, 'blitz', 900); expect(Object.values(s.trend)[0].blitz).toBe(900)
  expect(noteRun(s, 'x', 3)).toBe(true); expect(noteRun(s, 'x', 3)).toBe(false); for (let i = 0; i < 40; i++) noteRun(s, 'x', 1); expect(s.runs.x).toMatchObject({ best: 3 }); expect(s.runs.x.last).toHaveLength(30)
})
test('Hinweise erscheinen erst mit genug Daten', () => {
  const s = fresh(); expect(insights(s, +NOW)).toEqual([])
  s.games = [...Array(5)].flatMap(() => [game(), game({ color: 'b' })]); expect(insights(s, +NOW).find((x) => x.id === 'farbe')?.title).toContain('Schwarz')
  s.games = s.games.slice(0, 6); expect(insights(s, +NOW).some((x) => x.id === 'farbe')).toBe(false)
  s.games = Array.from({ length: 6 }, (_, i) => game({ result: '0-1', reason: i < 3 ? 'zeit' : 'matt' })); expect(insights(s, +NOW).some((x) => x.id === 'zeit')).toBe(true)
  s.games = [game({ accuracy: undefined })]; expect(insights(s, +NOW)[0].id).toBe('offen')
  s.games = [game({ mode: 'zwei', accuracy: undefined })]; expect(insights(s, +NOW)).toEqual([])
})
const play = (sans: string) => { const c = new Chess(), fens = [c.fen()], ucis: string[] = []; for (const x of sans.split(' ')) { const m = c.move(x); ucis.push(m.from + m.to + (m.promotion ?? '')); fens.push(c.fen()) } return [fens, ucis] as const }
test('Abweichung vom Repertoire: eigener Zug, Zug des Gegners, Zugumstellung', () => {
  const own = deviation([evans], 'w', ...play('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6')); expect(own).toMatchObject({ ply: 6, own: true }); expect(own!.expected.map((x) => x.san)).toEqual(['b4'])
  expect(deviation([evans], 'w', ...play('e4 e5 Nf3 Nc6 Bc4 h6 d4'))).toMatchObject({ ply: 5, own: false })
  expect(deviation([evans], 'w', ...play('e4 e5 Bc4 Nc6 Nf3 Bc5 b4 Bxb4 c3'))).toBeNull()
  expect(deviation([evans], 'b', ...play('e4 e5 Nf3 Nc6 Bc4 Bc5 d3'))).toBeNull(); expect(deviation([evans], 'w', ...play('d4 d5'))).toBeNull()
})
test('Sprint wird schwerer und wiederholt keine Aufgabe', () => {
  expect(sprintRating(0)).toBe(500); expect(sprintRating(99)).toBe(2600); const r = Array.from({ length: 200 }, (_, i) => 500 + i * 10), used = new Set<number>()
  for (let n = 0; n < 200; n++) { const i = pickSprint(r, n, used); expect(used.has(i)).toBe(false); expect(i).toBeGreaterThanOrEqual(0); used.add(i) }
  expect(pickSprint(r, 1, used)).toBe(-1); expect(Math.abs(r[pickSprint(r, 10, new Set())] - sprintRating(10))).toBeLessThanOrEqual(80)
})
const pgn = (w: string, b: string, r: string, m: string, extra = '') => `[Event "Test"]\n[Date "2024.03.01"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${r}"]\n${extra}\n${m} ${r}\n`
test('Import: Namen, Farbe, Ergebnis, Bedenkzeit, beschädigte und offene Partien', () => {
  const { games, broken } = readMany([pgn('Anna', 'Ben', '1-0', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', '[TimeControl "600+5"]\n[BlackElo "1500"]\n'), pgn('Carl', 'anna', '0-1', '1. d4 d5'), pgn('Eva', 'Anna', '1-0', '1. e4 Kh4'), pgn('Anna', 'Eva', '*', '1. e4 e5')].join('\n'))
  expect(broken).toBe(1); expect(namesIn(games)[0]).toBe('Anna'); const a = toArchive(games, 'Anna', 7)
  expect(a.games).toHaveLength(2); expect(a.games[0]).toMatchObject({ color: 'w', foe: 'Ben', foeElo: 1500, time: '10+5', reason: 'matt', mode: 'import' }); expect(a.games[1]).toMatchObject({ color: 'b', foe: 'Carl', time: 'frei' })
  expect(toArchive(games, 'Anna', 9).games.map((g) => g.id)).toEqual(a.games.map((g) => g.id)); expect(a.games[0].id).not.toBe(a.games[1].id)
})
test('Alte Stände laden vollständig, neue Felder werden ergänzt', () => {
  const old = { v: 1, savedAt: 9, settings: { theme: 'light', board: 'holz', look: 2, sound: false }, puzzles: { rating: 1333, solved: 4 }, srs: { 'line:a/b': { box: 3 } }, games: [game({ id: 'alt' })], mistakes: { x: { count: 2 } }, ratings: { blitz: { value: 1111, games: 3 } } }
  const s = hydrate(old)!; expect(s.settings).toMatchObject({ theme: 'light', board: 'holz', sound: false, volume: 80, menu: true, goal: 20 }); expect(s.puzzles).toMatchObject({ rating: 1333, solved: 4, best: 0 })
  expect(s.srs).toEqual(old.srs); expect(s.games).toEqual(old.games); expect(s.mistakes).toEqual(old.mistakes); expect(s.ratings).toMatchObject({ blitz: { value: 1111 }, bullet: { value: 800 } }); expect([s.days, s.trend, s.runs, s.endgames, s.repertoire, s.plan]).toEqual([{}, {}, {}, {}, [], null])
  expect(hydrate({ ...old, days: [], repertoire: 'x', plan: { items: 1 }, games: null })).toMatchObject({ days: {}, repertoire: [], plan: null, games: [] }); expect(hydrate({ v: 2 })).toBeNull(); expect(hydrate('x')).toBeNull()
  expect(hydrate(JSON.parse(JSON.stringify(s)))).toEqual(JSON.parse(JSON.stringify(s)))
})
test('Jede Seite kennt ihren Bereich und ihren Weg zurück', () => {
  const ids = new Set([...PLACES.map((p) => p.id), 'mehr'])
  for (const p of PLACES) { const u = parentOf(p.id.split('/')); if (u) expect(ids).toContain(u.path); expect(tabOf(p.id.split('/')[0])).toBeTruthy() }
  expect(parentOf(['start'])).toBeNull(); expect(parentOf(['taktik', 'sprint', '3'])?.path).toBe('taktik/sprint'); expect(parentOf(['taktik', 'sprint'])?.path).toBe('taktik'); expect(parentOf(['review', 'x'])?.path).toBe('partien'); expect(parentOf(['endspiele', 'lucena'])?.path).toBe('endspiele'); expect(parentOf(['eroeffnungen', 'repertoire'])).toBeNull(); expect(tabOf('partien')).toBe('mehr'); expect(tabOf('endspiele')).toBe('training')
})
test('Suche findet Bereiche und Endspiele auch ohne Umlaute', () => {
  expect(searchAll('lucena')[0].title).toContain('Lucena'); expect(searchAll('eroffnungen').length + searchAll('eroeffnungen').length).toBeGreaterThan(0); expect(searchAll('qqqqzz')).toEqual([])
})
test('Endspiele: gültige Stellungen, Weiß oder Schwarz am Zug, Gruppen vorhanden', () => {
  expect(new Set(ENDGAMES.map((e) => e.id)).size).toBe(ENDGAMES.length); expect(new Set(ENDGAMES.map((e) => epd(e.fen))).size).toBe(ENDGAMES.length)
  for (const e of ENDGAMES) { const c = new Chess(e.fen); expect(c.isGameOver(), e.id).toBe(false); expect(EG_GROUPS.some((g) => g.id === e.group), e.id).toBe(true); expect(e.steps.length).toBeGreaterThanOrEqual(2) }
  const s = fresh(); expect(nextEndgame(s, ENDGAMES[0].id).id).toBe(ENDGAMES[1].id); s.endgames[ENDGAMES[1].id] = { tries: 1, wins: 1, best: 1 }; expect(nextEndgame(s, ENDGAMES[0].id).id).toBe(ENDGAMES[2].id)
})
