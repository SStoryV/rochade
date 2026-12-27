export interface Card { box: number; due: number; reps: number; lapses: number; last: number }
const DAY = 86400000
/** Abstand in Tagen je Stufe. Stufe 0 kommt nach zehn Minuten wieder. */
export const INTERVALS = [0, 1, 3, 7, 16, 35, 90]
export const MASTERED_BOX = 3

/** Richtig: eine Stufe höher. Falsch: zwei Stufen zurück und bald erneut. */
export function review(card: Card | undefined, ok: boolean, now = Date.now()): Card {
  const c = card ?? { box: 0, due: 0, reps: 0, lapses: 0, last: 0 }
  const early = !!card && ok && now < c.due
  const box = ok ? (early ? c.box : Math.min(INTERVALS.length - 1, c.box + 1)) : Math.max(0, c.box - 2)
  const due = early ? c.due : box === 0 || !ok ? now + 600000 : now + INTERVALS[box] * DAY
  return { box, due, reps: c.reps + 1, lapses: c.lapses + (ok ? 0 : 1), last: now }
}
/** Mit Tipp gelöst: Die Stufe bleibt, und morgen kommt die Karte wieder. */
export const helped = (card: Card | undefined, now = Date.now()): Card => ({ box: card?.box ?? 0, lapses: card?.lapses ?? 0, reps: (card?.reps ?? 0) + 1, due: now + DAY, last: now })
export const isDue = (c: Card, now = Date.now()) => c.due <= now
export const dueKeys = (cards: Record<string, Card>, now = Date.now()) =>
  Object.keys(cards).filter((k) => isDue(cards[k], now)).sort((a, b) => cards[b].lapses - cards[a].lapses || cards[a].due - cards[b].due)
