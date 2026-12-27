// Prüft jede Lektionsübung mit Stockfish: Lösung und gleichwertige Züge dürfen gegenüber dem besten Zug kaum verlieren.
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { LESSONS } from '../src/content/lessons.ts'
const require = createRequire(import.meta.url)
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l))
sf.processCommand('uci')
const ev = (fen) => { const c = new Chess(fen); if (c.isCheckmate()) return [-1000, '#']; if (c.isGameOver()) return [0, '=']; return new Promise((res) => { let v = 0; cb = (l) => { const m = l.match(/ score (cp|mate) (-?\d+)/); if (m && !/bound/.test(l)) v = m[1] === 'cp' ? +m[2] / 100 : Math.sign(+m[2]) * (1000 - Math.abs(+m[2])); if (l.startsWith('bestmove')) res([v, l.split(' ')[1]]) }; sf.processCommand('position fen ' + fen); sf.processCommand('go depth 16') }) }
for (const l of LESSONS) for (const s of l.steps) {
  if (s.fen) { try { new Chess(s.fen) } catch (e) { console.log('!! FEN', l.id, s.title, e.message); continue } }
  if (s.type === 'play') console.log(`${l.id}/${s.title} play ${s.goal}: ${(await ev(s.fen)).join(' ')}`)
  if (s.type !== 'exercise') continue
  const c = new Chess(s.fen); let out = []
  for (let i = 0; i < s.line.length; i++) {
    const [v, b] = await ev(c.fen())
    if (i === 0) for (const a of s.accept ?? []) { const d = new Chess(c.fen()); d.move(a); out.push(`alt ${a} ${v}->${-(await ev(d.fen()))[0]}`) }
    c.move(s.line[i]); const [w] = await ev(c.fen()); out.push(`${s.line[i]} ${v}->${-w}${v + w > 0.4 ? ' !!' + b : ''}`)
  }
  console.log(`${l.id}/${s.title}: ${out.join(', ')}`)
}
sf.terminate(); process.exit(0)
