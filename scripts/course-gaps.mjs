// Sucht häufige Gegnerzüge, auf die ein Kurs keine Antwort hat. Aufruf: node scripts/course-gaps.mjs [mindestanteil in %] [mindestpartien]
import { readdirSync, readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { epd, parseCourse } from '../src/chess/course.ts'
import { bookOf, stem } from '../src/chess/praxis.ts'
const min = +(process.argv[2] || 20) / 100, games = +(process.argv[3] || 150), dir = new URL('../content/courses/', import.meta.url)
const ex = JSON.parse(readFileSync(new URL('../public/data/explorer.json', import.meta.url), 'utf8')).positions
for (const f of readdirSync(dir)) {
  const c = parseCourse(readFileSync(new URL(f, dir), 'utf8')), book = bookOf(c), from = stem(c).length, seen = new Set()
  for (const l of c.lines) for (let i = from; i < l.sans.length; i++) {
    const k = epd(l.fens[i]); if ((l.fens[i].split(' ')[1] === c.side) || seen.has(k)) continue; seen.add(k)
    const rows = ex[k] ?? [], n = (r) => r[1] + r[2] + r[3], total = rows.reduce((a, r) => a + n(r), 0); if (total < games) continue
    for (const r of rows) {
      if (n(r) / total < min || book.get(k)?.some((x) => x.san === r[0])) continue
      const g = new Chess(l.fens[i]); g.move(r[0]); if (!book.has(epd(g.fen()))) console.log(`${c.id}: nach ${l.sans.slice(0, i).join(' ') || 'Beginn'} fehlt ${r[0]} (${Math.round((n(r) / total) * 100)} % von ${total})`)
    }
  }
}
