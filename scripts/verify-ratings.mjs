// Bewertet bekannte Partien mit dem Zugklassifizierer der App und echtem Stockfish.
// Aufruf: node scripts/verify-ratings.mjs [tiefe] [--only=name,name] [--full]
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { parseInfo } from '../src/chess/uci.ts'
import { reviewGame } from '../src/chess/review.ts'
import { explainMove } from '../src/chess/explain.ts'
import { fmtScore, VERDICT } from '../src/chess/classify.ts'
import { epd } from '../src/chess/course.ts'
const require = createRequire(import.meta.url), depth = +(process.argv[2] || 13), full = process.argv.includes('--full'), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l))
sf.processCommand('uci'); sf.processCommand('setoption name Hash value 64'); sf.processCommand('setoption name MultiPV value 3')
const probe = (fen, effort) => new Promise((res) => {
  const lines = []
  cb = (l) => { const i = parseInfo(l, fen.split(' ')[1]); if (i) lines[i.idx] = i.line; else if (l.startsWith('bestmove')) res({ lines: lines.filter(Boolean), best: l.split(' ')[1] }) }
  sf.processCommand('position fen ' + fen); sf.processCommand('go depth ' + (depth + (effort > 1 ? 3 : 0)))
})
const eco = JSON.parse(readFileSync(new URL('../public/data/eco.json', import.meta.url), 'utf8')).positions
const GAMES = JSON.parse(readFileSync(new URL('./ratings-games.json', import.meta.url), 'utf8'))
let bad = 0
for (const g of GAMES) {
  if (only && !only.includes(g.id)) continue
  const c = new Chess(g.fen), fens = [c.fen()], ucis = []
  for (const s of g.moves.split(' ')) { const m = c.move(s); ucis.push(m.from + m.to + (m.promotion ?? '')); fens.push(c.fen()) }
  const r = await reviewGame(fens, ucis, probe, (f) => !!eco[epd(f)])
  console.log(`\n== ${g.title}: Genauigkeit ${r.accuracy.w?.toFixed(1)} / ${r.accuracy.b?.toFixed(1)}`)
  const no = (i) => Math.floor(i / 2) + 1 + (i % 2 ? '...' : '.')
  if (full) for (const m of r.moves) console.log(`${(no(m.ply) + m.san).padEnd(10)} ${VERDICT[m.verdict].label.padEnd(16)} ${m.quality.padEnd(9)} S${m.hard} ${fmtScore(m.before)} -> ${fmtScore(m.after)} (${m.loss.toFixed(1)}) best ${m.bestSan} | ${explainMove(fens[m.ply], m)}`)
  else console.log(r.moves.map((m) => `${no(m.ply)}${m.san}[${VERDICT[m.verdict].label}]`).join(' '))
  for (const [k, want] of Object.entries(g.expect ?? {})) {
    const m = r.moves.find((x) => no(x.ply) + x.san === k), ok = m && want.includes(m.verdict); if (!ok) bad++
    console.log(`${ok ? 'ok  ' : 'NEIN'} ${k}: ${m?.verdict ?? 'fehlt'}${ok ? '' : ', erwartet ' + want.join(' oder ')}`)
  }
}
console.log(bad ? `\n${bad} Erwartungen verfehlt` : '\nAlle Erwartungen erfüllt'); process.exit(bad ? 1 : 0)
