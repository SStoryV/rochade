import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { gainOf, motifsOf } from '../src/chess/motifs.ts'
import { flaws, plans } from '../src/chess/strategy.ts'
import { isKey, lineText, teach } from '../src/chess/tutor.ts'
import { insight, tasksOf, turningPoint } from '../src/chess/insight.ts'
import { openingReview } from '../src/chess/opening.ts'
import { pack, packMoves, readMoves, unpack, type GameReview, type MoveReview } from '../src/chess/review.ts'
import { addTasks, cardKey, CATS, frequency, keyOf, nextCard, queue, shrink } from '../src/state/fehler.ts'
import { dueKeys } from '../src/state/srs.ts'
import { fresh, hydrate, type Mistake } from '../src/state/store.ts'
import { join, SHARDS, split } from '../src/web.ts'
import { courses } from '../src/data.ts'

const DAY = 864e5, ids = (fen: string, line: string, score?: { mate: number }) => motifsOf(fen, line.split(' '), score).map((m) => m.id)
/** Mit Stockfish berechnete Bewertungen bekannter Partien, erzeugt mit scripts/verify-review.mjs --save. */
const FIX = JSON.parse(readFileSync(new URL('./reviews.json', import.meta.url), 'utf8')) as Record<string, { ucis: string[]; rows: string[] }>
const load = (id: string) => { const { ucis, rows } = FIX[id], c = new Chess(), fens = [c.fen()]; for (const u of ucis) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); fens.push(c.fen()) } return { ucis, rows, fens, rev: unpack(rows, fens, ucis)! } }
const find = (rev: GameReview, san: string) => rev.moves.find((m) => m.san === san)!

