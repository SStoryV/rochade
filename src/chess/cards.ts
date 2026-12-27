import { epd, type Course } from './course.ts'
import { heroToMove } from './training.ts'
import { MASTERED_BOX, type Card } from '../state/srs.ts'

/** Eine Stellung aus den Kursen, in der man selbst am Zug ist. Jeder Kurszug zählt als richtig. */
export interface OpeningCard { key: string; fen: string; last: string; /** Der Weg zur Stellung, wird erst nach der Antwort gezeigt. */ way: string[]; side: 'w' | 'b'; /** Zugnummer der Stellung. */ move: number; course: Course; line: string; lineId: string; answers: { san: string; uci: string; text: string }[]; wrong: { san: string; text: string }[] }
export const DEPTHS = { kurz: 5, mittel: 8, alles: 99 } as const
export type Depth = keyof typeof DEPTHS

/** Alle Stellungen ab dem dritten Zug. Zugumstellungen und gemeinsame Anfänge ergeben nur eine Karte. */
export function deckOf(list: Course[], depth: Depth = 'alles'): OpeningCard[] {
  const deck = new Map<string, OpeningCard>()
  for (const c of list) for (const l of c.lines) for (let i = 4; i < l.sans.length; i++) {
    const move = (i >> 1) + 1; if (!heroToMove(c.side, i) || move > DEPTHS[depth]) continue
    const e = epd(l.fens[i]), key = c.side + e, card = deck.get(key) ?? { key, fen: l.fens[i], last: l.ucis[i - 1], way: l.sans.slice(0, i), side: c.side, move, course: c, line: l.name, lineId: l.id, answers: [], wrong: [] }
    if (!card.answers.some((a) => a.uci === l.ucis[i])) card.answers.push({ san: l.sans[i], uci: l.ucis[i], text: c.comments[epd(l.fens[i + 1])] ?? '' })
    for (const w of l.wrong) if (epd(w.fen) === e && !card.wrong.some((x) => x.san === w.san)) card.wrong.push({ san: w.san, text: w.text })
    deck.set(key, card)
  }
  return [...deck.values()]
}
export function deckStats(deck: OpeningCard[], srs: Record<string, Card>, now = Date.now()) {
  let fresh = 0, due = 0, safe = 0
  for (const c of deck) { const x = srs[c.key]; if (!x) fresh++; else { if (x.due <= now) due++; if (x.box >= MASTERED_BOX) safe++ } }
  return { all: deck.length, fresh, due, safe, open: deck.length - fresh - safe }
}
const mix = <T,>(a: T[], rnd: () => number) => a.map((x) => [rnd(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1])
/** Erst Fälliges mit den meisten Aussetzern, dann Neues von den frühen Zügen her, dann, was am frühesten wieder ansteht. */
export function deal(deck: OpeningCard[], srs: Record<string, Card>, n: number, now = Date.now(), rnd = Math.random): OpeningCard[] {
  const all = mix(deck, rnd), due = all.filter((c) => srs[c.key]?.due <= now).sort((a, b) => srs[b.key].lapses - srs[a.key].lapses), fresh = all.filter((c) => !srs[c.key]).sort((a, b) => a.move - b.move), rest = all.filter((c) => srs[c.key]?.due > now).sort((a, b) => srs[a.key].due - srs[b.key].due)
  return mix([...due, ...fresh, ...rest].slice(0, n), rnd)
}
