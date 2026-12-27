export interface Score { cp?: number; mate?: number }
/** Objektive Qualität: hängt nur am Verlust an Gewinnwahrscheinlichkeit gegenüber dem besten Engine-Zug. */
export type Quality = 'beste' | 'exzellent' | 'gut' | 'ungenau' | 'fehler' | 'patzer'
export type Verdict = Quality | 'brillant' | 'grossartig' | 'buch' | 'interessant' | 'trickreich' | 'erzwungen' | 'gewinnverpasst' | 'chanceverpasst'

/** Gewinnwahrscheinlichkeit für Weiß in Prozent. Kurve wie bei Lichess, abgeleitet aus Partien. */
export const winPct = (s: Score) => s.mate !== undefined ? (s.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, s.cp ?? 0)))) - 1)
/** Dasselbe aus Sicht einer Seite. */
export const chance = (s: Score, side: 'w' | 'b') => side === 'w' ? winPct(s) : 100 - winPct(s)

/** Verlust an Gewinnwahrscheinlichkeit aus Sicht der Seite, die gezogen hat. */
export const lossOf = (before: Score, after: Score, mover: 'w' | 'b') => Math.max(0, chance(before, mover) - chance(after, mover))

/** Stufen in Prozentpunkten: 2, 5, 10, 20. "beste" gibt es nur für den ersten Zug der Engine. */
export function verdictOf(loss: number, isBest: boolean): Quality {
  if (isBest) return 'beste'
  return loss >= 20 ? 'patzer' : loss >= 10 ? 'fehler' : loss >= 5 ? 'ungenau' : loss >= 2 ? 'gut' : 'exzellent'
}
export const accuracyOf = (losses: number[]) => losses.length ? losses.reduce((a, l) => a + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * l) - 3.1669)), 0) / losses.length : null

export const fmtScore = (s?: Score) => !s ? '–' : s.mate !== undefined ? (Math.abs(s.mate) < 1 ? '#' : `${s.mate < 0 ? '−' : ''}M${Math.abs(s.mate)}`) : `${(s.cp ?? 0) > 0 ? '+' : (s.cp ?? 0) < 0 ? '−' : ''}${(Math.abs(s.cp ?? 0) / 100).toFixed(2).replace('.', ',')}`
/** Reihenfolge der Übersicht. code ist das Kürzel im Spielstand und darf sich nicht ändern. */
export const VERDICT: Record<Verdict, { label: string; plural: string; mark: string; code: string }> = {
  brillant: { label: 'Brillant', plural: 'Brillant', mark: '!!', code: 'B' }, grossartig: { label: 'Großartig', plural: 'Großartig', mark: '!', code: 'G' }, beste: { label: 'Bester Zug', plural: 'Beste Züge', mark: '★', code: 'b' },
  exzellent: { label: 'Exzellent', plural: 'Exzellent', mark: '', code: 'e' }, gut: { label: 'Gut', plural: 'Gut', mark: '', code: 'g' }, buch: { label: 'Theoriezug', plural: 'Theoriezüge', mark: '', code: 'T' },
  interessant: { label: 'Interessant', plural: 'Interessant', mark: '!?', code: 'i' }, trickreich: { label: 'Trickreich', plural: 'Trickreich', mark: '', code: 't' }, erzwungen: { label: 'Erzwungen', plural: 'Erzwungen', mark: '', code: 'f' },
  ungenau: { label: 'Ungenauigkeit', plural: 'Ungenauigkeiten', mark: '?!', code: 'u' }, fehler: { label: 'Fehler', plural: 'Fehler', mark: '?', code: 'm' }, chanceverpasst: { label: 'Chance verpasst', plural: 'Verpasste Chancen', mark: '', code: 'C' },
  gewinnverpasst: { label: 'Gewinn verpasst', plural: 'Verpasste Gewinne', mark: '', code: 'W' }, patzer: { label: 'Patzer', plural: 'Patzer', mark: '??', code: 'P' },
}
export const VERDICTS = Object.keys(VERDICT) as Verdict[]
export const byCode = Object.fromEntries(VERDICTS.map((v) => [VERDICT[v].code, v])) as Record<string, Verdict>
export const isError = (v: Verdict) => v === 'fehler' || v === 'patzer' || v === 'gewinnverpasst' || v === 'chanceverpasst'
export const zeroCounts = () => Object.fromEntries(VERDICTS.map((v) => [v, 0])) as Record<Verdict, number>
