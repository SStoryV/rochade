import type { Color } from 'chess.js'
import { chance, isError } from './classify.ts'
import { CONCEPT, PLAN, phaseAt, phaseName, teach, type Lesson, type Level } from './tutor.ts'
import { isTactic, motifsOf, type MotifId } from './motifs.ts'
import type { PlanId } from './strategy.ts'
import type { GameReview, MoveReview, Phase } from './review.ts'

export type ChanceKind = 'taktik' | 'gewinnstellung' | 'verteidigung'
export interface Missed { r: MoveReview; kind: ChanceKind; title: string; lesson: Lesson }
export interface Moment { r: MoveReview; lesson: Lesson }
export interface Advice { title: string; text: string; href: string }
export interface Insight {
  lessons: Lesson[]
  turning: MoveReview | null
  best: { phase: Phase; acc: number } | null; worst: { phase: Phase; acc: number } | null
  missed: Missed[]
  good: Moment[]; bad: Moment[]
  train: Advice[]
}
export type Pattern = MotifId | PlanId

/** Der Zug, nach dem sich die Partie am stärksten gedreht hat. */
export function turningPoint(moves: MoveReview[]) {
  let top: MoveReview | null = null, most = 10
  for (const m of moves) { const a = chance(m.before, 'w'), b = chance(m.after, 'w'), cross = (a - 50) * (b - 50) < 0 || Math.abs(a - 50) < 10 || Math.abs(b - 50) < 10, v = m.loss * (cross ? 1.5 : 1); if (m.loss >= 10 && v > most) { most = v; top = m } }
  return top
}
/** Verpasst ist nur, was die Engine-Folge des besten Zugs belegt. Reine Einsteller zählen als Fehler, nicht als Chance. */
export function missedAt(r: MoveReview, lesson: Lesson): Missed | null {
  if (!r.bestUci || r.bestUci === r.uci || r.verdict === 'buch') return null
  const w = chance(r.before, r.mover), m = lesson.missed
  // Ein kurzes Matt auszulassen zählt auch dann, wenn die Stellung gewonnen bleibt.
  if (m?.id === 'matt' && m.mate! <= 4 && !(r.after.mate !== undefined && (r.after.mate > 0) === (r.mover === 'w') && Math.abs(r.after.mate) <= m.mate! + 1)) return { r, kind: 'taktik', title: `Matt in ${m.mate}`, lesson }
  if (r.loss < 5) return null
  if (m && m.id !== 'matt') return { r, kind: 'taktik', title: CONCEPT[m.id].title, lesson }
  if (w >= 85 && chance(r.after, r.mover) < 70) return { r, kind: 'gewinnstellung', title: 'Gewinnstellung nicht genutzt', lesson }
  if (lesson.punish && w >= 25 && threatened(r, lesson)) return { r, kind: 'verteidigung', title: 'Verteidigungszug übersehen', lesson }
  return null
}
/** Bestand die Drohung schon, bevor gezogen wurde? Geprüft, indem der Gegner aus derselben Stellung an den Zug kommt. */
function threatened(r: MoveReview, l: Lesson) {
  const f = r.fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'
  try { const ms = motifsOf(f.join(' '), r.afterLine); return !!l.punish && ms.some((m) => m.id === l.punish!.id && m.targets.every((t) => l.punish!.targets.some((x) => x.sq === t.sq))) } catch { return false }
}

/** Die drei Fragen: Was war gut, was war falsch, was üben? */
const known = new WeakMap<GameReview, Map<string, Insight>>(), keyOf = (me: Color | undefined, level: Level) => (me ?? '') + level
/** Liegt die Auswertung schon vor? Sie spielt jede Stellung mehrfach durch und dauert am Handy spürbar. */
export const hasInsight = (rev: GameReview, me: Color | undefined, level: Level) => !!known.get(rev)?.has(keyOf(me, level))
export function insight(rev: GameReview, me: Color | undefined, level: Level): Insight {
  const all = known.get(rev) ?? new Map<string, Insight>(), k = keyOf(me, level), hit = all.get(k); if (hit) return hit
  const made = build(rev, me, level); known.set(rev, all.set(k, made)); return made
}

