import { Chess, type Color, type Square } from 'chess.js'
import { chance, type Score } from './classify.ts'
import { materialOf } from './describe.ts'
import { parts } from './exchange.ts'
import { phaseOf } from './review.ts'

export type PlanId = 'rochade' | 'rochaderecht' | 'koenigsschutz' | 'entwicklung' | 'doppelzug' | 'dame' | 'zentrum' | 'bauernstruktur' | 'freibauer' | 'abtausch' | 'koenigsaktiv' | 'linie' | 'aktivitaet'
export interface Plan { id: PlanId; text: string }
const HOME: Record<Color, string[]> = { w: ['b1', 'g1', 'c1', 'f1'], b: ['b8', 'g8', 'c8', 'f8'] }
const FILES = 'abcdefgh'
/** Springer und Läufer, die noch auf ihrem Ausgangsfeld stehen. */
export const undeveloped = (fen: string, side: Color) => { const c = new Chess(fen); return HOME[side].filter((q) => { const p = c.get(q as Square); return p?.color === side && p.type === ('bg'.includes(q[0]) ? 'n' : 'b') }) }
export const castled = (fen: string, side: Color) => { const k = new Chess(fen).findPiece({ type: 'k', color: side })[0]; return !!k && k[1] === (side === 'w' ? '1' : '8') && 'abcgh'.includes(k[0]) }
export const mayCastle = (fen: string, side: Color) => (side === 'w' ? /[KQ]/ : /[kq]/).test(fen.split(' ')[2])
function pawns(fen: string, side: Color) { const c = new Chess(fen), out: string[] = []; for (const row of c.board()) for (const p of row) if (p?.type === 'p' && p.color === side) out.push(p.square); return out }
const weak = (fen: string, side: Color) => { const p = pawns(fen, side), n = [...FILES].map((f) => p.filter((q) => q[0] === f).length); return { doubled: n.reduce((a, x) => a + Math.max(0, x - 1), 0), isolated: n.reduce((a, x, i) => a + (x && !n[i - 1] && !n[i + 1] ? x : 0), 0) } }
export const passed = (fen: string, side: Color) => { const foe = pawns(fen, side === 'w' ? 'b' : 'w'); return pawns(fen, side).filter((q) => !foe.some((x) => Math.abs(x.charCodeAt(0) - q.charCodeAt(0)) <= 1 && (side === 'w' ? +x[1] > +q[1] : +x[1] < +q[1]))) }
const targets = (fen: string, from: string) => new Chess(fen).moves({ square: from as Square }).length

