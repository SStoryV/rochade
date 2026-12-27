import { Chess, type Move } from 'chess.js'
import type { Blind } from '../state/store.ts'

const DE: Record<string, string> = { K: 'K', D: 'Q', T: 'R', L: 'B', S: 'N', Q: 'Q', R: 'R', N: 'N' }
const clean = (s: string) => s.replace(/[+#=x:!?.\s-]/g, '')
/** Liest eine getippte Zugangabe: „Sf3“, „Nf3“, „e4“, „exd5“, „0-0“, „g1f3“ oder „e8D“. Ohne eindeutigen Treffer kommt null zurück. */
export function readMove(fen: string, text: string): Move | null {
  const t = text.trim(), all = new Chess(fen).moves({ verbose: true }), one = (l: Move[]) => (l.length === 1 ? l[0] : null)
  if (/^[0oO](-?[0oO]){1,2}[+#]?$/.test(t)) { const long = (t.match(/[0oO]/g) ?? []).length === 3; return one(all.filter((m) => (long ? m.isQueensideCastle() : m.isKingsideCastle()))) }
  const s = clean(t); if (!s) return null
  const coord = s.match(/^([a-h][1-8])([a-h][1-8])([qrbndtlsQRBNDTLS])?$/)
  if (coord) { const p = coord[3] && (DE[coord[3].toUpperCase()] ?? 'B').toLowerCase(), l = all.filter((m) => m.from === coord[1] && m.to === coord[2]); return one(l.filter((m) => !m.promotion || m.promotion === (p || 'q'))) }
  const find = (head: string, body: string) => {
    const m = body.match(/^([a-h])?([1-8])?([a-h][1-8])([KDTLSQRNB])?$/i); if (!m) return null
    const want = m[4] ? (DE[m[4].toUpperCase()] ?? 'B').toLowerCase() : undefined
    return one(all.filter((x) => x.piece === (head || 'P').toLowerCase() && x.to === m[3].toLowerCase() && (!m[1] || x.from[0] === m[1].toLowerCase()) && (!m[2] || x.from[1] === m[2]) && (!x.promotion || x.promotion === (want ?? 'q'))))
  }
  // Großbuchstabe: Figur, deutsch oder englisch. „B“ gibt es im Deutschen nicht und bleibt der englische Läufer.
  if (/^[KDTLSQRNB]/.test(s)) return find(DE[s[0]] ?? 'B', s.slice(1))
  // Klein getippt kann „d“ die Linie oder die Dame meinen. Zuerst zählt der Bauer.
  return find('', s) ?? (/^[dtlskqrn]/.test(s) ? find(DE[s[0].toUpperCase()], s.slice(1)) : null)
}

const NAME: Record<string, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' }
/** Gesprochene Fassung eines Zugs, zum Beispiel „Springer schlägt e 5, Schach“. */
export function spoken(fen: string, san: string): string {
  const c = new Chess(fen), m = c.move(san), end = c.isCheckmate() ? ', matt' : c.inCheck() ? ', Schach' : '', sq = (x: string) => `${x[0]} ${x[1]}`
  if (m.isKingsideCastle()) return 'kurze Rochade' + end
  if (m.isQueensideCastle()) return 'lange Rochade' + end
  const twin = new Chess(fen).moves({ verbose: true }).some((x) => x.piece === m.piece && x.to === m.to && x.from !== m.from) && m.piece !== 'p'
  return `${NAME[m.piece]}${twin || (m.piece === 'p' && m.captured) ? ` ${m.piece === 'p' ? m.from[0] : sq(m.from)}` : ''}${m.captured ? ' schlägt' : ''} ${sq(m.to)}${m.promotion ? `, wird ${NAME[m.promotion]}` : ''}${end}`
}

export interface Spot { sq: string; code: string }
const KINDS = ['wK', 'bK', 'wQ', 'bQ', 'wR', 'bR', 'wB', 'bB', 'wN', 'bN', 'wP', 'bP']
/** Merkübung: lauter verschiedene Figuren, die Könige stehen nie nebeneinander, Bauern nie auf der Grundreihe. */
export function memoryBoard(n: number, rnd = Math.random): Spot[] {
  const pick = <T,>(a: T[]) => a.splice(Math.floor(rnd() * a.length), 1)[0], free = [...'abcdefgh'].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r)), rest = KINDS.slice(2), codes = ['wK', 'bK']
  while (codes.length < Math.min(n, KINDS.length)) codes.push(pick(rest))
  const out: Spot[] = [], near = (a: string, b: string) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) < 2 && Math.abs(+a[1] - +b[1]) < 2
  for (const code of codes) { const ok = free.filter((s) => (code !== 'bK' || !near(s, out[0].sq)) && (code[1] !== 'P' || (s[1] !== '1' && s[1] !== '8'))), sq = ok[Math.floor(rnd() * ok.length)]; free.splice(free.indexOf(sq), 1); out.push({ sq, code }) }
  return out
}
export const boardFen = (l: Spot[]) => { const on = new Map(l.map((x) => [x.sq, x.code[0] === 'w' ? x.code[1] : x.code[1].toLowerCase()])); return [8, 7, 6, 5, 4, 3, 2, 1].map((r) => [...'abcdefgh'].map((f) => on.get(f + r) ?? '1').join('').replace(/1+/g, (x) => String(x.length))).join('/') + ' w - - 0 1' }
export const pieceName = (code: string) => `${{ K: 'König', Q: 'Dame', R: 'Turm', B: 'Läufer', N: 'Springer', P: 'Bauer' }[code[1]]}, ${code[0] === 'w' ? 'Weiß' : 'Schwarz'}`

export const BLIND: Record<Blind, { title: string; text: string }> = {
  1: { title: 'Gegner verdeckt', text: 'Du siehst nur deine eigenen Figuren und merkst dir, wohin der Gegner zieht.' },
  2: { title: 'Nur Steine', text: 'Alle Figuren sind gleiche runde Steine in Weiß und Schwarz. Welche wo steht, weißt nur du.' },
  3: { title: 'Ganz blind', text: 'Das Brett ist leer. Du spielst nur mit den angesagten Zügen.' },
}
/** Kurze Blicke auf das Brett je Blindpartie. */
export const PEEKS = 5
