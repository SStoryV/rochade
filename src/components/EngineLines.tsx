import type { Analysis } from '../chess/engine.ts'
import { fmtScore } from '../chess/classify.ts'
import { pvToSan } from '../chess/uci.ts'
import { finalScore } from '../chess/tree.ts'
import { San } from './common.tsx'

export function EngineLines({ fen, an, on, paused, onToggle, onMove }: { paused?: boolean; fen: string; an: Analysis & { error?: string }; on: boolean; onToggle: () => void; onMove: (uci: string) => void }) {
  const ply = (Number(fen.split(' ')[5]) - 1) * 2 + (fen.split(' ')[1] === 'b' ? 1 : 0)
  const done = finalScore(fen)
  return <div className="engine">
    <div className="eng-head"><button role="switch" aria-checked={on} className={'switch' + (on ? ' on' : '')} onClick={onToggle}><i />Stockfish 19</button>{on && an.lines[0] && <span className="muted small">Tiefe {an.lines[0].depth}{an.nps ? `, ${(an.nps / 1e6).toFixed(1).replace('.', ',')} Mio. Stellungen/s` : ''}</span>}</div>
    {on && an.error && <p className="error">{an.error}</p>}
    {on && !an.error && an.lines.map((l, i) => <button key={i} className="pv" onClick={() => onMove(l.pv[0])}><b className={(l.mate ?? l.cp ?? 0) >= 0 ? 'w' : 'b'}>{fmtScore(l)}</b><span>{pvToSan(fen, l.pv, 12).map((s, k) => <span key={k}>{(ply + k) % 2 === 0 ? `${(ply + k) / 2 + 1}. ` : k === 0 ? `${Math.floor(ply / 2) + 1}… ` : ''}<San san={s} /> </span>)}</span></button>)}
    {on && !an.error && !an.lines.length && <p className="muted small">{done ? (done.mate ? `Matt. ${done.mate > 0 ? 'Weiß' : 'Schwarz'} hat gewonnen.` : 'Remis. Hier geht es nicht weiter.') : paused ? 'Pausiert, solange die Drohung angezeigt wird.' : 'Rechnet …'}</p>}
  </div>
}
