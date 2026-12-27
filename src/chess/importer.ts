import { parsePgn, type PgnGame } from './pgn.ts'
import { START_FEN } from './tree.ts'
import type { SavedGame } from '../state/store.ts'

/** Namen, die in den Partien vorkommen, der häufigste zuerst. Das ist fast immer man selbst. */
export function namesIn(games: PgnGame[]): string[] {
  const n = new Map<string, number>(); for (const g of games) for (const k of ['White', 'Black']) { const x = g.headers[k]; if (x && x !== '?') n.set(x, (n.get(x) ?? 0) + 1) }
  return [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0])
}
function timeOf(h: Record<string, string>) { const m = (h.TimeControl ?? '').match(/^(\d+)(?:\+(\d+))?$/); return m ? `${+m[1] / 60}+${+(m[2] ?? 0)}` : 'frei' }
function reasonOf(h: Record<string, string>, result: string, mate: boolean) { const t = (h.Termination ?? '').toLowerCase(); return mate ? 'matt' : /time|zeit/.test(t) ? 'zeit' : /resign|aufg/.test(t) ? 'aufgabe' : result === '1/2-1/2' ? (/stalemate|patt/.test(t) ? 'patt' : /repet/.test(t) ? 'wiederholung' : /material/.test(t) ? 'material' : 'einigung') : 'aufgabe' }
function dateOf(h: Record<string, string>) { const [y, m, d] = (h.UTCDate ?? h.Date ?? '').split('.').map(Number), [a, b, c] = (h.UTCTime ?? '12:00:00').split(':').map(Number); return y && m && d ? Date.UTC(y, m - 1, d, a || 0, b || 0, c || 0) : 0 }
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36) }

/** Macht aus gelesenen Partien Archiveinträge. Offene Ergebnisse, Varianten ab eigener Stellung und Partien ohne den eigenen Namen bleiben draußen. */
export function toArchive(games: PgnGame[], me: string, now = Date.now()): { games: SavedGame[]; skipped: number } {
  const out: SavedGame[] = [], same = (x?: string) => x?.trim().toLowerCase() === me.trim().toLowerCase()
  for (const g of games) {
    const h = g.headers, color = same(h.White) ? 'w' : same(h.Black) ? 'b' : null, line = g.tree.mainline(), result = g.result !== '*' ? g.result : h.Result
    if (!color || line.length < 2 || !/^(1-0|0-1|1\/2-1\/2)$/.test(result ?? '')) continue
    const moves = line.map((n) => n.uci), elo = +(h[color === 'w' ? 'BlackElo' : 'WhiteElo'] ?? ''), date = dateOf(h)
    out.push({ id: 'i' + hash([h.White, h.Black, h.UTCDate ?? h.Date, h.UTCTime, h.Site, h.Link, moves.join('')].join('|')), date: date || now, moves, result, reason: reasonOf(h, result, line.at(-1)!.san.endsWith('#')), color, level: 'l3', time: timeOf(h), mode: 'import', foe: (color === 'w' ? h.Black : h.White) || 'Gegner', ...(elo > 0 ? { foeElo: elo } : {}), ...(h.Event && h.Event !== '?' ? { event: h.Event.slice(0, 60) } : {}), ...(g.tree.root.fen !== START_FEN ? { fen: g.tree.root.fen } : {}) })
  }
  return { games: out, skipped: games.length - out.length }
}
/** Liest viele Partien und überspringt beschädigte, statt den ganzen Import abzubrechen. */
export function readMany(text: string): { games: PgnGame[]; broken: number } {
  const parts = text.replace(/\r/g, '').split(/\n(?=\[Event )/).filter((x) => x.trim()); let broken = 0; const games: PgnGame[] = []
  for (const p of parts) try { games.push(...parsePgn(p).filter((g) => g.tree.root.children.length)) } catch { broken++ }
  return { games, broken }
}
