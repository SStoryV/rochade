import type { Task } from '../chess/insight.ts'
import { CONCEPT, PLAN } from '../chess/tutor.ts'
import type { MotifId } from '../chess/motifs.ts'
import type { PlanId } from '../chess/strategy.ts'
import { review, type Card } from './srs.ts'
import type { Mistake, State } from './store.ts'

export const keyOf = (m: { fen: string; played: string }) => m.fen.split(' ').slice(0, 4).join(' ') + '|' + m.played
export const cardKey = (k: string) => 'fehler:' + k
export const CATS = [
  { id: 'alle', title: 'Alle Fehler', text: 'Gemischt, das Wichtigste zuerst', has: () => true },
  { id: 'patzer', title: 'Meine Patzer', text: 'Züge, die die Partie gekippt haben', has: (m: Mistake) => m.task?.verdict === 'patzer' || m.task?.verdict === 'gewinnverpasst' },
  { id: 'fehler', title: 'Meine Fehler', text: 'Klare Fehler unterhalb eines Patzers', has: (m: Mistake) => m.task?.verdict === 'fehler' },
  { id: 'chancen', title: 'Verpasste Chancen', text: 'Gewinnzüge, die auf dem Brett lagen', has: (m: Mistake) => !!m.task?.missed },
  { id: 'taktik', title: 'Taktische Schwächen', text: 'Gabeln, Fesselungen, ungedeckte Figuren', has: (m: Mistake) => !!m.task?.tactical },
  { id: 'strategie', title: 'Strategische Schwächen', text: 'Entwicklung, Königsschutz, Pläne', has: (m: Mistake) => !!m.task && !m.task.tactical && m.task.phase !== 'endspiel' },
  { id: 'endspiel', title: 'Endspielfehler', text: 'Fehler mit wenigen Figuren', has: (m: Mistake) => m.task?.phase === 'endspiel' },
] as const
export const patternName = (p?: string) => (p ? CONCEPT[p as MotifId]?.title ?? PLAN[p as PlanId]?.title ?? null : null)

/** Wie oft dieses Muster in den letzten 90 Tagen in eigenen Partien schiefging. Wiederholte Einzelfehler zählen mit. */
export function frequency(m: Mistake, all: Mistake[], now = Date.now()) {
  if (!m.task?.pattern) return m.count
  return Math.max(m.count, all.reduce((a, x) => a + (x.task?.pattern === m.task!.pattern && now - x.last < 90 * 864e5 ? x.count : 0), 0))
}
/** Häufige Muster kommen früher wieder: Bei drei Wiederholungen halbiert sich der Abstand, bei fünf und mehr ist er ein Drittel. */
export const shrink = (freq: number) => 1 / (1 + 0.5 * Math.min(4, Math.max(0, freq - 1)))
export function nextCard(card: Card | undefined, ok: boolean, freq: number, now = Date.now()): Card {
  const c = review(card, ok, now); return ok && c.due > now + 864e5 ? { ...c, due: Math.round(now + Math.max(864e5, (c.due - now) * shrink(freq))) } : c
}
/** Fällige zuerst, darunter häufige Muster und schwere Fehler. Danach das, was als Nächstes fällig wird. */
export function queue(s: Pick<State, 'mistakes' | 'srs'>, cat = 'alle', now = Date.now(), gameId?: string) {
  const all = Object.values(s.mistakes).filter((m) => m.task), has = (CATS.find((c) => c.id === cat) ?? CATS[0]).has
  return all.filter((m) => has(m) && (!gameId || m.games?.some((g) => g.startsWith(gameId + ':')))).map((m) => { const c = s.srs[cardKey(keyOf(m))]; return { m, key: keyOf(m), due: !c || c.due <= now, at: c?.due ?? 0, w: frequency(m, all, now) * 2 + (c?.lapses ?? 0) * 3 + (m.task!.verdict === 'patzer' ? 2 : 0) } })
    .sort((a, b) => +b.due - +a.due || (a.due ? b.w - a.w : a.at - b.at))
}
/** Trägt Aufgaben ein. Dieselbe Stelle derselben Partie zählt nur einmal, auch nach erneuter Analyse. */
export function addTasks(s: State, gameId: string, tasks: Task[], seenBefore: boolean, now = Date.now()) {
  for (const { ply, line, reply, fen, played, expected, ...t } of tasks) {
    const k = keyOf({ fen, played }), old = s.mistakes[k], tag = `${gameId}:${ply}`, known = !!old?.games?.includes(tag) || (seenBefore && !!old && !old.games)
    s.mistakes[k] = { fen, played, expected, source: 'Partie', count: known ? old!.count : (old?.count ?? 0) + 1, last: known ? old!.last : now, games: [...new Set([...(old?.games ?? []), tag])].slice(-8), task: { ...t, line, reply } }
    const ck = cardKey(k), card = s.srs[ck]
    // Ein Fehler, der wieder passiert, ist nicht gelernt und kommt sofort zurück.
    if (!card) s.srs[ck] = { box: 0, due: now, reps: 0, lapses: 0, last: 0 }; else if (!known) s.srs[ck] = { ...card, box: Math.max(0, card.box - 2), due: now, lapses: card.lapses + 1 }
  }
  trim(s)
}
export function trim(s: State, max = 400) {
  const keys = Object.keys(s.mistakes); if (keys.length <= max) return
  for (const k of keys.sort((a, b) => s.mistakes[a].last - s.mistakes[b].last).slice(0, keys.length - max)) { delete s.mistakes[k]; delete s.srs[cardKey(k)] }
}
