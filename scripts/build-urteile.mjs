// Rechnet vorab, wie Stockfish das Ende jeder Kursvariante und Stellungen aus Meisterpartien bewertet: node scripts/build-urteile.mjs [zwischenspeicher.jsonl] [teil/teile]
// Ergebnis: public/data/urteile.json. Der Zwischenspeicher hält jede gerechnete Stellung fest, ein zweiter Lauf rechnet nur Neues.
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { epd, parseCourse } from '../src/chess/course.ts'
import { MASTERS } from '../src/content/masters.ts'

const DEPTH = 17, require = createRequire(import.meta.url), dir = new URL('../content/courses/', import.meta.url), cache = process.argv[2] ?? 'urteile-zwischenstand.jsonl', [part, parts] = (process.argv[3] ?? '0/1').split('/').map(Number)
const known = new Map(); if (existsSync(cache)) for (const l of readFileSync(cache, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); known.set(x.k, x) }
let cb = () => {}; const sf = require('stockfish')('lite-single', (l) => cb(l)); sf.processCommand('uci'); sf.processCommand('setoption name Hash value 64')
/** v in Bauern aus Sicht von Weiß, ±100 für Matt. */
async function judge(fen) {
  const k = epd(fen); if (known.has(k)) return known.get(k)
  const c = new Chess(fen), s = c.turn() === 'w' ? 1 : -1, x = { k, v: 0, b: '' }
  if (c.isCheckmate()) x.v = -100 * s
  else if (!c.isGameOver()) await new Promise((done) => {
    cb = (l) => { const m = l.match(/ score (cp|mate) (-?\d+).* pv (\S+)/); if (m && !/bound/.test(l)) { x.v = m[1] === 'cp' ? (m[2] * s) / 100 : Math.sign(m[2]) * s * 100; x.b = m[3] } if (l.startsWith('bestmove')) done() }
    sf.processCommand('position fen ' + fen); sf.processCommand('go depth ' + DEPTH)
  })
  known.set(k, x); appendFileSync(cache, JSON.stringify(x) + '\n'); return x
}
const lines = {}, pool = new Map(), clear = (v) => { const a = Math.abs(v); return a <= 0.3 || (a >= 0.8 && a <= 1.6) || (a >= 2.5 && a < 100) }
/** Mitten in einem Abtausch lässt sich nichts einschätzen. Der beste Zug muss deshalb ruhig sein. */
const quiet = (fen, uci) => { const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return !m.captured && !m.promotion && !/[+#]/.test(m.san) }
const jobs = []
for (const f of readdirSync(dir).sort()) { const c = parseCourse(readFileSync(new URL(f, dir), 'utf8')); for (const l of c.lines) jobs.push({ fen: l.fens.at(-1), id: `${c.id}/${l.id}`, source: `${c.title.replace(/ \(.*/, '')}: ${l.name}` }) }
for (const m of MASTERS) { const g = new Chess(), sans = m.moves.split(' '); sans.forEach((s, i) => { g.move(s); if (i >= 19 && i < sans.length - 2 && i % 4 === 3) jobs.push({ fen: g.fen(), source: `${m.white} gegen ${m.black}, ${m.year}` }) }) }
for (const [i, j] of jobs.entries()) {
  if (i % parts !== part) continue
  const x = await judge(j.fen); if (j.id) lines[j.id] = Math.round(x.v * 10) / 10
  if (x.b && clear(x.v) && !new Chess(j.fen).isCheck() && quiet(j.fen, x.b)) pool.set(x.k, [j.fen, Math.round(x.v * 100) / 100, j.source, x.b])
}
if (parts === 1) { writeFileSync(new URL('../public/data/urteile.json', import.meta.url), JSON.stringify({ source: `Stockfish 19, Tiefe ${DEPTH}`, lines, positions: [...pool.values()] })); console.log(`${Object.keys(lines).length} Varianten, ${pool.size} Stellungen zum Einschätzen`) }
process.exit()
