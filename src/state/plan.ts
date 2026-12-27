import { titleOf } from '../chess/course.ts'
import { LESSONS } from '../content/lessons.ts'
import { MASTERS } from '../content/masters.ts'
import { ENDGAMES } from '../content/endgames.ts'
import { courses, THEMES } from '../data.ts'
import type { Course } from '../chess/course.ts'
import { dueKeys, MASTERED_BOX } from './srs.ts'
import { today, type PlanItem, type State } from './store.ts'

const lineKey = (l: { courseId: string; id: string }) => `line:${l.courseId}/${l.id}`
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(n)))
export const GOALS = [10, 20, 30, 45]

/** Motiv mit der niedrigsten Quote. Erst ab fünf Versuchen, vorher wäre es Zufall. */
export function weakTheme(s: Pick<State, 'puzzles'>) {
  return THEMES.map((t) => ({ t, x: s.puzzles.themes[t.id] ?? [0, 0] })).filter(({ x }) => x[0] + x[1] >= 5).map(({ t, x }) => ({ t, rate: x[0] / (x[0] + x[1]), n: x[0] + x[1] })).sort((a, b) => a.rate - b.rate)[0]
}
/** Nächste noch nicht beherrschte Variante: zuerst im eigenen Repertoire, dann in begonnenen Kursen. */
export function nextLine(s: Pick<State, 'srs' | 'lines' | 'repertoire'>, all: Course[] = courses()) {
  const last = (c: Course) => Math.max(0, ...c.lines.map((l) => s.srs[lineKey(l)]?.last ?? 0)), open = (c: Course) => c.lines.find((l) => !s.srs[lineKey(l)]) ?? c.lines.find((l) => (s.srs[lineKey(l)]?.box ?? 0) < MASTERED_BOX)
  const mine = all.filter((c) => s.repertoire.includes(c.id)), begun = all.filter((c) => !s.repertoire.includes(c.id) && last(c)).sort((a, b) => last(b) - last(a))
  for (const c of [...mine.sort((a, b) => last(b) - last(a)), ...begun]) { const l = open(c); if (l) return { course: c, line: l, mine: mine.includes(c) } }
  return null
}

/** Stellt aus fälligen Karten, Schwächen und offenen Inhalten einen Tagesplan zusammen. Reine Funktion des Spielstands. */
export function makePlan(s: State, now = new Date()): PlanItem[] {
  const goal = s.settings.goal, items: PlanItem[] = [], due = dueKeys(s.srs, now.getTime()).length, dayNo = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5)
  let left = goal
  const add = (x: PlanItem) => { items.push(x); left -= x.min }
  if (due) { const need = Math.min(due, Math.max(5, Math.round(goal * 0.6))); add({ kind: 'wiederholt', title: need === due ? 'Fällige Wiederholungen' : `${need} Wiederholungen`, why: `${due} ${due === 1 ? 'Karte wartet' : 'Karten warten'}. Jetzt wiederholt bleibt am meisten hängen.`, href: 'wiederholen', need, min: Math.max(1, Math.round(need * 0.6)) }) }
  const cards = dueKeys(s.cards, now.getTime()).length, deck = Math.min(10, cards)
  if (cards >= 3) add({ kind: 'karten', title: 'Eröffnungskarten', why: `${cards} Stellungen aus deinen Kursen sind wieder dran.`, href: 'eroeffnungen/karten', need: deck, min: Math.max(2, Math.round(deck * 0.3)) })
  const w = weakTheme(s), need = clamp(goal * 0.3, 5, 12)
  add(w && w.rate < 0.7 ? { kind: 'aufgaben', title: `Taktik: ${w.t.title}`, why: `Hier löst du ${Math.round(w.rate * 100)} % richtig. Das ist gerade dein schwächstes Motiv.`, href: `taktik/${w.t.id}/auto`, need, min: need }
    : { kind: 'aufgaben', title: 'Gemischte Taktik', why: 'Passt sich deiner Wertung an. Du weißt vorher nicht, welches Motiv kommt.', href: 'taktik/zufall/auto', need, min: need })
  const n = nextLine(s)
  if (left >= 3) add(n ? { kind: 'varianten', title: titleOf(n.course), why: `${n.mine ? 'Aus deinem Repertoire' : 'Schon begonnen'}: als Nächstes „${n.line.name}“ prüfen.`, href: `eroeffnungen/kurs/${n.course.id}/${n.line.id}`, need: 1, min: 3 }
    : { kind: 'varianten', title: 'Eine Eröffnung wählen', why: 'Mit einem kleinen Repertoire kennst du deine ersten Züge immer.', href: 'eroeffnungen', need: 1, min: 4 })
  const lesson = LESSONS.find((l) => !s.lessons[l.id]?.finished), eg = ENDGAMES.find((e) => !s.endgames[e.id]?.wins)
  const recent = s.games.some((g) => now.getTime() - g.date < 2 * 864e5), rest: PlanItem[] = [
    ...(lesson ? [{ kind: 'lektionen' as const, title: `Lektion: ${lesson.title}`, why: lesson.intro, href: `lernen/${lesson.id}`, need: 1, min: 7 }] : []),
    ...(eg ? [{ kind: 'endspiele' as const, title: `Endspiel: ${eg.title}`, why: eg.goal === 'win' ? 'Gewinne die Stellung gegen Stockfish.' : 'Halte die Stellung gegen Stockfish remis.', href: `endspiele/${eg.id}`, need: 1, min: 4 }] : []),
  ]
  const classic = MASTERS.find((g) => !s.masters[g.id])
  if (classic && dayNo % 3 === 0) rest.push({ kind: 'meister', title: `Meisterpartie: ${classic.title}`, why: `Rate die Züge von ${classic.hero === 'w' ? classic.white : classic.black} mit.`, href: `meister/${classic.id}`, need: 1, min: 8 })
  const game: PlanItem = { kind: 'partien', title: 'Eine Partie spielen', why: 'Danach zeigt dir das Review, woran du arbeiten kannst.', href: 'spielen', need: 1, min: 10 }
  if (!recent && left >= 8) add(game)
  for (const x of dayNo % 2 ? rest.reverse() : rest) if (left >= x.min - 2) add(x)
  if (recent && left >= 8) add(game)
  return items
}
export const doneOf = (s: Pick<State, 'days'>, x: PlanItem) => Math.min(x.need, s.days[today()]?.[x.kind] ?? 0)
/** Der Plan steht für einen Tag fest. Nur ein neuer Tag oder ein anderes Tagesziel erzeugt einen neuen. */
export const stale = (s: State) => !s.plan || s.plan.day !== today() || s.plan.goal !== s.settings.goal
export const secondsToday = (s: Pick<State, 'time'>, d = today()) => Object.values(s.time[d] ?? {}).reduce((a, b) => a + (b ?? 0), 0)

/** Erinnert an eine Sicherungsdatei, sobald etwas zu verlieren ist: nach fünf Trainingstagen, danach alle 30 Tage mit neuem Training. */
export const backupDue = (s: State, now = Date.now()) => { const since = Object.keys(s.days).filter((d) => +new Date(d + 'T23:59') > s.backup).length; return since >= 5 && now - s.backup > 30 * 864e5 }
