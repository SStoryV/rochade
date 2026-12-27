import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

const NOM: Record<PieceSymbol, string> = { p: 'der Bauer', n: 'der Springer', b: 'der Läufer', r: 'der Turm', q: 'die Dame', k: 'der König' }
const ACC: Record<PieceSymbol, string> = { p: 'den Bauern', n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', k: 'den König' }
export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const list = (a: string[]) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]

export const materialOf = (fen: string) => {
  let v = 0
  for (const ch of fen.split(' ')[0]) if (/[a-z]/i.test(ch) && ch.toLowerCase() !== 'k') v += VALUE[ch.toLowerCase() as PieceSymbol] * (ch === ch.toUpperCase() ? 1 : -1)
  return v
}

/** Gegnerische Figuren, die von `from` aus mit Gewinn angegriffen werden: ungedeckt oder wertvoller als der Angreifer. */
function targets(c: Chess, from: Square, us: Color) {
  const me = c.get(from)!, out: { sq: Square; type: PieceSymbol }[] = []
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color === us || !c.attackers(p.square, us).includes(from)) continue
    if (p.type === 'k' || VALUE[p.type] > VALUE[me.type] || (p.type !== 'p' && !c.attackers(p.square, p.color).length)) out.push({ sq: p.square, type: p.type })
  }
  return out.sort((a, b) => VALUE[b.type] - VALUE[a.type])
}

/** Beschreibt ausschließlich, was sich aus der Stellung berechnen lässt. */
export function describeMove(fen: string, move: string | { from: string; to: string; promotion?: string }): string {
  const c = new Chess(fen), m = c.move(move), piece = m.promotion ?? m.piece, out: string[] = []
  if (c.isCheckmate()) return `${cap(NOM[piece])} setzt auf ${m.to} matt.`
  if (m.isKingsideCastle() || m.isQueensideCastle()) out.push('Die Rochade bringt den König in Sicherheit und den Turm ins Spiel.')
  else if (m.isEnPassant()) out.push(`Der Bauer schlägt en passant auf ${m.to}.`)
  else if (m.promotion) out.push(`Der Bauer verwandelt sich auf ${m.to} in ${ACC[m.promotion]}.`)
  else if (m.captured) out.push(`${cap(NOM[m.piece])} schlägt ${ACC[m.captured]} auf ${m.to}.`)
  else {
    const home = m.color === 'w' ? '1' : '8'
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === home) out.push(`${cap(NOM[m.piece])} entwickelt sich nach ${m.to}.`)
    else if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to)) out.push(`Der Bauer besetzt mit ${m.to} das Zentrum.`)
    else out.push(`${cap(NOM[m.piece])} zieht nach ${m.to}.`)
  }
  const hit = targets(c, m.to as Square, m.color), named = hit.filter((t) => t.type !== 'k').map((t) => `${ACC[t.type]} auf ${t.sq}`)
  if (c.inCheck()) {
    const direct = hit.some((t) => t.type === 'k')
    out.push(direct ? (named.length ? `Das ist Schach und greift zugleich ${list(named)} an.` : 'Das ist Schach.') : 'Der Zug gibt Abzugsschach.')
  } else if (named.length > 1) out.push(`Doppelangriff auf ${list(named)}.`)
  else if (named.length) out.push(`Greift ${named[0]} an.`)
  return out.join(' ')
}

/** Zusammenfassung einer Lösungsfolge aus Sicht des Lösenden. */
export function describeSolution(fen: string, ucis: string[]): string {
  const c = new Chess(fen), us = c.turn(), before = materialOf(fen) * (us === 'w' ? 1 : -1)
  for (const u of ucis) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  if (c.isCheckmate()) return `Die Kombination endet nach ${Math.ceil(ucis.length / 2)} ${ucis.length > 2 ? 'Zügen' : 'Zug'} mit Matt.`
  if (c.isDraw()) return 'Die Kombination rettet das Remis.'
  const gain = materialOf(c.fen()) * (us === 'w' ? 1 : -1) - before
  return gain > 0 ? `Die Kombination gewinnt Material im Wert von ${gain} ${gain === 1 ? 'Bauern' : 'Bauerneinheiten'}.` : 'Die Kombination bringt eine entscheidend bessere Stellung, auch ohne direkten Materialgewinn.'
}
