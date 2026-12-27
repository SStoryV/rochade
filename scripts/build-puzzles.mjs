// Wählt aus der offenen Lichess-Aufgabendatenbank (CC0) eine ausgewogene Sammlung und schreibt public/data/puzzles.json.
// Aufruf: node scripts/build-puzzles.mjs - < lichess_db_puzzle.csv (vorher mit zstd entpacken)
import { createReadStream, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'
const THEMES = ['fork', 'pin', 'skewer', 'discoveredAttack', 'discoveredCheck', 'doubleCheck', 'intermezzo', 'deflection', 'attraction', 'capturingDefender', 'backRankMate', 'smotheredMate', 'mateIn1', 'mateIn2', 'mateIn3', 'sacrifice', 'kingsideAttack', 'exposedKing', 'queensideAttack', 'hangingPiece', 'promotion', 'underPromotion', 'advancedPawn', 'defensiveMove', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'opening', 'middlegame']
const EDGES = [0, 1000, 1300, 1700, 2100, 9999], PER = 170, KEEP = 260
const file = process.argv[2]; if (!file) { console.error('Datei fehlt'); process.exit(1) }
const rl = createInterface({ input: file === '-' ? process.stdin : createReadStream(file) })
const bins = new Map(), seen = new Map()
let rows = 0
for await (const l of rl) {
  const [id, fen, moves, rating, dev, pop, plays, themes] = l.split(',')
  if (id === 'PuzzleId') continue
  rows++
  if (+dev > 95 || +pop < 88 || +plays < 500) continue
  const r = +rating, b = EDGES.findIndex((e) => r < e) - 1, ts = themes.split(' ')
  for (const t of ts) {
    const i = THEMES.indexOf(t); if (i < 0) continue
    const k = i * 10 + b, n = (seen.get(k) ?? 0) + 1; seen.set(k, n)
    const a = bins.get(k) ?? bins.set(k, []).get(k), e = [id, fen, moves, r, ts]
    if (a.length < KEEP) a.push(e)
    else { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const j = h % n; if (j < KEEP) a[j] = e } // Reservoir-Auswahl mit festem Zufall
  }
}
const out = new Map(); let bad = 0
for (const [k, a] of [...bins].sort((x, y) => x[1].length - y[1].length)) {
  let n = [...out.values()].filter((p) => p[4].includes(Math.floor(k / 10)) && EDGES.findIndex((e) => p[3] < e) - 1 === k % 10).length
  for (const [id, fen, moves, r, ts] of a) {
    if (n >= PER) break
    if (out.has(id)) continue
    try {
      const c = new Chess(fen), m = moves.split(' '); if (m.length % 2) throw 0
      for (const u of m) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      if (ts.includes('mate') && !c.isCheckmate()) throw 0
    } catch { bad++; continue }
    out.set(id, [id, fen, moves, r, ts.map((t) => THEMES.indexOf(t)).filter((i) => i >= 0)]); n++
  }
}
const puzzles = [...out.values()].sort((a, b) => a[3] - b[3])
writeFileSync(new URL('../public/data/puzzles.json', import.meta.url), JSON.stringify({ source: 'Aufgaben aus der offenen Lichess-Datenbank (CC0).', themes: THEMES, puzzles }))
console.log(`${rows} gelesen, ${puzzles.length} gewählt, ${bad} verworfen`)
for (const [i, t] of THEMES.entries()) console.log(t.padEnd(18), [0, 1, 2, 3, 4].map((b) => String(puzzles.filter((p) => p[4].includes(i) && p[3] >= EDGES[b] && p[3] < EDGES[b + 1]).length).padStart(5)).join(''))
