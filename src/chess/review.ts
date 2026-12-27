import { Chess } from 'chess.js'
import { accuracyOf, byCode, chance, lossOf, VERDICT, verdictOf, zeroCounts, type Quality, type Score, type Verdict } from './classify.ts'
import { grabs, offer, parts, see } from './exchange.ts'
import { materialOf } from './describe.ts'

export interface Line extends Score { pv: string[] }
export interface Eval { lines: Line[]; best: string | null }
/** Rechnet eine Stellung mit mehreren Varianten. effort vervielfacht die Bedenkzeit für Nachprüfungen. */
export type Probe = (fen: string, effort: number) => Promise<Eval>

export interface MoveReview {
  ply: number; san: string; uci: string; mover: 'w' | 'b'; before: Score; after: Score; loss: number
  verdict: Verdict
  /** Objektive Qualität, unabhängig davon, wie unangenehm der Zug für den Gegner ist. */
  quality: Quality
  /** Praktische Schwierigkeit für den Gegner: 0 leicht, 1 anspruchsvoll, 2 schwierig. */
  hard: 0 | 1 | 2
  bestUci: string | null; bestSan: string | null; reply: string | null; fen: string
  /** Belegende Folge: nach dem Zug bei Opfern, Fallen und Fehlern, vor dem Zug bei verpassten Chancen. */
  line: string[]
  /** Beste Folge aus der Stellung vor dem Zug und die Folge nach dem gespielten Zug. */
  bestLine: string[]; afterLine: string[]
  /** Andere geprüfte Züge mit Bewertung, höchstens zwei. */
  alts: { uci: string; score: Score }[]
}
export type Phase = 'eroeffnung' | 'mittelspiel' | 'endspiel'
export interface GameReview { moves: MoveReview[]; /** false bei Bewertungen aus der Fassung ohne gespeicherte Folgen. */ rich: boolean; accuracy: { w: number | null; b: number | null }; counts: Record<'w' | 'b', Record<Verdict, number>>; phases: Record<'w' | 'b', Record<Phase, number | null>> }
export interface MoveInput { fen: string; uci: string; ply: number; prev?: { fen: string; uci: string }; book?: boolean }

const plain = (s: Score): Score => (s.mate !== undefined ? { mate: s.mate } : { cp: s.cp ?? 0 })
const flip = (c: 'w' | 'b') => (c === 'w' ? 'b' : 'w')
const sanOf = (fen: string, uci: string) => new Chess(fen).move(parts(uci)).san
const after = (fen: string, ucis: string[]) => { const c = new Chess(fen); for (const u of ucis) c.move(parts(u)); return c }

export class Reviewer {
  private cache = new Map<string, Promise<Eval>>()
  private deep = new Set<string>()
  private probe: Probe
  constructor(probe: Probe) { this.probe = probe }

  set(fen: string, e: Eval) { this.cache.set(fen, Promise.resolve(e)); this.deep.add(fen) }
  /** Jede Stellung wird nur einmal gerechnet, es sei denn, eine Nachprüfung verlangt mehr Zeit. */
  at(fen: string, effort = 1): Promise<Eval> {
    const have = this.cache.get(fen); if (have && (effort === 1 || this.deep.has(fen))) return have
    if (effort > 1) this.deep.add(fen)
    const run = (async () => {
      const c = new Chess(fen)
      if (c.isCheckmate()) return { lines: [{ mate: c.turn() === 'w' ? -0.5 : 0.5, pv: [] }], best: null }
      if (c.isStalemate() || c.isInsufficientMaterial() || c.isDrawByFiftyMoves()) return { lines: [{ cp: 0, pv: [] }], best: null }
      const e = await this.probe(fen, effort); if (!e.lines[0]) throw new Error('Stockfish hat keine Bewertung geliefert.')
      return e
    })()
    this.cache.set(fen, run); run.catch(() => { this.cache.delete(fen); this.deep.delete(fen) })
    return run
  }

