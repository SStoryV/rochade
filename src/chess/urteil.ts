/** Bewertungen, die Stockfish vorab gerechnet hat (scripts/build-urteile.mjs). Werte in Bauern aus Sicht von Weiß, 100 steht für Matt. */
export interface Judged { source: string; lines: Record<string, number>; positions: [fen: string, value: number, source: string, best: string][] }

export const fmtPawns = (v: number) => (Math.abs(v) >= 100 ? 'Matt' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ','))
/** Fünf Urteile von „Weiß gewinnt“ (2) bis „Schwarz gewinnt“ (-2). */
export const verdictOf = (v: number) => (Math.abs(v) < 0.5 ? 0 : Math.abs(v) < 2 ? Math.sign(v) : 2 * Math.sign(v))
export const JUDGE: Record<string, string> = { '2': 'Weiß steht auf Gewinn', '1': 'Weiß steht besser', '0': 'Ungefähr gleich', '-1': 'Schwarz steht besser', '-2': 'Schwarz steht auf Gewinn' }
/** Dasselbe Urteil aus Sicht der eigenen Farbe. */
export function endText(v: number, side: 'w' | 'b') {
  const x = side === 'w' ? v : -v, k = verdictOf(x)
  return Math.abs(x) >= 100 ? (x > 0 ? 'Du setzt matt' : 'Du wirst matt gesetzt') : k === 0 ? 'Ausgeglichen' : k === 1 ? 'Du stehst besser' : k === 2 ? 'Du stehst auf Gewinn' : k === -1 ? 'Du stehst etwas schlechter' : 'Du stehst schlechter'
}

export const ROUND = 10
/** Zwei Punkte für das genaue Urteil, einer für eine Stufe daneben. */
export const pointsFor = (guess: number, real: number) => Math.max(0, 2 - Math.abs(guess - real))
/** Zieht Stellungen so, dass jedes Urteil etwa gleich oft vorkommt. Sonst wäre „Ungefähr gleich“ fast immer richtig. */
export function pickJudged(all: Judged['positions'], n: number, random = Math.random) {
  const by = new Map<number, Judged['positions']>(); for (const x of all) { const k = verdictOf(x[1]); by.set(k, [...(by.get(k) ?? []), x]) }
  const out: Judged['positions'] = [], groups = [...by.values()].map((g) => [...g])
  while (out.length < n && groups.some((g) => g.length)) { const open = groups.filter((g) => g.length), least = open.filter((g) => !out.slice(-2).some((x) => verdictOf(x[1]) === verdictOf(g[0][1]))), g = (least.length ? least : open)[Math.floor(random() * (least.length || open.length))]; out.push(g.splice(Math.floor(random() * g.length), 1)[0]) }
  return out
}
