import { afterEach, describe, expect, it, vi } from 'vitest'

/** Nachbau eines Stockfish-Workers: Er antwortet, bis er auf Befehl abstürzt. */
class Fake {
  static all: Fake[] = []; static die = false
  onmessage: ((e: { data: string }) => void) | null = null; onerror: ((e: { message: string }) => void) | null = null; dead = false; log: string[] = []
  constructor() { Fake.all.push(this) }
  terminate() { this.dead = true }
  postMessage(m: string) {
    this.log.push(m); const say = (data: string) => setTimeout(() => !this.dead && this.onmessage?.({ data }))
    if (m === 'uci') say('uciok')
    if (m.startsWith('go')) { if (Fake.die) { Fake.die = false; setTimeout(() => this.onerror?.({ message: 'abgestürzt' })) } else { say('info depth 5 multipv 1 score cp 30 pv e2e4 e7e5'); say('bestmove e2e4') } }
  }
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const load = async () => { Fake.all = []; Fake.die = false; vi.resetModules(); vi.stubGlobal('Worker', Fake); vi.stubGlobal('window', globalThis); return (await import('../src/chess/engine.ts')).engine }
afterEach(() => vi.unstubAllGlobals())

describe('Stockfish-Anbindung', () => {
  it('viele Suchen teilen sich einen Prozess und laufen nacheinander', async () => {
    const e = await load(), r = await Promise.all([1, 2, 3, 4].map(() => e.search(START, { depth: 5 }))); expect(r.map((x) => x.best)).toEqual(Array(4).fill('e2e4')); expect(Fake.all).toHaveLength(1)
  })
  it('ein Absturz beendet nur die laufende Suche, die nächste startet neu', async () => {
    const e = await load(); Fake.die = true; const a = e.search(START, { depth: 5 }).catch((x: Error) => x.message), b = e.search(START, { depth: 5 }); expect(await a).toContain('abgestürzt'); expect((await b).best).toBe('e2e4'); expect(Fake.all).toHaveLength(2); expect(Fake.all[0].dead).toBe(true)
  })
  it('ein Absturz im Leerlauf bleibt ohne Folgen', async () => { const e = await load(); await e.search(START, { depth: 5 }); Fake.all[0].onerror!({ message: 'x' }); expect((await e.search(START, { depth: 5 })).best).toBe('e2e4') })
})