  async move({ fen, uci, ply, prev, book }: MoveInput): Promise<MoveReview> {
    const c = new Chess(fen), me = c.turn(), legal = c.moves().length, check = c.inCheck(), m = c.move(parts(uci)), next = c.fen(), mate = c.isCheckmate()
    const win = (s: Score) => chance(s, me)
    let a = await this.at(fen); let b = await this.at(next), end = b.lines[0]
    // Widerspricht die Rechnung nach dem Zug der davor, entscheidet eine längere Rechnung.
    const unsure = () => a.best === uci && Math.abs(win(a.lines[0]) - win(end)) > 8
    if (!mate && unsure()) a = await this.at(fen, 3)
    // Ein Fehlerurteil muss auch einer längeren Rechnung standhalten, sonst täuscht der Suchhorizont.
    if (!mate && a.best !== uci && win(a.lines[0]) - win(b.lines[0]) >= 8) [a, b] = [await this.at(fen, 3), await this.at(next, 3)]
    end = b.lines[0]
    let isBest = mate || a.best === uci, top = a.lines[0], loss = isBest ? 0 : lossOf(top, end, me)
    const done = (verdict: Verdict, line: string[] = [], hard: 0 | 1 | 2 = 0): MoveReview => ({ ply, san: m.san, uci, mover: me, before: plain(top), after: plain(end), loss, verdict, quality: verdictOf(loss, isBest), hard, bestUci: a.best, bestSan: a.best ? sanOf(fen, a.best) : null, reply: b.best, fen, line, bestLine: (a.lines[0]?.pv ?? []).slice(0, 8), afterLine: (b.lines[0]?.pv ?? []).slice(0, 8), alts: a.lines.filter((l) => l.pv[0] && l.pv[0] !== uci && l.pv[0] !== (isBest ? uci : a.best)).slice(0, 2).map((l) => ({ uci: l.pv[0], score: plain(l) })) })
    const second = a.lines[1]

    if (legal === 1) return done('erzwungen')
    if (check && isBest && !mate && second && lostTo(second, me) && !lostTo(top, me)) return done('erzwungen')
    if (book && loss < 15) return done('buch')
    if (mate) return done('beste')

    // Praktische Schwierigkeit: Verliert der verlockende Schlagzug, und gibt es nur eine gute, nicht offensichtliche Antwort?
    let hard = 0, lure: string[] = []
    if (loss < 10 && win(end) > 8 && win(end) < 95) {
      for (const g of grabs(c).slice(0, 2)) {
        if (g.uci === b.best || lure.length) continue
        const f = after(next, [g.uci!]).fen(), e = await this.at(f)
        if (win(e.lines[0]) - win(end) >= 15) lure = [g.uci!, ...(e.best ? [e.best] : [])]
      }
      if (lure.length) hard++
      if (b.best && b.lines[1] && c.moves().length > 3 && win(b.lines[1]) - win(end) >= 10 && !(b.best.slice(2, 4) === m.to && m.captured) && !gains(next, b.best)) hard++
    }
    const h = hard as 0 | 1 | 2

    // Opfer: Der Gegner darf nehmen, und auch nach der besten Antwort fehlt das Material noch.
    if (loss < 8 && win(end) >= 25) {
      const o = offer(fen, uci)
      if (o) {
        const taken = after(next, [o.accept]), e = await this.at(taken.fen()), base = materialOf(fen) * (me === 'w' ? 1 : -1)
        const down = e.best ? base - materialOf(after(taken.fen(), [e.best]).fen()) * (me === 'w' ? 1 : -1) : 0
        const real = down >= 2 || (!!e.best && after(taken.fen(), [e.best]).isCheckmate()), line = [o.accept, ...(e.best ? [e.best] : [])]
        const other = isBest ? second : top
        if (real && loss < 2 && win(end) >= 45 && other && win(other) <= 90) {
          const deep = await this.at(fen, 3), mine = deep.lines.find((l) => l.pv[0] === uci), rest = deep.lines.find((l) => l.pv[0] !== uci)
          a = deep; top = deep.lines[0]; isBest = deep.best === uci; loss = isBest ? 0 : mine ? lossOf(top, mine, me) : lossOf(top, end, me)
          if (loss < 2 && rest && win(rest) <= 90) return done('brillant', line, h)
        }
        if (real && !isBest && loss < 8) return done('interessant', line, h)
      }
    }
    if (isBest) {
      const back = !!prev && !!m.captured && prev.uci.slice(2, 4) === m.to && !!new Chess(prev.fen).move(parts(prev.uci)).captured
      const obvious = back || gains(fen, uci) || (check && legal <= 2), alt = a.lines[1]
      return done(!obvious && alt && win(top) - win(alt) >= 10 && win(alt) <= 75 && win(end) >= 35 ? 'grossartig' : 'beste', b.best ? [b.best] : [], h)
    }
    const w0 = win(top), w1 = win(end)
    if (loss >= 20 && w0 >= 85 && w1 >= 30 && w1 < 70) return done('gewinnverpasst', top.pv.slice(0, 5), h)
    if (loss >= 10 && w0 >= 55 && w1 >= 40) {
      const slip = prev ? lossOf((await this.at(prev.fen)).lines[0], top, flip(me)) : 0
      if (slip >= 10 || wins(fen, top, me)) return done('chanceverpasst', top.pv.slice(0, 5), h)
    }
    if (lure.length && loss < 8 && w1 >= 20) return done('trickreich', lure, h)
    return done(verdictOf(loss, false), b.best ? b.lines[0].pv.slice(0, 3) : [], h)
  }
}
const lostTo = (s: Score, me: 'w' | 'b') => s.mate !== undefined && (s.mate > 0) !== (me === 'w')
/** Gewinnt der Zug schon durch einfaches Schlagen eine Figur? */
function gains(fen: string, uci: string) {
  const c = new Chess(fen), m = c.move(parts(uci)); if (!m.captured) return false
  return ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 })[m.captured] - see(c, m.to).gain >= 2
}
/** Führt die beste Folge zu Matt oder klarem Materialgewinn? */
function wins(fen: string, l: Line, me: 'w' | 'b') {
  if (l.mate !== undefined) return (l.mate > 0) === (me === 'w')
  try { return (materialOf(after(fen, l.pv.slice(0, 6)).fen()) - materialOf(fen)) * (me === 'w' ? 1 : -1) >= 2 } catch { return false }
}

