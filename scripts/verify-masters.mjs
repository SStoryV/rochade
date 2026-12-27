// Prüft die Meisterpartien mit Stockfish: Wie gut ist jeder Zug, den ein Text erläutert, und wie steht es am Ende?
// Aufruf: node scripts/verify-masters.mjs [tiefe] [teil/teile]
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { MASTERS, plyOf } from '../src/content/masters.ts'
const require = createRequire(import.meta.url), depth = +(process.argv[2] || 14), [part, parts] = (process.argv[3] || '0/1').split('/').map(Number)
let cb; const sf = require('stockfish')('lite-single', (l) => cb?.(l))
const look = (fen, only) => new Promise((ok) => { let s = '', pv = ''; cb = (l) => { const m = l.match(/score (cp|mate) (-?\d+).* pv (.+)/); if (m && !/bound/.test(l)) { s = m[1] === 'mate' ? 'M' + m[2] : (m[2] / 100).toFixed(1); pv = m[3] } if (l.startsWith('bestmove')) ok({ s, pv }) }; sf.processCommand('position fen ' + fen); sf.processCommand(`go depth ${depth}${only ? ' searchmoves ' + only : ''}`) })
const san = (fen, pv, n) => { const c = new Chess(fen); return pv.split(' ').slice(0, n).map((u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san).join(' ') }
for (const [i, g] of MASTERS.entries()) {
  if (i % parts !== part) continue
  const c = new Chess(), out = [], at = new Map(Object.keys(g.notes).map((k) => [plyOf(k), k]))
  for (const [ply, m] of g.moves.split(' ').entries()) {
    const fen = c.fen(), mv = c.move(m)
    if (at.has(ply)) { const b = await look(fen), p = await look(fen, mv.from + mv.to + (mv.promotion ?? '')); out.push(`  ${at.get(ply)} ${m}: ${p.s} (${san(fen, p.pv, 7)}) | bester ${b.s} ${san(fen, b.pv, 1)}`) }
  }
  const e = c.isCheckmate() ? { s: 'matt', pv: '' } : await look(c.fen()); console.log(`${g.id}\n${out.join('\n')}\n  Ende ${c.turn() === g.hero ? 'Held' : 'Gegner'} am Zug: ${e.s} ${e.pv && san(c.fen(), e.pv, 7)}`)
}
process.exit(0)