function build(rev: GameReview, me: Color | undefined, level: Level): Insight {
  const lessons = rev.moves.map((r, i) => teach(r, { me, level, prev: rev.moves[i - 1] })), mine = (r: MoveReview) => !me || r.mover === me
  const own = rev.moves.filter(mine), at = (r: MoveReview): Moment => ({ r, lesson: lessons[r.ply] })
  const enough = me ? (Object.entries(rev.phases[me]) as [Phase, number | null][]).filter((x): x is [Phase, number] => x[1] !== null && own.filter((r) => phaseAt(r) === x[0]).length >= 3).sort((a, b) => b[1] - a[1]) : []
  const missed = own.flatMap((r) => missedAt(r, lessons[r.ply]) ?? [])
  const good = [...own.filter((r) => r.verdict === 'brillant'), ...own.filter((r) => r.verdict === 'grossartig'), ...own.filter((r) => r.verdict === 'beste' && isTactic(lessons[r.ply].own))].slice(0, 3).map(at)
  const bad = own.filter((r) => isError(r.verdict) || r.verdict === 'ungenau').sort((a, b) => b.loss - a.loss).slice(0, 3).map(at)
  return { lessons, turning: turningPoint(rev.moves), best: enough[0] ? { phase: enough[0][0], acc: enough[0][1] } : null, worst: enough.length > 1 ? { phase: enough.at(-1)![0], acc: enough.at(-1)![1] } : null, missed, good, bad, train: advice(own, lessons, me ? tasksOf(rev, me).length : 0) }
}
function advice(own: MoveReview[], lessons: Lesson[], tasks: number): Advice[] {
  const tac = new Map<MotifId, number>(), plan = new Map<PlanId, number>(), slips = own.filter((r) => r.loss >= 5 && r.verdict !== 'buch')
  for (const r of slips) { const l = lessons[r.ply], m = [l.missed, l.punish].find((x) => x && isTactic(x)); if (m) tac.set(m.id, (tac.get(m.id) ?? 0) + r.loss); else if (l.plan) plan.set(l.plan, (plan.get(l.plan) ?? 0) + r.loss) }
  const out: Advice[] = []
  const top = [...tac].sort((a, b) => b[1] - a[1]).slice(0, 2), best = [...plan].sort((a, b) => b[1] - a[1])[0]
  if (tasks) out.push({ title: 'Deine eigenen Fehler', text: `${tasks === 1 ? 'Eine Stellung' : `${tasks} Stellungen`} aus dieser Partie noch einmal lösen`, href: 'fehler' })
  for (const [id] of top) if (CONCEPT[id].theme) out.push({ title: `Taktik: ${CONCEPT[id].title}`, text: CONCEPT[id].spot, href: `taktik/${CONCEPT[id].theme}/auto` })
  if (best) out.push({ title: `Lektion: ${PLAN[best[0]].title}`, text: 'Das strategische Thema, das dich in dieser Partie am meisten gekostet hat', href: `lernen/${PLAN[best[0]].lesson}` })
  const end = slips.filter((r) => phaseAt(r) === 'endspiel'); if (end.length) out.push({ title: 'Lektion: Endspiel', text: `${end.length === 1 ? 'Ein Fehler' : `${end.length} Fehler`} im ${phaseName.endspiel}`, href: 'lernen/' + (/[rR]/.test(end[0].fen.split(' ')[0]) ? 'turmendspiele' : 'opposition') })
  return out.slice(0, 4)
}
/** Zerlegt eigene Fehler in Aufgaben. Theoriezüge und reine Geschmacksfragen werden keine Aufgaben. */
export function tasksOf(rev: GameReview, me: Color) {
  return rev.moves.flatMap((r, i) => {
    if (r.mover !== me || !r.bestSan || r.bestUci === r.uci || r.verdict === 'buch') return []
    const l = teach(r, { me, prev: rev.moves[i - 1] }), miss = missedAt(r, l), m = [l.missed, l.punish].find((x) => x && isTactic(x)) ?? null
    if (!isError(r.verdict) && !miss) return []
    return [{ fen: r.fen, played: r.san, expected: r.bestSan, verdict: r.verdict, pattern: (m?.id ?? l.plan ?? undefined) as Pattern | undefined, tactical: !!m || !!l.missed || !!l.punish, missed: !!miss, phase: phaseAt(r), line: r.bestLine, reply: r.afterLine.slice(0, 4), ply: r.ply }]
  })
}
export type Task = ReturnType<typeof tasksOf>[number]
