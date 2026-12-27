/** Springerlauf: mit möglichst wenigen Zügen zum Ziel, ohne auf ein besetztes oder gedecktes Feld zu springen. */
export type Foe = 'Q' | 'R' | 'B' | 'N' | 'P'
export interface KnightTask { from: string; to: string; foes: { sq: string; piece: Foe }[]; min: number }
const FILES = 'abcdefgh', ALL = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r))
const step = (sq: string, dx: number, dy: number) => { const x = FILES.indexOf(sq[0]) + dx, y = +sq[1] + dy; return x < 0 || x > 7 || y < 1 || y > 8 ? null : FILES[x] + y }
export const knightMoves = (sq: string) => [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].flatMap(([x, y]) => step(sq, x, y) ?? [])
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], RAYS = { Q: [...DIAG, ...LINE], R: LINE, B: DIAG }

/** Von wem ein Feld angegriffen wird. Die Gegner sind schwarz, Bauern schlagen nach unten. Der Springer selbst verstellt keine Linie. */
export function guards(foes: KnightTask['foes']): Map<string, string> {
  const by = new Map<string, string>(), full = new Set(foes.map((f) => f.sq)), put = (sq: string | null, from: string) => { if (sq && !by.has(sq)) by.set(sq, from) }
  for (const f of foes) {
    if (f.piece === 'P') { put(step(f.sq, -1, -1), f.sq); put(step(f.sq, 1, -1), f.sq); continue }
    if (f.piece === 'N') { for (const s of knightMoves(f.sq)) put(s, f.sq); continue }
    for (const [x, y] of RAYS[f.piece]) for (let s = step(f.sq, x, y); s; s = step(s, x, y)) { put(s, f.sq); if (full.has(s)) break }
  }
  return by
}
export function shortest(from: string, to: string, foes: KnightTask['foes']): string[] | null {
  const no = guards(foes), full = new Set(foes.map((f) => f.sq)), prev = new Map<string, string | null>([[from, null]])
  for (const queue = [from]; queue.length;) {
    const at = queue.shift()!
    if (at === to) { const path = []; for (let s: string | null = at; s; s = prev.get(s)!) path.unshift(s); return path }
    for (const n of knightMoves(at)) if (!prev.has(n) && !no.has(n) && !full.has(n)) { prev.set(n, at); queue.push(n) }
  }
  return null
}
interface Rule { foes: Foe[]; min: number; max: number }
/** Baut eine lösbare Aufgabe nach den Vorgaben. Findet sich keine, wird die Weglänge gelockert. */
export function makeTask(rule: Rule, rnd = Math.random, from?: string): KnightTask {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
  for (let tries = 0; ; tries++) {
    const start = from && tries < 200 ? from : pick(ALL), free = ALL.filter((s) => s !== start), min = tries < 1500 ? rule.min : 3
    const foes = rule.foes.map((piece) => { const sq = pick(piece === 'P' ? free.filter((s) => +s[1] > 2 && +s[1] < 8) : free); free.splice(free.indexOf(sq), 1); return { sq, piece } })
    const no = guards(foes); if (no.has(start)) continue
    const goals = free.flatMap((to) => { if (no.has(to)) return []; const p = shortest(start, to, foes); return p && p.length > min && p.length <= rule.max + 1 ? [{ to, min: p.length - 1 }] : [] })
    if (goals.length) return { from: start, foes, ...pick(goals) }
  }
}
export const SPEEDS = { leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer' } as const
export type Speed = keyof typeof SPEEDS
/** Aufgaben im Lauf auf Zeit. Mit jedem gelösten Ziel wird es innerhalb der Schwierigkeit anspruchsvoller. */
export function knightTask(solved: number, speed: Speed = 'mittel', rnd = Math.random, from?: string): KnightTask {
  const pool: Foe[] = speed === 'leicht' ? ['P', 'B', 'P'] : speed === 'mittel' ? ['R', 'B', 'P', 'P'] : ['R', 'B', 'N', 'P'], n = Math.min(speed === 'leicht' ? 2 : speed === 'mittel' ? 4 : 5, (speed === 'schwer' ? 3 : 1) + Math.floor(solved / 2))
  const foes = [...Array(n)].map((_, i): Foe => (i === 0 && (speed === 'schwer' || (speed === 'mittel' && solved > 1)) ? 'Q' : pool[Math.floor(rnd() * pool.length)]))
  return makeTask({ foes, min: speed === 'leicht' ? 2 : 3, max: speed === 'leicht' ? 4 : Math.min(6, (speed === 'schwer' ? 4 : 3) + Math.floor(solved / 3)) }, rnd, from)
}

export const CHAPTERS = [{ title: 'Erste Sprünge', text: 'Ein bis zwei Wächter, kurze Wege' }, { title: 'Umwege', text: 'Dame, Türme und Läufer sperren ganze Linien' }, { title: 'Durch die Lücke', text: 'Viele Wächter, lange Wege, wenige sichere Felder' }] as const
export const STAGES = 30
const STAGE_FOES: Foe[][] = [
  ['P'], ['P', 'P'], ['B'], ['R'], ['P', 'B'], ['N'], ['P', 'R'], ['Q'], ['B', 'B'], ['R', 'P', 'P'],
  ['Q', 'P'], ['R', 'B'], ['R', 'N', 'P'], ['Q', 'B'], ['B', 'B', 'N'], ['R', 'R'], ['Q', 'N'], ['R', 'B', 'P', 'P'], ['Q', 'R'], ['Q', 'P', 'P', 'P'],
  ['Q', 'B', 'N'], ['R', 'R', 'B'], ['Q', 'R', 'P'], ['Q', 'N', 'N'], ['R', 'R', 'B', 'N'], ['Q', 'B', 'B', 'P'], ['Q', 'R', 'N'], ['Q', 'R', 'B', 'P'], ['Q', 'Q'], ['Q', 'R', 'B', 'N'],
]
/** Fester Zufall, damit jede Stufe auf jedem Gerät dieselbe ist. */
const seeded = (a: number) => () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 2 ** 32 }
export function stage(n: number): KnightTask { const i = n - 1, part = Math.floor(i / 10); return makeTask({ foes: STAGE_FOES[i], min: [3, 4, 5][part] + (part && i % 10 > 5 ? 1 : 0), max: [4, 6, 9][part] }, seeded(n * 7919 + 17)) }
/** Drei Sterne für den kürzesten Weg ohne Fehltritt und Hilfe. Jeder Mangel kostet einen, einer bleibt immer. */
export const starsFor = (steps: number, min: number, slips: number, helped: boolean) => Math.max(1, 3 - (steps > min ? 1 : 0) - (steps > min + 2 || slips > 0 ? 1 : 0) - (helped ? 1 : 0))
export function fenOf(at: string, foes: KnightTask['foes']) {
  const on = new Map([[at, 'N'], ...foes.map((f) => [f.sq, f.piece.toLowerCase()] as const)])
  return [8, 7, 6, 5, 4, 3, 2, 1].map((r) => [...FILES].map((f) => on.get(f + r) ?? '1').join('').replace(/1+/g, (x) => String(x.length))).join('/') + ' w - - 0 1'
}
