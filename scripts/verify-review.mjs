// Prüft das Game Review mit echtem Stockfish: Jede Behauptung über Motive wird unabhängig nachgespielt und alle Texte lassen sich lesen.
// Aufruf: node scripts/verify-review.mjs [tiefe] [--only=name,name] [--me=w|b] [--still] [--save=datei]
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { parseInfo } from '../src/chess/uci.ts'
import { pack, reviewGame, unpack } from '../src/chess/review.ts'
import { insight, tasksOf } from '../src/chess/insight.ts'
import { openingReview } from '../src/chess/opening.ts'
import { isKey } from '../src/chess/tutor.ts'
import { chance, VERDICT } from '../src/chess/classify.ts'
import { materialOf } from '../src/chess/describe.ts'
import { epd } from '../src/chess/course.ts'
const require = createRequire(import.meta.url), arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1], depth = +(process.argv[2] || 12), only = arg('only')?.split(','), still = process.argv.includes('--still')
let cb = () => {}
const sf = require('stockfish')('lite-single', (l) => cb(l)); for (const x of ['uci', 'setoption name Hash value 64', 'setoption name MultiPV value 3']) sf.processCommand(x)
const probe = (fen, effort) => new Promise((res) => {
  const lines = []
  cb = (l) => { const i = parseInfo(l, fen.split(' ')[1]); if (i) lines[i.idx] = i.line; else if (l.startsWith('bestmove')) res({ lines: lines.filter(Boolean), best: l.split(' ')[1] }) }
  sf.processCommand('position fen ' + fen); sf.processCommand('go depth ' + (depth + (effort > 1 ? 3 : 0)))
})
const eco = JSON.parse(readFileSync(new URL('../public/data/eco.json', import.meta.url), 'utf8')), saved = {}
let bad = 0, claims = 0
const fail = (t) => { bad++; console.log('NEIN ' + t) }
/** Unabhängige Gegenprobe: Stockfish muss den Zug halten, und das genannte Motiv muss auf dem Brett stehen. */
async function check(where, fen, uci, m) {
  claims++
  const c = new Chess(fen), us = c.turn(), a = await probe(fen, 3), mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }), b = await probe(c.fen(), 3)
  const top = chance(a.lines[0], us), now = c.isCheckmate() ? 100 : chance(b.lines[0], us)
  if (top - now > 6) fail(`${where}: ${mv.san} verliert bei der Gegenprobe ${(top - now).toFixed(1)} %`)
  if (m.mate !== undefined && !c.isCheckmate() && !(b.lines[0].mate !== undefined && (b.lines[0].mate > 0) === (us === 'w'))) fail(`${where}: Matt nach ${mv.san} nicht bestätigt`)
  for (const t of m.targets) { const p = (m.id === 'zwischenzug' || m.id === 'ungedeckt' ? new Chess(fen) : c).get(t.sq); if (!p || p.type !== t.type || (p.color === us) !== (m.id === 'opfer')) fail(`${where}: ${m.id} nennt ${t.type} auf ${t.sq}, dort steht ${p ? p.color + p.type : 'nichts'}`) }
  if (m.mate === undefined && m.gain < 2) fail(`${where}: ${m.id} ohne Gewinn`)
}
for (const g of JSON.parse(readFileSync(new URL('./ratings-games.json', import.meta.url), 'utf8'))) {
  if (only && !only.includes(g.id)) continue
  const c = new Chess(g.fen), fens = [c.fen()], ucis = []; for (const s of g.moves.split(' ')) { const m = c.move(s); ucis.push(m.from + m.to + (m.promotion ?? '')); fens.push(c.fen()) }
  const raw = await reviewGame(fens, ucis, probe, (f) => !!eco.positions[epd(f)]), rows = pack(raw), r = unpack(rows, fens, ucis); saved[g.id] = { ucis, rows }
  if (!r?.rich) { fail(g.id + ': Speicherform nicht lesbar'); continue }
  const me = arg('me') ?? 'w', ins = insight(r, me, 'neu'), no = (i) => Math.floor(i / 2) + 1 + (i % 2 ? '...' : '.')
  console.log(`\n==== ${g.title}. Speicher ${JSON.stringify(rows).length} Zeichen bei ${ucis.length} Halbzügen`)
  for (const m of r.moves) {
    const l = ins.lessons[m.ply]; if (!still && isKey(m)) { console.log(`\n-- ${no(m.ply)}${m.san} [${VERDICT[m.verdict].label}] ${l.short}`); for (const p of l.parts) console.log(`   ${p.title}: ${p.text}`); if (l.concept) console.log('   > ' + l.concept.title + ': ' + l.concept.steps.join(' | ')) }
    else if (!still) console.log(`${no(m.ply)}${m.san} [${VERDICT[m.verdict].label}] ${l.short}`)
    const next = fens[m.ply + 1]
    if (l.missed) await check(`${g.id} ${no(m.ply)}${m.san} verpasst`, m.fen, m.bestUci, l.missed)
    if (l.punish) await check(`${g.id} ${no(m.ply)}${m.san} Antwort`, next, m.afterLine[0], l.punish)
  }
  if (still) continue
  console.log('\nWendepunkt', ins.turning && no(ins.turning.ply) + ins.turning.san, '| stark', ins.best, '| schwach', ins.worst)
  console.log('Verpasst:', ins.missed.map((x) => `${no(x.r.ply)}${x.r.san} ${x.kind}: ${x.title} mit ${x.r.bestSan}`)); console.log('Training:', ins.train.map((x) => x.title + ' -> ' + x.href)); console.log('Aufgaben:', tasksOf(r, me).map((t) => `${t.played}/${t.expected} ${t.verdict} ${t.pattern} ${t.phase}`))
  const o = openingReview(eco, fens, ucis, r.moves, me, []); console.log('Eröffnung:', o && { ...o, left: o.left && no(o.left.ply) + o.left.san })
}
if (arg('save')) writeFileSync(arg('save'), JSON.stringify(saved))
console.log(bad ? `\n${bad} Beanstandungen bei ${claims} Motiven` : `\nAlle ${claims} Motive bestätigt`); process.exit(bad ? 1 : 0)
