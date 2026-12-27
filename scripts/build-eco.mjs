// Baut public/data/eco.json aus der CC0-Eröffnungsliste von lichess-org/chess-openings.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { epd } from '../src/chess/course.ts'
const openings = [], positions = {}
for (const f of 'abcde') for (const row of readFileSync(new URL(`../data/eco/${f}.tsv`, import.meta.url), 'utf8').trim().split('\n').slice(1)) {
  const [eco, name, pgn] = row.split('\t'), c = new Chess(), sans = pgn.split(/\s+/).filter((t) => !/^\d+\./.test(t)), keys = []
  for (const s of sans) { c.move(s); keys.push(epd(c.fen())) }
  const id = openings.push([eco, name, sans.join(' ')]) - 1
  keys.forEach((k, i) => { const p = (positions[k] ??= [0, -1]); p[0]++; if (i === keys.length - 1 && (p[1] < 0 || openings[p[1]][2].length > pgn.length)) p[1] = id })
}
writeFileSync(new URL('../public/data/eco.json', import.meta.url), JSON.stringify({ openings, positions }))
console.log(`${openings.length} Eröffnungen, ${Object.keys(positions).length} Stellungen`)
