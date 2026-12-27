import { ENDGAMES } from '../content/endgames.ts'
import type { State } from './store.ts'
/** Nächste offene Stellung nach der angegebenen, sonst die erste offene. */
export const nextEndgame = (s: Pick<State, 'endgames'>, id?: string) => { const i = ENDGAMES.findIndex((e) => e.id === id), rest = [...ENDGAMES.slice(i + 1), ...ENDGAMES.slice(0, Math.max(0, i))]; return rest.find((e) => !s.endgames[e.id]?.wins) ?? rest[0] }
