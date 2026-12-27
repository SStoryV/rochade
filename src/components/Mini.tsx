import { memo } from 'react'
import { pieceUrl } from '../web.ts'
import { usePick } from '../state/store.ts'
import { boardStyle } from '../ui.ts'

/** Statisches Vorschaubrett ohne Interaktion. Es zeichnet sich nur neu, wenn Stellung, Brett oder Figuren wechseln. */
export const Mini = memo(function Mini({ fen, flip, big }: { fen: string; flip?: boolean; /** Volle Auflösung für große Vorschauen. */ big?: boolean }) {
  const board = usePick((s) => s.settings.board), pieces = usePick((s) => s.settings.pieces), cells: [string, number, number][] = []
  fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) if (/\d/.test(ch)) f += +ch; else { cells.push([(ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(), flip ? 7 - f : f, flip ? 7 - r : r]); f++ } })
  return <div className={'mini' + (big ? ' big' : '')} style={boardStyle(board, !big)} aria-hidden="true">{cells.map(([c, x, y]) => <i key={c + x + y} style={{ left: `${x * 12.5}%`, top: `${y * 12.5}%`, backgroundImage: pieceUrl(pieces, c) }} />)}</div>
})