describe('Motive', () => {
  it('Springergabel auf König und Turm', () => { const m = motifsOf('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', ['d5c7', 'e8d7', 'c7a8']); const g = m.find((x) => x.id === 'gabel')!; expect(g.targets.map((t) => t.sq).sort()).toEqual(['a8', 'e8']); expect(g.gain).toBe(5) })
  it('ohne Einlösung keine Gabel', () => { expect(ids('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7 e8d7 c7d5')).toEqual([]) })
  it('Fesselung vor dem König', () => { expect(motifsOf('4k3/8/8/4n3/8/3P4/8/R6K w - - 0 1', ['a1e1'])).toEqual([]); const w = motifsOf('4k3/8/8/4n3/8/3P4/8/R6K w - - 0 1', ['a1e1', 'e8d7', 'e1e5']); expect(w.find((x) => x.id === 'fesselung')).toMatchObject({ by: { sq: 'e1' }, targets: [{ sq: 'e5' }, { sq: 'e8' }] }) })
  it('Spieß: der König weicht, der Turm fällt', () => { expect(ids('4r3/8/8/4k3/8/8/8/K6R w - - 0 1', 'h1e1 e5d5 e1e8')).toContain('spiess') })
  it('Abzug: Springer räumt die Linie zur Dame', () => { expect(ids('4q1k1/8/8/8/4N3/8/8/4R1K1 w - - 0 1', 'e4f6 g8h8 f6e8')).toContain('gabel'); expect(ids('4q3/6k1/8/8/4N3/8/8/4R1K1 w - - 0 1', 'e4c3 g7f6 e1e8')).toContain('abzug') })
  it('ungedeckte Figur, aber kein Tausch', () => { expect(ids('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'd1d5')).toContain('ungedeckt'); expect(ids('4k3/4p3/3n4/8/8/8/8/3RK3 w - - 0 1', 'd1d6 e7d6')).toEqual([]) })
  it('Umwandlung und Matt', () => { expect(ids('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a7a8q')).toContain('umwandlung'); expect(ids('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toContain('matt'); expect(motifsOf('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ['a1b1'], { mate: -3 })).toEqual([]) })
  it('was am Ende noch hängt, zählt nicht als Gewinn', () => { expect(gainOf('4k3/4p3/3n4/8/8/8/8/3RK3 w - - 0 1', ['d1d6'])).toBeLessThanOrEqual(0) })
})

describe('Strategie', () => {
  it('erkennt verlorenes Rochaderecht', () => { const c = new Chess(); for (const m of ['e4', 'e5', 'Nf3', 'Nc6']) c.move(m); expect(flaws(c.fen(), 'e1e2', 4).map((x) => x.id)).toContain('rochaderecht'); expect(plans(c.fen(), 'f1b5', 4).map((x) => x.id)).toContain('entwicklung') })
  it('lobt keinen Bauernzug als Zentrum, wenn er schlägt', () => { const c = new Chess(); for (const m of ['e4', 'd5', 'exd5', 'c6']) c.move(m); expect(plans(c.fen(), 'd5c6', 4).map((x) => x.id)).not.toContain('zentrum') })
})

describe('Erklärungen aus echten Partien', () => {
  const all = Object.keys(FIX).map((id) => ({ id, ...load(id) }))
  it('jeder Fehler nennt besseren Zug, Grund und legale Folge', () => {
    for (const { id, rev } of all) rev.moves.forEach((r, i) => {
      const l = teach(r, { me: 'w', level: 'neu', prev: rev.moves[i - 1] }), text = [l.short, ...l.parts.map((p) => p.text), ...(l.concept?.steps ?? [])].join(' ')
      expect(text, id).not.toMatch(/undefined|NaN|null/); expect(l.short.length).toBeGreaterThan(10)
      if (isKey(r)) expect(l.parts.length, `${id} ${r.san}`).toBeGreaterThan(1)
      if (r.loss >= 10 && r.verdict !== 'buch') { expect(l.parts.some((p) => p.title === `Warum ${r.bestSan} besser war`), `${id} ${r.san}`).toBe(true); const c = new Chess(r.fen); for (const u of r.bestLine) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) }
    })
  })
  it('der Fallenzug wird als verlockend erklärt', () => { const { rev } = load('stafford'), l = teach(find(rev, 'Bxd8'), { me: 'w', level: 'neu' }); expect(l.punish).toMatchObject({ id: 'matt', mate: 2 }); expect(l.effort).toBe(2); expect(l.concept!.steps).toHaveLength(4) })
  it('ein einfacher Einsteller gilt als vermeidbar', () => { const { rev } = load('opfer'), l = teach(find(rev, 'Bxf7+'), { me: 'w' }); expect(l.punish!.id).toBe('ungedeckt'); expect(l.effort).toBe(0) })
  it('Geübte bekommen kürzere Begriffserklärungen', () => { const { rev } = load('stafford'), r = find(rev, 'Bxd8'); expect(teach(r, { level: 'stark' }).concept!.steps.length).toBeLessThan(teach(r, { level: 'neu' }).concept!.steps.length) })
  it('brillante Züge zeigen Opfer und Alternativen', () => { const { rev } = load('legal'), l = teach(find(rev, 'Nxe5'), { me: 'w' }); expect(l.own).toMatchObject({ id: 'opfer', targets: [{ sq: 'd1' }] }); expect(l.parts.map((p) => p.title)).toContain('Die Alternativen') })
  it('Zugnummern stimmen für beide Farben', () => { expect(lineText('4k3/8/8/8/8/8/4P3/4K3 w - - 0 5', ['e2e4', 'e8d7', 'e4e5'])).toBe('5. e4 Kd7 6. e5'); expect(lineText('4k3/8/8/8/8/8/4P3/4K3 b - - 0 5', ['e8d7', 'e2e4'])).toBe('5... Kd7 6. e4') })
})

describe('Auswertung', () => {
  it('meldet die verpasste Dame und den Wendepunkt', () => { const { rev } = load('einsteller'), x = insight(rev, 'w', 'neu'); expect(x.missed.map((m) => m.r.san)).toContain('Nf3'); expect(x.missed.find((m) => m.r.san === 'Nf3')).toMatchObject({ kind: 'taktik', title: 'Ungedeckte Figur' }); expect(x.turning!.san).toBe('Nxe5'); expect(x.train[0].href).toBe('fehler') })
  it('erfindet keine Chancen: Jede Taktik ist Matt oder bringt Material', () => { for (const id of Object.keys(FIX)) for (const me of ['w', 'b'] as const) for (const m of insight(load(id).rev, me, 'neu').missed) if (m.kind === 'taktik') expect(m.lesson.missed!.mate !== undefined || m.lesson.missed!.gain >= 2).toBe(true) })
  it('ruhige Partie hat keinen Wendepunkt', () => { expect(turningPoint([{ before: { cp: 10 }, after: { cp: 0 }, loss: 1 } as MoveReview])).toBeNull() })
  it('Aufgaben entstehen nur aus eigenen Zügen', () => { const { rev } = load('stafford'); expect(tasksOf(rev, 'w').map((t) => t.played)).toEqual(['Bg5', 'Bxd8']); expect(tasksOf(rev, 'b')).toEqual([]) })
})

describe('Eröffnung', () => {
  const eco = JSON.parse(readFileSync(new URL('../public/data/eco.json', import.meta.url), 'utf8'))
  it('findet Variante, Abweichung und Kurs', () => { const { fens, ucis, rev } = load('stafford'), o = openingReview(eco, fens, ucis, rev.moves, 'b', courses())!; expect(o).toMatchObject({ eco: 'C42', variation: 'Stafford Gambit Accepted', theory: 10, own: 5 }); expect(o.left!.san).toBe('Bg5'); expect(o.course!.id).toBe('stafford-gambit') })
  it('nennt nur bekannte Züge an der Abzweigung', () => { const { fens, ucis, rev } = load('opfer'), o = openingReview(eco, fens, ucis, rev.moves, 'w', [])!; expect(o.known.length).toBeGreaterThan(0); for (const k of o.known) expect(new Chess(fens[o.theory]).moves()).toContain(k.san); expect(o.course).toBeNull() })
  it('eigene Startstellung hat keine Eröffnung', () => { expect(openingReview(eco, ['4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', '4k3/8/8/8/4P3/8/8/4K3 b - - 0 1'], ['e2e4'], [], 'w', [])).toBeNull() })
})

describe('Meine Fehler trainieren', () => {
  const now = 1e12, tasks = tasksOf(load('stafford').rev, 'w'), k = keyOf(tasks[0])
  it('dieselbe Partie zählt nur einmal, eine neue erhöht die Zahl', () => {
    const s = fresh(); addTasks(s, 'g1', tasks, false, now); addTasks(s, 'g1', tasks, true, now); expect(s.mistakes[k].count).toBe(1); expect(Object.keys(s.srs)).toHaveLength(tasks.length)
    s.srs[cardKey(k)] = { box: 3, due: now + 9 * DAY, reps: 3, lapses: 0, last: now }; addTasks(s, 'g2', tasks, false, now); expect(s.mistakes[k]).toMatchObject({ count: 2, games: ['g1:10', 'g2:10'] }); expect(s.srs[cardKey(k)]).toMatchObject({ box: 1, due: now, lapses: 1 })
  })
  it('Fehler aus der Zeit vor dem Review werden nicht doppelt gezählt', () => { const s = fresh(); s.mistakes[k] = { fen: tasks[0].fen, played: tasks[0].played, expected: tasks[0].expected, source: 'Partie', count: 1, last: 5 }; addTasks(s, 'alt', tasks, true, now); expect(s.mistakes[k]).toMatchObject({ count: 1, last: 5 }); expect(s.mistakes[k].task).toBeTruthy() })
  it('häufige Muster kommen früher wieder', () => { const c = { box: 2, due: now - 1, reps: 2, lapses: 0, last: 0 }, a = nextCard(c, true, 1, now), b = nextCard(c, true, 3, now); expect(a.due - now).toBe(7 * DAY); expect(b.due - now).toBe(3.5 * DAY); expect(shrink(99)).toBeCloseTo(1 / 3); expect(nextCard(c, false, 1, now).due).toBe(now + 600000) })
  it('Häufigkeit zählt das Muster über Partien hinweg', () => { const m = (p: string, count: number, last = now) => ({ fen: '', played: '', count, last, task: { pattern: p } }) as unknown as Mistake, x = m('gabel', 1); expect(frequency(x, [x, m('gabel', 2), m('matt', 5), m('gabel', 9, now - 200 * DAY)], now)).toBe(3) })
  it('Reihenfolge: fällig zuerst, häufig vor selten', () => { const s = fresh(); addTasks(s, 'g1', tasks, false, now); s.srs[cardKey(k)].due = now + DAY; expect(queue(s, 'alle', now).map((x) => x.due)).toEqual([true, false]); expect(queue(s, 'patzer', now).every((x) => x.m.task!.verdict === 'patzer')).toBe(true); expect(queue(s, 'alle', now, 'g9')).toEqual([]); expect(dueKeys(s.srs, now)).toEqual([cardKey(keyOf(tasks[1]))]) })
  it('jede Aufgabe ist lösbar: Der beste Zug ist legal, nicht der gespielte, und beginnt die Folge', () => {
    let n = 0; for (const id of Object.keys(FIX)) for (const me of ['w', 'b'] as const) for (const t of tasksOf(load(id).rev, me)) { const c = new Chess(t.fen); expect(c.turn()).toBe(me); const m = c.move(t.expected); expect(m.san).not.toBe(t.played); expect(t.line[0]).toBe(m.from + m.to + (m.promotion ?? '')); n++ }
    expect(n).toBeGreaterThan(5)
  })
  it('jede Aufgabe fällt in mindestens einen Bereich', () => { const s = fresh(); for (const id of Object.keys(FIX)) addTasks(s, id, tasksOf(load(id).rev, 'w'), false, now); for (const m of Object.values(s.mistakes)) expect(CATS.slice(1).some((c) => c.has(m))).toBe(true) })
})

describe('Speicher', () => {
  it('Züge in zwei Zeichen', () => { const l = ['a1h8', 'e2e4', 'e7e8q', 'h8a1', 'b7a8n']; expect(readMoves(packMoves(l))).toEqual(l); expect(packMoves(l)).not.toMatch(/[|:;]/) })
  it('Packen ist verlustfrei wiederholbar', () => { const { rows, rev, fens, ucis } = load('unsterblich'); expect(rev.rich).toBe(true); expect(pack(unpack(pack(rev), fens, ucis)!)).toEqual(pack(rev)); expect(pack(rev)).toEqual(rows) })
  it('Bewertungen der alten Fassung bleiben lesbar', () => { const { fens, ucis, rev } = load('legal'), old = rev.moves.map((m, i) => { const f = pack(rev)[i].split('|'); return [f[0], f[1], f[2], f[3], m.bestUci ?? '', m.line.join(',')].join('|') }), r = unpack(old, fens, ucis)!; expect(r.rich).toBe(false); expect(r.counts).toEqual(rev.counts); expect(r.moves.map((m) => m.line)).toEqual(rev.moves.map((m) => m.line)); expect(() => insight(r, 'w', 'neu')).not.toThrow() })
  it('volle Ablage bleibt je Dokument unter 256 KiB und kommt vollständig zurück', () => {
    const s = fresh(), tasks = Object.keys(FIX).flatMap((id) => tasksOf(load(id).rev, 'w')); s.savedAt = 5
    s.games = Array.from({ length: 300 }, (_, i) => ({ id: 'p' + i, date: i, moves: FIX.legal.ucis, result: '1-0', reason: 'matt', color: 'w', level: 'l1', time: '5+0', review: FIX.legal.rows }) as never)
    for (let i = 0; i < 450; i++) { const t = tasks[i % tasks.length]; addTasks(s, 'p' + i, [{ ...t, played: t.played + i }], false, i) }
    expect(Object.keys(s.mistakes)).toHaveLength(400); expect(Object.keys(s.srs)).toHaveLength(400)
    const d = split(JSON.parse(JSON.stringify(s))); for (const [k, v] of Object.entries(d)) expect(JSON.stringify(v).length, k).toBeLessThan(256 * 1024)
    expect(Object.keys(d).filter((k) => k.startsWith('bewertung'))).toHaveLength(SHARDS); expect(hydrate(join(d as never))).toEqual(s)
  })
  it('Stand aus der alten Aufteilung behält seine Bewertungen', () => { const s = fresh(); s.savedAt = 1; const g = { id: 'x', review: ['a'] }; expect(join({ kern: s as never, partien0: { games: [g] } })!.games).toEqual([g]) })
})
