// Prüft alle Kurslinien mit Stockfish und meldet Zugverluste. Aufruf: node scripts/verify-engine.mjs [tiefe] [teil/teile] [--full]
import { createRequire } from 'node:module'
import { readdirSync, readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { parseCourse } from '../src/chess/course.ts'
const require = createRequire(import.meta.url)
const depth = +(process.argv[2] || 13), [part, parts] = (process.argv[3] || '0/1').split('/').map(Number), full = process.argv.includes('--full')
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')
const dir = new URL('../content/courses/', import.meta.url)
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l))
sf.processCommand('uci'); sf.processCommand('setoption name Hash value 64')
const cache = new Map()
async function ev(fen) {
  if (cache.has(fen)) return cache.get(fen)
  const c = new Chess(fen); let r
  if (c.isCheckmate()) r = { v: c.turn() === 'w' ? -100 : 100, best: '#' }
  else if (c.isGameOver()) r = { v: 0, best: '=' }
  else r = await new Promise((res) => {
    let v = 0
    cb = (l) => {
      const m = l.match(/ score (cp|mate) (-?\d+)/)
      if (m && !/bound/.test(l)) v = (m[1] === 'cp' ? +m[2] / 100 : Math.sign(+m[2]) * (100 - Math.abs(+m[2]))) * (c.turn() === 'w' ? 1 : -1)
      if (l.startsWith('bestmove')) { const u = l.split(' ')[1]; res({ v, best: c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san }) }
    }
    sf.processCommand('position fen ' + fen); sf.processCommand('go depth ' + depth)
  })
  cache.set(fen, r); return r
}
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).filter((f, i) => only ? only.includes(f.slice(0, -3)) : i % parts === part)
for (const f of files) {
  let course; try { course = parseCourse(readFileSync(new URL(f, dir), 'utf8')) } catch (e) { console.log('!! ' + f + ': ' + e.message); continue }
  const seen = new Set()
  for (const l of course.lines) {
    const out = []; let p = await ev(l.fens[0])
    for (let i = 0; i < l.sans.length; i++) {
      const e = await ev(l.fens[i + 1]), white = i % 2 === 0, loss = white ? p.v - e.v : e.v - p.v, key = l.fens[i + 1]
      const no = white ? i / 2 + 1 + '.' : (i + 1) / 2 + '...'
      if (full ? i > 5 : loss > 0.8 && !seen.has(key)) out.push(`${no}${l.sans[i]}[${e.v.toFixed(1)}${loss > 0.8 ? ' !!best ' + p.best : ''}]`)
      seen.add(key); p = e
    }
    console.log(`${course.id}/${l.name} (${l.kind}) end ${p.v.toFixed(1)}: ${out.join(' ')}`)
    for (const w of l.wrong) {
      const c = new Chess(w.fen); c.move(w.san); const b = await ev(w.fen), e = await ev(c.fen())
      console.log(`   ?${Math.floor(w.ply / 2) + 1}${w.ply % 2 ? '...' : '.'}${w.san} ${b.v.toFixed(1)}->${e.v.toFixed(1)} best ${b.best} reply ${e.best}`)
    }
  }
}
sf.terminate(); process.exit(0)
