import type { Course, CourseLine } from '../chess/course.ts'
import type { State } from './store.ts'

/** 0 neu, 1 angefangen, 2 einmal durchgespielt, 3 einmal fehlerfrei und ohne Tipp gespielt. */
export type Step = 0 | 1 | 2 | 3
export type Tone = 'neu' | 'rot' | 'gelb' | 'gruen'
export const TONES: Tone[] = ['neu', 'rot', 'gelb', 'gruen']
const WEIGHT = [0, 0.15, 0.5, 1]
type Saved = Pick<State, 'lines' | 'srs'>

export function stepOf(s: Saved, l: Pick<CourseLine, 'courseId' | 'id'>): Step {
  const key = `line:${l.courseId}/${l.id}`, x = s.lines[key], card = s.srs[key]
  if (x?.perfect || x?.clean || (card?.box ?? 0) > 0) return 3
  return x?.guided || x?.tests || card ? 2 : x ? 1 : 0
}
export interface Stand { done: number; total: number; value: number; tone: Tone }
/** Stand eines Kurses. Rot bis zum ersten Drittel, Grün erst, wenn jede Variante geschafft ist. */
export function standOf(s: Saved, c: Pick<Course, 'lines'>): Stand {
  const steps = c.lines.map((l) => stepOf(s, l)), total = steps.length, done = steps.filter((x) => x === 3).length, value = total ? steps.reduce<number>((a, x) => a + WEIGHT[x], 0) / total : 0
  return { done, total, value, tone: !value ? 'neu' : done === total ? 'gruen' : value < 1 / 3 ? 'rot' : 'gelb' }
}
