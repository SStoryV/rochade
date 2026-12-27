import { ownGames } from './insights.ts'
import { secondsToday } from './plan.ts'
import { today, type RatingKey, type State } from './store.ts'

export interface Day { key: string; date: Date; min: number; now: boolean; ahead: boolean }
/** Die laufende Woche von Montag bis Sonntag mit Trainingsminuten. */
export function weekOf(s: Pick<State, 'time'>, now = new Date()): Day[] {
  const mon = new Date(now); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  return [...Array(7)].map((_, i) => { const date = new Date(mon); date.setDate(mon.getDate() + i); const key = today(date); return { key, date, min: Math.floor(secondsToday(s, key) / 60), now: key === today(now), ahead: key > today(now) } })
}

export interface Value { day: string; y: number }
/** Alle Tageswerte einer Wertung, ältester zuerst. */
export const seriesOf = (s: Pick<State, 'trend'>, key: RatingKey): Value[] => Object.keys(s.trend).sort().flatMap((day) => (s.trend[day][key] === undefined ? [] : [{ day, y: s.trend[day][key]! }]))
/** Veränderung in den letzten Tagen. null, solange es davor keinen Wert zum Vergleichen gibt. */
export function changeOf(series: Value[], days = 7, now = new Date()): number | null {
  const d = new Date(now); d.setDate(d.getDate() - days); const edge = today(d), old = series.filter((x) => x.day <= edge).at(-1), last = series.at(-1)
  return old && last && last.day > edge ? Math.round(last.y - old.y) : null
}
/** Mittlere Genauigkeit der letzten Partien und der Unterschied zu den Partien davor. */
export function accuracyOf(s: Pick<State, 'games'>, n = 10): { value: number | null; change: number | null; list: number[] } {
  const all = ownGames(s).flatMap((g) => (g.accuracy?.[g.color] == null ? [] : [g.accuracy[g.color]!])), mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, a = all.slice(0, n), b = all.slice(n, 2 * n)
  return { value: a.length ? mean(a) : null, change: b.length >= 3 ? Math.round(mean(a) - mean(b)) : null, list: all.slice(0, 12).reverse() }
}
/** Gruß nach der Uhrzeit. */
export const greeting = (h = new Date().getHours()) => (h < 5 ? 'Noch wach?' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend')