export function phaseOf(fen: string, ply: number): Phase {
  const men = fen.split(' ')[0].replace(/[^nbrq]/gi, '').length
  return men <= 6 ? 'endspiel' : ply < 20 ? 'eroeffnung' : 'mittelspiel'
}
export function summarize(moves: MoveReview[], fens: string[], rich = true): GameReview {
  const counts = { w: zeroCounts(), b: zeroCounts() }, of = (k: 'w' | 'b', p?: Phase) => accuracyOf(moves.filter((m) => m.mover === k && (!p || phaseOf(fens[m.ply], m.ply) === p)).map((m) => m.loss))
  for (const m of moves) counts[m.mover][m.verdict]++
  const ph = (k: 'w' | 'b') => ({ eroeffnung: of(k, 'eroeffnung'), mittelspiel: of(k, 'mittelspiel'), endspiel: of(k, 'endspiel') })
  return { moves, rich, counts, accuracy: { w: of('w'), b: of('b') }, phases: { w: ph('w'), b: ph('b') } }
}
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

/** Bewertet eine ganze Partie. isBook prüft eine Stellung gegen die Eröffnungsdatenbank. */
export async function reviewGame(fens: string[], ucis: string[], probe: Probe, isBook: (fen: string) => boolean, onStep?: (done: number) => void, signal?: AbortSignal): Promise<GameReview | null> {
  const rv = new Reviewer(probe), seen: Record<string, number> = {}, moves: MoveReview[] = []
  // Dreifache Wiederholung beendet die Partie remis. Aus der einzelnen Stellung wäre das nicht zu sehen.
  for (const f of fens) if ((seen[key(f)] = (seen[key(f)] ?? 0) + 1) >= 3) rv.set(f, { lines: [{ cp: 0, pv: [] }], best: null })
  const theory: boolean[] = []; for (let i = 0; i < ucis.length; i++) theory.push((i === 0 || theory[i - 1]) && isBook(fens[i + 1]))
  try {
    // Von hinten nach vorn: Was eine längere Nachprüfung später im Verlauf findet, zählt so auch für die Züge davor.
    for (let i = ucis.length - 1; i >= 0; i--) {
      if (signal?.aborted) return null
      moves[i] = await rv.move({ fen: fens[i], uci: ucis[i], ply: i, book: theory[i], prev: i ? { fen: fens[i - 1], uci: ucis[i - 1] } : undefined }); onStep?.(ucis.length - i)
    }
  } catch (e) { if (signal?.aborted) return null; throw e }
  return signal?.aborted ? null : summarize(moves, fens)
}

