import { CONCEPT, PLAN } from '../chess/tutor.ts'
import type { MotifId } from '../chess/motifs.ts'
import type { PlanId } from '../chess/strategy.ts'
import { plural } from '../ui.ts'
import { patternName } from './fehler.ts'
import { weakTheme } from './plan.ts'
import type { SavedGame, State } from './store.ts'

export interface Insight { id: string; tone: 'good' | 'warn' | 'info'; title: string; text: string; href: string; cta: string }
export const scoreOf = (g: SavedGame) => (g.result === '1/2-1/2' ? 0.5 : g.result === (g.color === 'w' ? '1-0' : '0-1') ? 1 : 0)
export const ownGames = (s: Pick<State, 'games'>) => s.games.filter((g) => g.mode !== 'zwei')
const pct = (a: number) => `${Math.round(a * 100)} %`, avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length

/** Aussagen, die sich aus den eigenen Daten belegen lassen. Jede hat eine Mindestmenge, damit kein Zufall als Schwäche erscheint. */
export function insights(s: State, now = Date.now()): Insight[] {
  const out: Insight[] = [], games = ownGames(s), rated = games.filter((g) => g.accuracy?.[g.color] != null)
  const fresh = Object.values(s.mistakes).filter((m) => m.task && now - m.last < 90 * 864e5), byPhase = new Map<string, number>(), byPattern = new Map<string, number>()
  for (const m of fresh) { byPhase.set(m.task!.phase, (byPhase.get(m.task!.phase) ?? 0) + m.count); if (m.task!.pattern) byPattern.set(m.task!.pattern, (byPattern.get(m.task!.pattern) ?? 0) + m.count) }
  const pattern = [...byPattern].sort((a, b) => b[1] - a[1])[0]
  if (pattern && pattern[1] >= 3) {
    const [p, n] = pattern, c = CONCEPT[p as MotifId], name = patternName(p), href = c?.theme ? `taktik/${c.theme}/auto` : c?.lesson ? `lernen/${c.lesson}` : PLAN[p as PlanId] ? `lernen/${PLAN[p as PlanId].lesson}` : 'fehler'
    if (name) out.push({ id: 'muster', tone: 'warn', title: `Wiederkehrendes Muster: ${name}`, text: `Das kam in den letzten 90 Tagen ${n}-mal in deinen Partien vor.`, href, cta: href.startsWith('taktik') ? 'Gezielt üben' : href.startsWith('lernen') ? 'Lektion öffnen' : 'Fehler üben' })
  }
  const sum = [...byPhase.values()].reduce((a, b) => a + b, 0), phase = [...byPhase].sort((a, b) => b[1] - a[1])[0]
  if (sum >= 8 && phase[1] / sum >= 0.45) {
    const [title, href, cta] = ({ eroeffnung: ['in der Eröffnung', 'eroeffnungen', 'Eröffnungen üben'], mittelspiel: ['im Mittelspiel', 'taktik', 'Taktik üben'], endspiel: ['im Endspiel', 'endspiele', 'Endspiele üben'] } as Record<string, string[]>)[phase[0]] ?? []
    if (title) out.push({ id: 'phase', tone: 'warn', title: `Die meisten Fehler passieren ${title}`, text: `${phase[1]} von ${sum} gespeicherten Fehlern, das sind ${pct(phase[1] / sum)}.`, href, cta })
  }
  const side = (c: 'w' | 'b') => games.filter((g) => g.color === c), w = side('w'), b = side('b')
  if (w.length >= 5 && b.length >= 5) {
    const a = avg(w.map(scoreOf)), z = avg(b.map(scoreOf)), low = a < z ? 'Weiß' : 'Schwarz'
    if (Math.abs(a - z) >= 0.2) out.push({ id: 'farbe', tone: 'warn', title: `Mit ${low} holst du weniger Punkte`, text: `Weiß ${pct(a)}, Schwarz ${pct(z)} der möglichen Punkte. Ein festes Repertoire hilft.`, href: 'eroeffnungen/repertoire', cta: 'Repertoire öffnen' })
  }
  if (rated.length >= 8) {
    const x = rated.slice(0, 5).map((g) => g.accuracy![g.color]!), y = rated.slice(5, 10).map((g) => g.accuracy![g.color]!), d = avg(x) - avg(y)
    if (y.length >= 3 && Math.abs(d) >= 3) out.push({ id: 'genauigkeit', tone: d > 0 ? 'good' : 'info', title: d > 0 ? 'Du spielst genauer' : 'Zuletzt etwas ungenauer', text: `Im Schnitt ${avg(x).toFixed(0)} % in den letzten ${x.length} Partien, davor ${avg(y).toFixed(0)} %.`, href: 'fortschritt', cta: 'Verlauf ansehen' })
  }
  const lost = games.filter((g) => scoreOf(g) === 0), late = lost.filter((g) => g.reason === 'zeit')
  if (lost.length >= 5 && late.length / lost.length >= 0.3) out.push({ id: 'zeit', tone: 'info', title: 'Die Uhr kostet dich Partien', text: `${late.length} von ${lost.length} Niederlagen durch Zeitüberschreitung. Mit Inkrement bleibt dir Zeit für die Endphase.`, href: 'spielen', cta: 'Bedenkzeit ändern' })
  const t = weakTheme(s); if (t && t.rate < 0.6) out.push({ id: 'motiv', tone: 'warn', title: `Schwächstes Motiv: ${t.t.title}`, text: `${pct(t.rate)} richtig bei ${plural(t.n, 'Versuch', 'Versuchen')}. Ein paar gezielte Aufgaben bringen hier am meisten.`, href: `taktik/${t.t.id}/auto`, cta: 'Motiv üben' })
  const open = games.filter((g) => g.moves.length > 9 && !g.accuracy).length
  if (open) out.push({ id: 'offen', tone: 'info', title: `${plural(open, 'Partie ist', 'Partien sind')} noch nicht ausgewertet`, text: 'Erst die Auswertung macht aus Fehlern Aufgaben.', href: 'partien', cta: 'Zum Archiv' })
  return out
}
