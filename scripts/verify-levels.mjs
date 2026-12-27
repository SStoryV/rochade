// Lässt zwei Spielstufen gegeneinander spielen und bewertet die Partien. Die stärkere Stufe muss besser abschneiden.
// Aufruf: node scripts/verify-levels.mjs l1 l6 [partien]
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { LEVELS, parseInfo, softPick } from '../src/chess/uci.ts'
import { reviewGame } from '../src/chess/review.ts'
import { VERDICT, VERDICTS } from '../src/chess/classify.ts'
const [a, b, n = '2'] = process.argv.slice(2), lv = [a, b].map((id) => LEVELS.find((l) => l.id === id))
let cb = () => {}
const sf = createRequire(import.meta.url)('stockfish')('lite-single', (l) => cb(l)), say = (x) => sf.processCommand(x)
say('uci'); say('setoption name Hash value 32')
const go = (fen, how, multipv, elo) => new Promise((res) => {
  const lines = []; say(`setoption name MultiPV value ${multipv}`); say(`setoption name UCI_LimitStrength value ${!!elo}`); if (elo) say(`setoption name UCI_Elo value ${elo}`)
  cb = (l) => { const i = parseInfo(l, fen.split(' ')[1]); if (i) lines[i.idx] = i.line; else if (l.startsWith('bestmove')) res({ lines: lines.filter(Boolean), best: l.split(' ')[1] }) }
  say('position fen ' + fen); say('go ' + how)
})
const sum = [[], []], count = [{}, {}]
for (let g = 0; g < +n; g++) {
  const c = new Chess(), fens = [c.fen()], ucis = []
  while (!c.isGameOver() && ucis.length < 80) {
    const s = (ucis.length + g) % 2, l = lv[s], turn = c.turn(), r = l.kind === 'soft' ? await go(c.fen(), 'depth ' + l.depth, Math.min(24, c.moves().length)) : await go(c.fen(), 'movetime 60', 1, l.kind === 'elo' && l.elo)
    const u = l.kind === 'soft' ? softPick(r.lines, turn, l.temp) : r.best; c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); ucis.push(u); fens.push(c.fen())
  }
  const r = await reviewGame(fens, ucis, (f, e) => go(f, 'depth ' + (e > 1 ? 13 : 10), 3), () => false)
  for (const m of r.moves) { const s = (m.ply + g) % 2; sum[s].push(m); count[s][m.verdict] = (count[s][m.verdict] ?? 0) + 1 }
}
for (const s of [0, 1]) console.log(`${lv[s].name.padEnd(15)} Verlust je Zug ${(sum[s].reduce((x, m) => x + m.loss, 0) / sum[s].length).toFixed(1)}  ` + VERDICTS.filter((v) => count[s][v]).map((v) => `${VERDICT[v].label} ${Math.round(count[s][v] / sum[s].length * 100)}%`).join(', '))
process.exit(0)
