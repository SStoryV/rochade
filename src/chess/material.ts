const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }, VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
/** Geschlagene Figuren aus Sicht der Seite, die sie genommen hat, schwächste zuerst, und der Vorsprung in Bauerneinheiten.
 *  Umgewandelte Bauern zählen als neue Figur, der Bauer ist dann einfach weg. */
export function materialOf(fen: string, side: 'w' | 'b'): { taken: string[]; lead: number } {
  const n: Record<string, number> = {}; for (const ch of fen.split(' ')[0]) if (/[a-z]/i.test(ch)) n[ch] = (n[ch] ?? 0) + 1
  const of = (k: string, c: 'w' | 'b') => n[c === 'w' ? k.toUpperCase() : k] ?? 0, foe = side === 'w' ? 'b' : 'w'
  // Mehr Figuren als am Anfang gibt es nur durch Umwandlung. So viele Bauern wurden nicht geschlagen.
  const promoted = Object.keys(START).reduce((a, k) => (k === 'p' ? a : a + Math.max(0, of(k, foe) - START[k])), 0)
  const taken = Object.keys(START).flatMap((k) => Array<string>(Math.max(0, START[k] - of(k, foe) - (k === 'p' ? promoted : 0))).fill(foe + k.toUpperCase()))
  return { taken, lead: Object.keys(VALUE).reduce((a, k) => a + VALUE[k] * (of(k, side) - of(k, foe)), 0) }
}
