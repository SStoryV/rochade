import { pieceUrl } from '../web.ts'
import { useStore } from '../state/store.ts'
import { boardStyle } from '../ui.ts'

/** Statisches Vorschaubrett ohne Interaktion. */
export function Mini({ fen, flip }: { fen: string; flip?: boolean }) {
  const { settings: st } = useStore(), cells: [string, number, number][] = []
  fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) if (/\d/.test(ch)) f += +ch; else { cells.push([(ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(), flip ? 7 - f : f, flip ? 7 - r : r]); f++ } })
  return <div className="mini" style={boardStyle(st.board)} aria-hidden="true">{cells.map(([c, x, y]) => <i key={c + x + y} style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%`, backgroundImage: pieceUrl(st.pieces, c) }} />)}</div>
}
