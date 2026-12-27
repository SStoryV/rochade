import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import type { Score } from './classify.ts'
import { VALUE } from './describe.ts'
import { grabs, offer, parts, see } from './exchange.ts'

export type MotifId = 'matt' | 'gabel' | 'fesselung' | 'spiess' | 'abzug' | 'opfer' | 'zwischenzug' | 'ungedeckt' | 'angriff' | 'umwandlung' | 'material'
export interface Target { sq: string; type: PieceSymbol }
export interface Motif {
  id: MotifId
  /** Figur, die das Motiv ausführt. */
  by: Target
  /** Betroffene Figuren. Bei Fesselung und Spieß erst die vordere, dann die hintere. */
  targets: Target[]
  /** Materialgewinn am Ende der Folge in Bauerneinheiten. */
  gain: number
  /** Züge bis zum Matt, falls die Folge matt setzt. */
  mate?: number
}
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const STEPS: Record<string, [number, number][]> = { r: [[0, 1], [0, -1], [1, 0], [-1, 0]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] }
STEPS.q = [...STEPS.r, ...STEPS.b]
const shift = (sq: string, [dx, dy]: [number, number]) => { const f = sq.charCodeAt(0) + dx, r = +sq[1] + dy; return f < 97 || f > 104 || r < 1 || r > 8 ? null : String.fromCharCode(f) + r }
/** Alle Linien einer Linienfigur mit den Figuren darauf, von ihr aus gesehen. */
function rays(c: Chess, from: string) {
  const p = c.get(from as Square); if (!p || !STEPS[p.type]) return []
  return STEPS[p.type].map((d) => { const path: string[] = [], men: { sq: string; type: PieceSymbol; color: Color }[] = []; for (let s = shift(from, d); s; s = shift(s, d)) { path.push(s); const q = c.get(s as Square); if (q) men.push({ sq: s, type: q.type, color: q.color }) } return { path, men } })
}
/** Figuren von side, die vor dem eigenen König oder einer wertvolleren Figur festhängen. */
export function pinned(c: Chess, side: Color) {
  const out: { slider: Target; front: Target; back: Target }[] = []
  for (const row of c.board()) for (const p of row) if (p && p.color === other(side)) for (const { men: [a, b] } of rays(c, p.square)) if (a?.color === side && b?.color === side && a.type !== 'k' && a.type !== 'p' && (b.type === 'k' || VALUE[b.type] > VALUE[a.type])) out.push({ slider: { sq: p.square, type: p.type }, front: a, back: b })
  return out
}

/** Spielt eine Folge nach und merkt sich, welche Figur welche schlägt. */
function follow(fen: string, line: string[]) {
  const c = new Chess(fen), us = c.turn(), id = new Map<string, string>(), taken = new Map<string, string>(); let net = 0, promoted = false
  for (const row of c.board()) for (const p of row) if (p) id.set(p.square, p.square)
  const fens = [fen]
  for (const u of line) {
    let m; try { m = c.move(parts(u)) } catch { break }
    const me = id.get(m.from)!, at = m.isEnPassant() ? m.to[0] + m.from[1] : m.to, victim = m.captured ? id.get(at) : undefined, sign = m.color === us ? 1 : -1
    if (victim) { taken.set(victim, me); id.delete(at); net += sign * VALUE[m.captured!] }
    if (m.promotion) { net += sign * (VALUE[m.promotion] - 1); if (m.color === us) promoted = true }
    id.delete(m.from); id.set(m.to, me); fens.push(c.fen())
  }
  // Hängt am Ende noch etwas für den Gegner, zählt es als verloren.
  if (c.turn() !== us && !c.isGameOver()) net -= grabs(c)[0]?.gain ?? 0
  return { us, net, promoted, taken, fens, mated: c.isCheckmate() && c.turn() !== us, end: c }
}
/** Materialgewinn der Seite am Zug am Ende einer Folge. */
export const gainOf = (fen: string, line: string[]) => follow(fen, line).net

/**
 * Taktische Motive einer Engine-Folge. Gemeldet wird nur, was die Folge auch einlöst:
 * Die betroffene Figur muss darin fallen oder die Folge muss matt setzen.
 */
