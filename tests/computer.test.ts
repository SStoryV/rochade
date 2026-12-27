import { expect, test } from 'vitest'
import { computerMove } from '../src/chess/computer.ts'
import { LEVELS } from '../src/chess/uci.ts'
import { endOf, replay, START_FEN } from '../src/chess/tree.ts'
import type { Analysis } from '../src/chess/engine.ts'

const l1 = LEVELS[0], l8 = LEVELS[7], best = (b: string | null): Analysis => ({ lines: [], best: b })
test('Computerzug ist immer legal, sonst folgt ein zweiter Anlauf', async () => {
  for (const bad of [null, '(none)', 'e2e4', 'xx']) { let n = 0; expect(await computerMove(async () => best(n++ ? 'e7e5' : bad), START_FEN, ['e2e4'], l8)).toBe('e7e5'); expect(n).toBe(2) }
  let n = 0; const wrong = { lines: [{ depth: 1, cp: 0, pv: ['a1a8'] }], best: 'a1a8' }; expect(await computerMove(async () => (n++ ? best('g1f3') : wrong), START_FEN, [], l1)).toBe('g1f3')
})
test('Bleibt Stockfish stumm, gibt es einen Fehler statt Stillstand', async () => { await expect(computerMove(async () => best(null), START_FEN, [], l8)).rejects.toThrow('keinen Zug') })
test('Abbruch und Partieende liefern keinen Zug', async () => {
  const ac = new AbortController(); expect(await computerMove(async () => { ac.abort(); return best('e2e4') }, START_FEN, [], l8, ac.signal)).toBeNull()
  let n = 0; expect(await computerMove(async () => { n++; return best(null) }, START_FEN, 'f2f3 e7e5 g2g4 d8h4'.split(' '), l8)).toBeNull(); expect(n).toBe(0)
})
test('Alle Arten von Partieende', () => {
  expect(endOf(replay('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'.split(' ')))).toBeNull()
  expect(endOf(replay('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' ')))?.reason).toBe('wiederholung')
  expect(endOf(replay(['a2a3'], '7k/8/8/8/8/8/R4K2/8 w - - 98 80'))).toBeNull(); expect(endOf(replay(['a2a3'], '7k/8/8/8/8/8/R4K2/8 w - - 99 80'))?.reason).toBe('50zuege')
  expect(endOf(replay(['g5g6'], '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1'))?.reason).toBe('patt'); expect(endOf(replay(['f2e2'], '7k/8/8/8/8/8/4rK2/8 w - - 0 1'))?.reason).toBe('material')
  // Matt mit dem 100. Halbzug geht vor.
  expect(endOf(replay(['a1a8'], '6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 80'))).toMatchObject({ result: '1-0', reason: 'matt' })
})
