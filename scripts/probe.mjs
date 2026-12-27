// Entwicklerwerkzeug: bewertet jede Stellung einer Zugfolge. Aufruf: node scripts/probe.mjs [tiefe] < zeilen
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const depth = +(process.argv[2] || 14), from = +(process.argv[3] || 0)
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l))
sf.processCommand('uci'); sf.processCommand('setoption name MultiPV value 3'); sf.processCommand('setoption name Hash value 64')
function ev(fen) {
  return new Promise((res) => {
    const c = new Chess(fen); if (c.isGameOver()) return res(c.isCheckmate() ? '#' : 'remis')
    const L = []
    cb = (l) => {
      const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
      if (m && !/bound/.test(l)) { const s = +m[3] * (c.turn() === 'w' ? 1 : -1); L[m[1] - 1] = [m[2] === 'cp' ? (s / 100).toFixed(1) : 'M' + s, m[4]] }
      if (l.startsWith('bestmove')) res(L.map(([s, pv], i) => { const d = new Chess(fen); const o = []; for (const u of pv.split(' ').slice(0, i ? 1 : 5)) { try { o.push(d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san) } catch { break } } return s + ' ' + o.join(' ') }).join(' | '))
    }
    sf.processCommand('position fen ' + fen); sf.processCommand('go depth ' + depth)
  })
}
for (const line of readFileSync(0, 'utf8').split('\n').filter((l) => l.trim())) {
  const [mv, f] = line.split('@'); const c = new Chess(); let i = 0
  console.log('== ' + mv.trim())
  const ms = mv.replace(/\d+\.+/g, ' ').trim().split(/\s+/), start = f ? +f : from
  try { for (const m of ms) { c.move(m); i++; if (i >= start || i === ms.length) console.log(`${Math.ceil(i / 2)}${i % 2 ? '.' : '...'}${m}  ${await ev(c.fen())}`) } } catch (e) { console.log('ILLEGAL', i, e.message) }
}
sf.terminate(); process.exit(0)
