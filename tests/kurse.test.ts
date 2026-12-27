import { readdirSync, readFileSync } from 'node:fs'
import { Chess, type Square } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { epd, parseCourse } from '../src/chess/course.ts'
import type { Judged } from '../src/chess/urteil.ts'

const dir = new URL('../content/courses/', import.meta.url), all = readdirSync(dir).map((f) => parseCourse(readFileSync(new URL(f, dir), 'utf8'))), judged = JSON.parse(readFileSync(new URL('../public/data/urteile.json', import.meta.url), 'utf8')) as Judged

describe('Qualität der Kurse', () => {
  it('erklärt jeden eigenen Zug ab dem dritten und schließt jede Variante mit einem Satz', () => {
    const open: string[] = []
    for (const c of all) for (const l of c.lines) l.sans.forEach((san, i) => { const own = (i % 2 === 0) === (c.side === 'w'), text = c.comments[epd(l.fens[i + 1])]; if (!text && ((own && i >= 4) || i === l.sans.length - 1) && !(i < l.sans.length - 1 && !own)) open.push(`${c.id}/${l.id} ${i + 1} ${san}`) })
    expect(open).toEqual([])
  })
  it('nennt zu jedem Kurs Pläne und typische Fehler', () => {
    for (const c of all) { expect(c.plans.length, c.id).toBeGreaterThanOrEqual(3); expect(c.mistakes.length, c.id).toBeGreaterThanOrEqual(2) }
  })
  it('behauptet keinen Angriff und keine Deckung, die es auf dem Brett nicht gibt', () => {
    const wrong: string[] = []
    for (const c of all) for (const l of c.lines) l.sans.forEach((san, i) => {
      const g = new Chess(l.fens[i + 1]), me = i % 2 ? 'b' as const : 'w' as const, text = c.comments[epd(l.fens[i + 1])] ?? ''
      for (const m of text.matchAll(/^(?:Deckt|Greift|Kontrolliert) (?:den |die |das |Bauern? |Springer |Läufer |Turm |Dame )*([a-h][1-8])\b/g)) if (!/indirekt|nicht/.test(text) && !g.attackers(m[1] as Square, me).length) wrong.push(`${c.id}/${l.id} ${san}: ${text}`)
      if (/^[^.]*\bmit Schach\b/.test(text) && !/[+#]/.test(san) && /^(Entwickelt|Nimmt|Schlägt|Tauscht)/.test(text)) wrong.push(`${c.id}/${l.id} ${san}: ${text}`)
    })
    expect(wrong).toEqual([])
  })
  it('kennt für jedes Variantenende die Bewertung, und keine empfiehlt eine verlorene Stellung', () => {
    const ids = all.flatMap((c) => c.lines.map((l) => ({ id: `${c.id}/${l.id}`, side: c.side })))
    expect(Object.keys(judged.lines).sort()).toEqual(ids.map((x) => x.id).sort())
    for (const x of ids) expect(judged.lines[x.id] * (x.side === 'w' ? 1 : -1), x.id).toBeGreaterThan(-3)
  })
  it('hat zum Einschätzen nur spielbare Stellungen mit einem legalen besten Zug', () => {
    expect(judged.positions.length).toBeGreaterThan(200)
    for (const [fen, , source, uci] of judged.positions) { expect(source).toBeTruthy(); expect(new Chess(fen).moves({ verbose: true }).some((m) => m.lan === uci), fen).toBe(true) }
  })
})
