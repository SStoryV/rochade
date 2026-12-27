/** Zielwertung der n-ten Aufgabe: leicht beginnen, gleichmäßig schwerer werden. */
export const sprintRating = (n: number) => Math.min(2600, 500 + n * 55)
/** Wählt eine unbenutzte Aufgabe nahe der Zielwertung. Das Fenster wächst, bis genug Auswahl da ist. */
export function pickSprint(ratings: number[], n: number, used: Set<number>, rnd = Math.random): number {
  const want = sprintRating(n), free = ratings.flatMap((r, i) => (used.has(i) ? [] : [[i, Math.abs(r - want)] as const]))
  for (const w of [40, 80, 160, 400, 5000]) { const c = free.filter((x) => x[1] <= w); if (c.length >= 5 || (w === 5000 && c.length)) return c[Math.floor(rnd() * c.length)][0] }
  return -1
}
