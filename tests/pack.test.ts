import { Chess } from 'chess.js'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCourse } from '../src/chess/course.ts'
import { pack, replay, unpack } from '../src/chess/pack.ts'
import { courses } from '../src/data.ts'

const dir = new URL('../content/courses/', import.meta.url), files = readdirSync(dir)

describe('Gepackte Kurse', () => {
  it('sind nach dem Auspacken Zeichen für Zeichen gleich', () => {
    for (const f of files) { const c = parseCourse(readFileSync(new URL(f, dir), 'utf8')); expect(unpack(JSON.parse(JSON.stringify(pack(c)))), f).toEqual(c) }
  })
  it('kommen vollständig in der App an', () => {
    const own = courses(); expect(own.length).toBe(files.length)
    for (const f of files) { const c = parseCourse(readFileSync(new URL(f, dir), 'utf8')); expect(own.find((x) => x.id === c.id), f).toEqual(c) }
  })
  it('replay stimmt in 60 zufälligen Partien mit chess.js überein, samt en passant, Rochade und Umwandlung', () => {
    let seed = 7, castled = 0, promoted = 0, passed = 0; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    for (let g = 0; g < 60; g++) {
      const c = new Chess(), ucis: string[] = [], fens = [c.fen()], ep: Record<number, string> = {}
      while (ucis.length < 140) {
        const ms = c.moves(), sq = c.fen().split(' ')[3], rare = ms.filter((m) => /^O-O|=/.test(m) || (sq !== '-' && m.includes('x' + sq) && /^[a-h]/.test(m))); if (!ms.length || c.isDraw()) break
        const from = rare.length && rnd() < .8 ? rare : ms, m = c.move(from[Math.floor(rnd() * from.length)])
        castled += +(m.isKingsideCastle() || m.isQueensideCastle()); promoted += +!!m.promotion; passed += +m.isEnPassant()
        ucis.push(m.from + m.to + (m.promotion ?? '')); const f = c.fen(), e = f.split(' ')[3]; fens.push(f); if (e !== '-') ep[ucis.length] = e
      }
      expect(replay(ucis, ep)).toEqual(fens)
    }
    expect(Math.min(castled, promoted, passed)).toBeGreaterThan(10)
  })
})
