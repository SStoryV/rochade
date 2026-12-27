import { MASTERS, type MasterGame } from '../content/masters.ts'
import type { State } from './store.ts'

/** Punkte für einen geratenen Zug. loss: Verlust an Gewinnwahrscheinlichkeit gegenüber dem besten Zug. */
export const pointsFor = (match: boolean, loss: number, helped: boolean) => (helped ? (match ? 1 : 0) : match ? 3 : loss < 2 ? 2 : loss < 5 ? 1 : 0)
export const percentOf = (points: number[]) => points.length ? Math.round((points.reduce((a, b) => a + b, 0) / (points.length * 3)) * 100) : 0
export const nextMaster = (s: Pick<State, 'masters'>, id?: string): MasterGame => { const i = MASTERS.findIndex((g) => g.id === id), rest = [...MASTERS.slice(i + 1), ...MASTERS.slice(0, Math.max(0, i))]; return rest.find((g) => !s.masters[g.id]) ?? rest[0] }
export const heroOf = (g: MasterGame) => (g.hero === 'w' ? g.white : g.black)
export const surname = (name: string) => name.split(' ').at(-1)!