/** Was macht der gespielte Zug strategisch falsch? Alles hier ist direkt aus der Stellung ablesbar. */
export function flaws(fen: string, uci: string, ply: number, before: string[] = []): Plan[] {
  const c = new Chess(fen), me = c.turn(), m = c.move(parts(uci)), next = c.fen(), out: Plan[] = [], phase = phaseOf(fen, ply), early = ply < 24 && phase !== 'endspiel'
  const k = c.findPiece({ type: 'k', color: me })[0]
  if (early && mayCastle(fen, me) && !mayCastle(next, me) && !m.isKingsideCastle() && !m.isQueensideCastle()) out.push({ id: 'rochaderecht', text: `Nach diesem Zug ist die Rochade nicht mehr möglich. Der König bleibt länger in der Mitte, wo Linien schnell aufgehen.` })
  if (phase !== 'endspiel' && m.piece === 'p' && !m.captured && castled(fen, me) && Math.abs(m.from.charCodeAt(0) - k.charCodeAt(0)) <= 1 && m.from[1] === (me === 'w' ? '2' : '7')) out.push({ id: 'koenigsschutz', text: `Der Bauer auf ${m.from} hat den rochierten König geschützt. Nach dem Vorrücken entstehen Löcher, durch die Figuren an den König kommen.` })
  const undev = undeveloped(fen, me)
  if (early && m.piece !== 'p' && m.piece !== 'k' && !m.captured && !HOME[me].includes(m.from) && undev.length >= 2 && before.some((u) => u.slice(2, 4) === m.from)) out.push({ id: 'doppelzug', text: `Dieselbe Figur zieht noch einmal, während ${undev.length} Springer oder Läufer noch auf ihrem Startfeld stehen.` })
  if (ply < 14 && m.piece === 'q' && !m.captured && undev.length >= 3) out.push({ id: 'dame', text: `Die Dame kommt sehr früh heraus. Leichtfiguren können sie angreifen und gewinnen dabei Zeit.` })
  const a = weak(fen, me), b = weak(next, me)
  if (m.piece === 'p' && (b.doubled > a.doubled || b.isolated > a.isolated)) out.push({ id: 'bauernstruktur', text: b.isolated > a.isolated ? 'Danach steht ein Bauer ohne Nachbarbauern da. Er kann nicht mehr von einem anderen Bauern gedeckt werden.' : 'Danach stehen zwei Bauern hintereinander auf einer Linie. Sie können sich nicht gegenseitig decken.' })
  if (m.captured && m.captured !== 'p' && m.piece !== 'p') { const bal = materialOf(fen) * (me === 'w' ? 1 : -1); if (bal <= -3) out.push({ id: 'abtausch', text: 'Wer weniger Material hat, sollte Figuren behalten. Jeder Tausch bringt den Gegner dem gewonnenen Endspiel näher.' }) }
  return out
}
/** Was hätte der bessere Zug gebracht? */
export function plans(fen: string, uci: string, ply: number): Plan[] {
  const c = new Chess(fen), me = c.turn(), m = c.move(parts(uci)), next = c.fen(), out: Plan[] = [], phase = phaseOf(fen, ply), early = ply < 24 && phase !== 'endspiel'
  if (m.isKingsideCastle() || m.isQueensideCastle()) out.push({ id: 'rochade', text: 'Die Rochade bringt den König aus der Mitte und zugleich einen Turm ins Spiel.' })
  if (early && HOME[me].includes(m.from) && (m.piece === 'n' || m.piece === 'b')) out.push({ id: 'entwicklung', text: `Eine neue Figur kommt ins Spiel. In der Eröffnung zählt jede Figur, die früh mitarbeitet.` })
  if (early && m.piece === 'p' && !m.captured && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(m.to)) out.push({ id: 'zentrum', text: `Der Bauer kämpft um das Zentrum. Wer dort Platz hat, bringt seine Figuren leichter auf gute Felder.` })
  if (m.piece === 'p' && passed(next, me).includes(m.to as Square)) out.push({ id: 'freibauer', text: `Der Bauer auf ${m.to} ist ein Freibauer: Kein gegnerischer Bauer kann ihn mehr aufhalten. Je weiter er kommt, desto mehr Figuren bindet er.` })
  if (phase === 'endspiel' && m.piece === 'k') out.push({ id: 'koenigsaktiv', text: 'Im Endspiel ist der König eine starke Figur. Hier rückt er näher ans Geschehen.' })
  if (m.piece === 'r' && m.from[0] !== m.to[0] && !pawns(fen, me).some((q) => q[0] === m.to[0])) out.push({ id: 'linie', text: `Der Turm kommt auf die ${m.to[0]}-Linie, auf der kein eigener Bauer steht. Dort hat er freie Bahn.` })
  if (m.captured && m.captured !== 'p' && m.piece !== 'p' && materialOf(fen) * (me === 'w' ? 1 : -1) >= 3) out.push({ id: 'abtausch', text: 'Wer mehr Material hat, tauscht gern Figuren. Mit jedem Tausch wiegt der Vorsprung schwerer.' })
  if (!out.length && 'nbrq'.includes(m.piece)) {
    const f = next.split(' '); f[1] = me; f[3] = '-'
    try { const old = targets(fen, m.from), now = targets(f.join(' '), m.to); if (now >= old + 3) out.push({ id: 'aktivitaet', text: `Die Figur hat auf ${m.to} ${now} mögliche Züge statt ${old}. Aktive Figuren finden öfter Taktik.` }) } catch { /* Im Schach lässt sich die Zählung nicht vergleichen. */ }
  }
  return out
}

const STAND = [[4, 'ausgeglichen'], [15, 'etwas besser'], [30, 'klar besser']] as const
/** Bewertung in Worten, aus Sicht der genannten Seite. */
export function standing(s: Score, me: Color | undefined, name: (c: Color) => string): string {
  const w = chance(s, 'w'), d = Math.abs(w - 50), lead: Color = w > 50 ? 'w' : 'b', you = lead === me, verb = you ? 'stehst' : 'steht'
  if (s.mate !== undefined) return Math.abs(s.mate) < 1 ? 'Die Partie ist durch Matt entschieden' : `${name(lead)} setzt in ${Math.abs(s.mate) === 1 ? 'einem Zug' : `${Math.abs(s.mate)} Zügen`} matt`
  const word = STAND.find(([n]) => d < n)?.[1]
  return word === 'ausgeglichen' ? 'Die Stellung ist ausgeglichen' : `${name(lead)} ${verb} ${word ?? 'auf Gewinn'}`
}
