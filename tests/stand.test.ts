import { expect, test } from 'vitest'
import { standOf, stepOf } from '../src/state/stand.ts'

const course = { lines: ['a', 'b', 'c', 'd'].map((id) => ({ id, courseId: 'x' })) } as never
const st = (o: Record<string, [guided: number, tests: number, perfect: number, clean?: number]>, srs = {}) => ({ srs, lines: Object.fromEntries(Object.entries(o).map(([k, [guided, tests, perfect, clean]]) => ['line:x/' + k, { guided, tests, perfect, clean }])) }) as never

test('Ampel: grau, rot, gelb, grün', () => {
  expect(standOf(st({}), course)).toEqual({ done: 0, total: 4, value: 0, tone: 'neu' })
  expect(standOf(st({ a: [0, 0, 0] }), course).tone).toBe('rot')
  expect(standOf(st({ a: [1, 0, 0, 1] }), course)).toMatchObject({ done: 1, value: 0.25, tone: 'rot' })
  expect(standOf(st({ a: [0, 1, 1], b: [1, 0, 0] }), course)).toMatchObject({ done: 1, tone: 'gelb' })
  expect(standOf(st({ a: [0, 1, 1], b: [0, 1, 1], c: [0, 1, 1], d: [4, 2, 0] }), course)).toMatchObject({ done: 3, tone: 'gelb' })
  expect(standOf(st({ a: [0, 1, 1], b: [0, 1, 1], c: [0, 1, 1], d: [1, 0, 0, 1] }), course)).toMatchObject({ done: 4, value: 1, tone: 'gruen' })
})
test('Geschafft bleibt geschafft, ein vergessener Zug nimmt nichts weg', () => {
  const l = { courseId: 'x', id: 'a' }
  expect(stepOf(st({ a: [0, 3, 1] }, { 'line:x/a': { box: 0, due: 0, reps: 3, lapses: 2, last: 1 } }), l)).toBe(3)
  expect(stepOf(st({}, { 'line:x/a': { box: 3, due: 0, reps: 3, lapses: 0, last: 1 } }), l)).toBe(3)
  expect(stepOf(st({}, { 'line:x/a': { box: 0, due: 0, reps: 1, lapses: 1, last: 1 } }), l)).toBe(2)
})
test('ohne Varianten bleibt ein Kurs grau', () => expect(standOf(st({}), { lines: [] } as never).tone).toBe('neu'))