export function motifsOf(fen: string, line: string[], score?: Score, prev?: { fen: string; uci: string }): Motif[] {
  if (!line.length) return []
  const f = follow(fen, line), { us, taken } = f, foe = other(us), c0 = new Chess(fen), c1 = new Chess(fen); let m; try { m = c1.move(parts(line[0])) } catch { return [] }
  const mate = score?.mate !== undefined && (score.mate > 0) === (us === 'w') && score.mate !== 0 ? Math.ceil(Math.abs(score.mate)) : f.mated ? Math.ceil(line.length / 2) : undefined
  const out: Motif[] = [], by: Target = { sq: m.to, type: m.promotion ?? m.piece }, gain = f.net, big = mate !== undefined || gain >= 2
  const add = (id: MotifId, targets: Target[] = [], who = by) => { if (!out.some((x) => x.id === id)) out.push({ id, by: who, targets, gain, mate }) }
  /** Figuren stehen vor und nach dem ersten Zug auf denselben Feldern, außer der ziehenden. */
  const fell = (sq: string) => taken.has(sq)
  const loose = (t: Target) => !c1.attackers(t.sq as Square, foe).length
  if (mate !== undefined) add('matt')
  if (big) {
    const hit: Target[] = []
    for (const row of c1.board()) for (const p of row) if (p && p.color === foe && p.type !== 'p' && c1.attackers(p.square, us).includes(m.to) && (p.type === 'k' || VALUE[p.type] > VALUE[by.type] || loose({ sq: p.square, type: p.type }))) hit.push({ sq: p.square, type: p.type })
    hit.sort((a, b) => VALUE[b.type] - VALUE[a.type])
    if (hit.length > 1 && hit.some((t) => t.type !== 'k' && taken.get(t.sq) === m.from)) add('gabel', hit)
    const mine = pinned(c1, foe)
    for (const p of mine) if (fell(p.front.sq) && (p.slider.sq === m.to || c1.attackers(p.front.sq as Square, us).includes(m.to) || (p.back.type === 'k' && !!m.captured))) { add('fesselung', [p.front, p.back], p.slider); break }
    for (const { men: [a, b] } of rays(c1, m.to)) if (a?.color === foe && b?.color === foe && b.type !== 'p' && b.type !== 'k' && (a.type === 'k' || VALUE[a.type] > VALUE[b.type]) && (loose(b) || VALUE[b.type] > VALUE[by.type]) && taken.get(b.sq) === m.from) add('spiess', [a, b])
    for (const row of c0.board()) for (const p of row) if (p && p.color === us && p.square !== m.from) for (const { path, men: [a] } of rays(c1, p.square)) {
      const i = path.indexOf(m.from); if (i < 0 || !a || a.color !== foe || a.type === 'p' || path.indexOf(a.sq) < i) continue
      if (a.type === 'k' ? [...taken.values()].includes(m.from) || mate !== undefined : taken.get(a.sq) === p.square) add('abzug', [a], { sq: p.square, type: p.type })
    }
    const o = offer(fen, line[0]); if (o && (line[1] === o.accept || mate !== undefined)) add('opfer', [{ sq: o.sq, type: c1.get(o.sq as Square)!.type }])
    if (prev) {
      const q = prev.uci.slice(2, 4), was = new Chess(prev.fen).move(parts(prev.uci))
      if (was.captured && m.to !== q && see(c0, q).gain > 0 && (m.captured || c1.inCheck()) && fell(q)) add('zwischenzug', [{ sq: q, type: c0.get(q as Square)!.type }])
    }
    if (m.captured && m.captured !== 'p' && see(c0, m.to).gain >= 2) add('ungedeckt', [{ sq: m.to, type: m.captured }])
    if (f.promoted) add('umwandlung')
    if (!m.captured) { const t = hit.find((x) => x.type !== 'k' && fell(x.sq)); if (t) add('angriff', [t]) }
    if (gain >= 2) add('material')
  }
  return out
}
/** Motive, die eine eigene Lektion wert sind. material und angriff beschreiben nur das Ergebnis. */
export const isTactic = (m?: Motif | null) => !!m && m.id !== 'material'
