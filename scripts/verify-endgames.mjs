// Lässt Stockfish jede Trainingsstellung gegen sich selbst ausspielen und vergleicht das Ergebnis mit dem Ziel. Aufruf: node scripts/verify-endgames.mjs [ms je Zug] [Kennung ...]
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { ENDGAMES } from '../src/content/endgames.ts'
const require = createRequire(import.meta.url), ms = +(process.argv[2] || 200), only = process.argv.slice(3)
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l)); sf.processCommand('uci'); sf.processCommand('setoption name Hash value 64')
const think = (fen, moves) => new Promise((res) => { let v = 0; cb = (l) => { const m = l.match(/ score (cp|mate) (-?\d+)/); if (m && !/bound/.test(l)) v = m[1] === 'cp' ? +m[2] / 100 : Math.sign(+m[2]) * 99; if (l.startsWith('bestmove')) res([v, l.split(' ')[1]]) }; sf.processCommand(`position fen ${fen} moves ${moves.join(' ')}`); sf.processCommand('go movetime ' + ms) })
let bad = 0
for (const e of ENDGAMES) {
  if (only.length && !only.includes(e.id)) continue
  const c = new Chess(e.fen), side = c.turn(), moves = []; let first = null
  while (!c.isGameOver() && moves.length < 320) { const [v, m] = await think(e.fen, moves); first ??= v; c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); moves.push(m) }
  const r = c.isCheckmate() ? (c.turn() === side ? 'loss' : 'win') : c.isGameOver() ? 'draw' : 'offen', ok = r === e.goal; if (!ok) bad++
  console.log(ok ? 'ok ' : '!! ', e.id, 'Ziel', e.goal, 'Ergebnis', r, 'nach', Math.ceil(moves.length / 2), 'Zügen, erste Bewertung', first)
}
sf.terminate(); process.exit(bad ? 1 : 0)
