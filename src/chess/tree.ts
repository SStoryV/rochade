import { Chess } from 'chess.js'

export interface Node {
  id: number; parent: Node | null; children: Node[]
  san: string; uci: string; fen: string; ply: number
  comment?: string; nag?: number
}
export const START_FEN = new Chess().fen()

/** Partiebaum mit Varianten. children[0] ist jeweils die Hauptfortsetzung. */
export class GameTree {
  root: Node
  private next = 1
  constructor(fen = START_FEN) {
    const f = fen.split(' ')
    this.root = { id: 0, parent: null, children: [], san: '', uci: '', fen, ply: (Number(f[5] || 1) - 1) * 2 + (f[1] === 'b' ? 1 : 0) }
  }
  /** Fügt einen Zug an oder liefert den vorhandenen Knoten. Illegale Züge ergeben null. */
  add(parent: Node, move: string | { from: string; to: string; promotion?: string }): Node | null {
    const c = new Chess(parent.fen)
    let m
    try { m = c.move(move) } catch { return null }
    const uci = m.from + m.to + (m.promotion ?? '')
    const have = parent.children.find((x) => x.uci === uci)
    if (have) return have
    const n: Node = { id: this.next++, parent, children: [], san: m.san, uci, fen: c.fen(), ply: parent.ply + 1 }
    parent.children.push(n)
    return n
  }
  /** Setzt die Zeichen !, ?, !!, ??, !?, ?!. Derselbe Wert noch einmal entfernt es. */
  mark(n: Node, nag: number) { n.nag = n.nag === nag ? undefined : nag }
  remove(n: Node) { if (n.parent) n.parent.children = n.parent.children.filter((x) => x !== n) }
  promote(n: Node) {
    for (let x: Node | null = n; x?.parent; x = x.parent) { const p = x.parent; p.children = [x, ...p.children.filter((y) => y !== x)] }
  }
  path(n: Node): Node[] { const out: Node[] = []; for (let x: Node | null = n; x?.parent; x = x.parent) out.unshift(x); return out }
  mainline(): Node[] { const out: Node[] = []; for (let x = this.root.children[0]; x; x = x.children[0]) out.push(x); return out }
  static fromMoves(ucis: string[], fen = START_FEN) {
    const t = new GameTree(fen); let n = t.root
    for (const u of ucis) { const k = t.add(n, { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (!k) throw new Error('Illegaler Zug ' + u); n = k }
    return t
  }
}

/** Bewertung einer beendeten Stellung. Der halbe Zug kennzeichnet ein Matt, das schon auf dem Brett steht. */
export function finalScore(fen: string): { cp?: number; mate?: number } | null {
  const c = new Chess(fen); return c.isCheckmate() ? { mate: c.turn() === 'w' ? -0.5 : 0.5 } : c.isStalemate() || c.isInsufficientMaterial() ? { cp: 0 } : null
}
/** Dieselbe Stellung mit der anderen Seite am Zug: So zeigt sich, was der Gegner droht. Im Schach oder nach Spielende gibt es das nicht. */
export function passFen(fen: string): string | null {
  const c = new Chess(fen); if (c.inCheck() || c.isGameOver()) return null
  const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'
  try { const n = new Chess(f.join(' ')); return n.isGameOver() ? null : f.join(' ') } catch { return null }
}

/** Spielt eine Zugfolge nach und behält die Historie, damit Wiederholungen erkannt werden. */
export function replay(ucis: string[], fen = START_FEN) {
  const c = new Chess(fen)
  for (const u of ucis) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  return c
}

export type EndReason = 'matt' | 'patt' | 'wiederholung' | '50zuege' | 'material'
export function endOf(c: Chess): { result: '1-0' | '0-1' | '1/2-1/2'; reason: EndReason } | null {
  if (c.isCheckmate()) return { result: c.turn() === 'w' ? '0-1' : '1-0', reason: 'matt' }
  const d = (reason: EndReason) => ({ result: '1/2-1/2' as const, reason })
  if (c.isStalemate()) return d('patt')
  if (c.isInsufficientMaterial()) return d('material')
  if (c.isThreefoldRepetition()) return d('wiederholung')
  if (c.isDrawByFiftyMoves()) return d('50zuege')
  return null
}

/** Kann diese Seite theoretisch noch matt setzen? Entscheidet bei Zeitüberschreitung über Sieg oder Remis. */
export function canMate(fen: string, color: 'w' | 'b') {
  const own = fen.split(' ')[0].replace(/[^a-z]/gi, '').split('').filter((p) => (p === p.toUpperCase()) === (color === 'w')).map((p) => p.toLowerCase()).filter((p) => p !== 'k')
  return own.length > 1 || (own.length === 1 && !['n', 'b'].includes(own[0]))
}
