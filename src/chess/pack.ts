import type { Course, LineKind, WrongMove } from './course.ts'

/**
 * Die mitgelieferten Kurse werden beim Bauen der App gelesen und Zug für Zug geprüft (siehe vite.config.ts).
 * Hier liegt die gepackte Form dafür: Beim Start entstehen die Stellungen allein aus den schon geprüften Zügen,
 * ohne Regelprüfung. Das spart am Handy mehrere Sekunden.
 */
type PackedLine = [id: string, name: string, kind: LineKind, summary: string, sans: string, ucis: string, ep: Record<number, string>, wrong: [number, string, string][], notes: [number, string][]]
export interface Packed { head: Omit<Course, 'lines' | 'comments'>; lines: PackedLine[] }

const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export function pack({ lines, comments, ...head }: Course): Packed {
  const left = new Map(Object.entries(comments))
  const packed = { head, lines: lines.map((l): PackedLine => {
    const ep: Record<number, string> = {}, notes: [number, string][] = []
    l.fens.forEach((f, i) => { const e = f.split(' ')[3], k = key(f), t = left.get(k); if (e !== '-') ep[i] = e; if (t !== undefined) { notes.push([i, t]); left.delete(k) } })
    return [l.id, l.name, l.kind, l.summary, l.sans.join(' '), l.ucis.join(' '), ep, l.wrong.map((w) => [w.ply, w.san, w.text]), notes]
  }) }
  if (left.size) throw new Error(`${head.id}: Kommentar zu einer Stellung, die in keiner Linie vorkommt`)
  return packed
}

export function unpack({ head, lines }: Packed): Course {
  const comments: Record<string, string> = {}
  return { ...head, lines: lines.map(([id, name, kind, summary, sans, ucis, ep, wrong, notes]) => {
    const u = ucis.split(' '), fens = replay(u, ep)
    for (const [i, t] of notes) comments[key(fens[i])] = t
    return { id, courseId: head.id, name, kind, summary, sans: sans.split(' '), ucis: u, fens, wrong: wrong.map(([ply, san, text]): WrongMove => ({ ply, fen: fens[ply], san, text })) }
  }), comments }
}

/** Stellungen einer Folge legaler Züge ab der Grundstellung. ep nennt je Halbzug das Feld, auf dem en passant möglich ist. */
export function replay(ucis: string[], ep: Record<number, string> = {}): string[] {
  const b: string[] = [...'rnbqkbnrpppppppp', ...Array<string>(32).fill(''), ...'PPPPPPPPRNBQKBNR'], at = (s: string) => s.charCodeAt(0) - 97 + (8 - +s[1]) * 8
  let rights = 'KQkq', half = 0
  const fen = (ply: number) => {
    let s = ''
    for (let r = 0; r < 64; r += 8) { let gap = 0; for (let i = r; i < r + 8; i++) if (b[i]) { if (gap) s += gap; gap = 0; s += b[i] } else gap++; if (gap) s += gap; if (r < 56) s += '/' }
    return `${s} ${ply % 2 ? 'b' : 'w'} ${rights || '-'} ${ep[ply] ?? '-'} ${half} ${1 + (ply >> 1)}`
  }
  const out = [fen(0)]
  ucis.forEach((u, n) => {
    const from = at(u), to = at(u.slice(2)), p = b[from], pawn = p === 'P' || p === 'p', white = p < 'a'
    half = pawn || b[to] ? 0 : half + 1
    if (pawn && !b[to] && (from - to) % 8) b[to + (white ? 8 : -8)] = ''
    b[from] = ''; b[to] = u[4] ? (white ? u[4].toUpperCase() : u[4]) : p
    if ((p === 'K' || p === 'k') && Math.abs(from - to) === 2) { const right = to > from; b[(from + to) / 2] = white ? 'R' : 'r'; b[right ? to + 1 : to - 2] = '' }
    for (const [sq, r] of [[60, 'KQ'], [63, 'K'], [56, 'Q'], [4, 'kq'], [7, 'k'], [0, 'q']] as const) if (from === sq || to === sq) for (const c of r) rights = rights.replace(c, '')
    out.push(fen(n + 1))
  })
  return out
}
