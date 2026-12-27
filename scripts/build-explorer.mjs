// Zählt Eröffnungszüge aus einer Lichess-Monatsdatei (CC0) und schreibt public/data/explorer.json.
// Aufruf: node scripts/build-explorer.mjs - "Dezember 2013" 20 < Monatsdatei.pgn (vorher mit zstd entpacken)
import { createReadStream, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'
const [file, label, minArg] = process.argv.slice(2), MIN = +(minArg ?? 10), PLIES = 24
if (!file || !label) { console.error('Datei und Zeitraum fehlen'); process.exit(1) }
// Erst als Zugbaum ohne Regelprüfung zählen, danach nur häufige Zweige mit chess.js nachspielen.
const root = { n: [0, 0, 0], k: new Map() }
const rl = createInterface({ input: file === '-' ? process.stdin : createReadStream(file) })
let games = 0
for await (const l of rl) {
  if (!l.startsWith('1. ')) continue
  const r = l.endsWith('1-0') ? 0 : l.endsWith('1/2-1/2') ? 1 : l.endsWith('0-1') ? 2 : -1
  if (r < 0) continue
  games++; let x = root, i = 0; x.n[r]++
  for (const t of l.replace(/\{[^}]*\}/g, '').split(/\s+/)) {
    if (/^(\d+\.+|1-0|0-1|1\/2-1\/2|\*|)$/.test(t)) continue
    if (i++ >= PLIES) break
    const s = t.replace(/[!?]+$/, ''); let y = x.k.get(s); if (!y) x.k.set(s, (y = { n: [0, 0, 0], k: new Map() })); y.n[r]++; x = y
  }
}
const pos = new Map(), epd = (c) => c.fen().split(' ').slice(0, 4).join(' ')
const walk = (x, c) => { const e = epd(c); let m = pos.get(e); if (!m) pos.set(e, (m = new Map()))
  for (const [s, y] of x.k) { const a = m.get(s) ?? m.set(s, [0, 0, 0]).get(s); for (let i = 0; i < 3; i++) a[i] += y.n[i]; if (y.n[0] + y.n[1] + y.n[2] >= 3) { c.move(s); walk(y, c); c.undo() } } }
walk(root, new Chess())
const positions = {}; let n = 0
for (const [e, m] of pos) {
  const sum = (a) => a[0] + a[1] + a[2], total = [...m.values()].reduce((x, a) => x + sum(a), 0)
  if (total < MIN) continue
  // Ältere Dateien schreiben Züge teils überbestimmt (Rfe1 statt Re1): auf die Normalform bringen und zusammenzählen.
  const c = new Chess(e + ' 0 1'), norm = new Map()
  for (const [s, a] of m) { if (sum(a) < 2) continue; let k; try { k = c.move(s).san; c.undo() } catch { continue } const t = norm.get(k); if (t) for (let i = 0; i < 3; i++) t[i] += a[i]; else norm.set(k, [...a]) }
  positions[e] = [...norm].filter(([, a]) => sum(a) >= Math.max(2, total * 0.002)).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 14).map(([s, a]) => [s, ...a]); if (!positions[e].length) delete positions[e]; else n++
}
writeFileSync(new URL('../public/data/explorer.json', import.meta.url), JSON.stringify({ games, source: `Quelle: ${games.toLocaleString('de-DE')} gewertete Lichess-Partien aus ${label}.`, positions }))
console.log(`${games} Partien, ${n} Stellungen`)