const packScore = (s: Score) => (s.mate !== undefined ? 'm' + s.mate : String(s.cp ?? 0)), readScore = (t: string): Score => (t[0] === 'm' ? { mate: +t.slice(1) } : { cp: +t })
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', cell = (q: string) => DIGITS[q.charCodeAt(0) - 97 + (+q[1] - 1) * 8], square = (d: string) => { const n = DIGITS.indexOf(d); if (n < 0) throw new Error('Unbekanntes Feld'); return 'abcdefgh'[n % 8] + (Math.floor(n / 8) + 1) }
/** Zwei Zeichen je Zug, Umwandlungen hängen "=" und die Figur an. */
export const packMoves = (l: string[]) => l.map((u) => cell(u.slice(0, 2)) + cell(u.slice(2, 4)) + (u[4] ? '=' + u[4] : '')).join('')
export const readMoves = (t: string) => (t.match(/..(?:=.)?/g) ?? []).map((x) => square(x[0]) + square(x[1]) + (x[3] ?? ''))
/** Unauffällige Züge brauchen keine lange Folge. */
const keep = (m: MoveReview) => m.verdict === 'buch' || m.verdict === 'erzwungen' ? 0 : m.loss >= 2 || m.verdict === 'brillant' || m.verdict === 'grossartig' || (m.before.mate !== undefined && Math.abs(m.before.mate) <= 4) ? 8 : 3
/** Kompakte Form für den Spielstand. */
export const pack = (r: GameReview) => r.moves.map((m) => [VERDICT[m.verdict].code + VERDICT[m.quality].code + m.hard, packScore(m.before), packScore(m.after), +m.loss.toFixed(1), packMoves(m.bestUci ? [m.bestUci] : []), packMoves(m.line), packMoves(m.bestLine.slice(0, keep(m))), packMoves(m.afterLine.slice(0, keep(m))), keep(m) === 8 || m.verdict === 'beste' ? m.alts.map((a) => packMoves([a.uci]) + ':' + packScore(a.score)).join(';') : ''].join('|'))
export function unpack(rows: string[], fens: string[], ucis: string[]): GameReview | null {
  if (rows.length !== ucis.length) return null
  try {
    let rich = true
    const moves = rows.map((row, i): MoveReview => {
      const f = row.split('|'), [k, before, end, loss] = f, verdict = byCode[k[0]], quality = byCode[k[1]] as Quality; if (!verdict || !quality) throw new Error('Unbekannte Bewertung')
      const old = f.length < 9, best = old ? f[4] : readMoves(f[4])[0]; if (old) rich = false
      const afterLine = old ? [] : readMoves(f[7])
      return { ply: i, san: sanOf(fens[i], ucis[i]), uci: ucis[i], mover: fens[i].split(' ')[1] as 'w' | 'b', before: readScore(before), after: readScore(end), loss: +loss, verdict, quality, hard: +k[2] as 0 | 1 | 2, bestUci: best || null, bestSan: best ? sanOf(fens[i], best) : null, reply: afterLine[0] ?? null, fen: fens[i],
        line: old ? (f[5] ? f[5].split(',') : []) : readMoves(f[5]), bestLine: old ? [] : readMoves(f[6]), afterLine, alts: old || !f[8] ? [] : f[8].split(';').map((x) => { const [u, v] = x.split(':'); return { uci: readMoves(u)[0], score: readScore(v) } }) }
    })
    return summarize(moves, fens, rich)
  } catch { return null }
}
