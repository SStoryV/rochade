import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Microscope } from 'lucide-react'
import { Board } from './Board.tsx'
import { Bar, Dialog, Nav, San, Txt } from './common.tsx'
import { VIcon } from './VerdictIcon.tsx'
import { fmtScore, isError, VERDICT, VERDICTS, winPct } from '../chess/classify.ts'
import { explainMove, HARD } from '../chess/explain.ts'
import { moveNo } from '../chess/san.ts'
import type { GameReview, MoveReview, Phase } from '../chess/review.ts'
import type { Job } from '../state/analysis.ts'
import { sound } from '../ui.ts'

const PHASE: Record<Phase, string> = { eroeffnung: 'Eröffnung', mittelspiel: 'Mittelspiel', endspiel: 'Endspiel' }
export const gradeOf = (acc: number | null) => acc === null ? '–' : acc >= 95 ? 'Herausragend' : acc >= 88 ? 'Sehr stark' : acc >= 80 ? 'Stark' : acc >= 70 ? 'Solide' : acc >= 55 ? 'Wechselhaft' : 'Ausbaufähig'
export const badgeOf = (r: MoveReview) => ({ square: r.uci.slice(2, 4), verdict: r.verdict })
export const verdictSound = (r?: MoveReview | null) => { if (r?.verdict === 'brillant' || r?.verdict === 'grossartig') sound(r.verdict); else if (r?.verdict === 'patzer') sound('bad') }

/** Alle Angaben zu einem bewerteten Zug. */
export function MoveCard({ fen, r, onBest }: { fen: string; r: MoveReview; onBest?: () => void }) {
  const better = r.bestSan && r.bestUci !== r.uci ? r.bestSan : null
  return <div className={'mcard v-' + r.verdict} aria-live="polite">
    <div className="mhead"><VIcon v={r.verdict} size={38} quiet key={r.ply} /><div><b>{VERDICT[r.verdict].label}</b><small>{moveNo(r.ply)} <San san={r.san} /></small></div><span className="ev"><em>{fmtScore(r.before)}</em><ArrowRight size={14} aria-label="zu" /><em>{fmtScore(r.after)}</em></span></div>
    <p><Txt>{explainMove(fen, r)}</Txt></p>
    <dl><div><dt>Gespielt</dt><dd><San san={r.san} /></dd></div><div><dt>Beste Wahl</dt><dd>{better ? onBest ? <button className="link" onClick={onBest}><San san={better} /></button> : <San san={better} /> : <San san={r.san} />}</dd></div><div><dt>Objektiv</dt><dd>{VERDICT[r.quality].label}{r.loss >= 0.5 && `, −${Math.max(1, Math.round(r.loss))} % Gewinnchance`}</dd></div>{r.loss < 10 && !r.san.endsWith('#') && r.verdict !== 'buch' && r.verdict !== 'erzwungen' && <div><dt>Für den Gegner</dt><dd>{HARD[r.hard]}</dd></div>}</dl>
  </div>
}

/** Analysefenster zu einem Zug: Stellung, Urteil, bessere Alternative. */
export function MoveDialog({ review, fens, ply, flip, onPly, onClose, onBoard }: { review: GameReview; fens: string[]; ply: number; flip?: boolean; onPly: (p: number) => void; onClose: () => void; onBoard?: () => void }) {
  const [alt, setAlt] = useState(false), r = review.moves[ply], go = (p: number) => onPly(Math.max(0, Math.min(review.moves.length - 1, p)))
  useEffect(() => { setAlt(false); verdictSound(r) }, [ply])
  if (!r) return null
  const better = r.bestUci && r.bestUci !== r.uci ? r.bestUci : null
  return <Dialog title="Zuganalyse" onClose={onClose}><div className="mdlg">
    {alt && better ? <Board fen={fens[ply]} flip={flip} arrows={[{ from: better.slice(0, 2), to: better.slice(2, 4), tone: 'best' }, { from: r.uci.slice(0, 2), to: r.uci.slice(2, 4), tone: 'bad' }]} /> : <Board fen={fens[ply + 1]} flip={flip} last={r.uci} badge={badgeOf(r)} />}
    <div className="mside"><MoveCard fen={fens[ply]} r={r} onBest={better ? () => setAlt(!alt) : undefined} />
      <div className="actions">{better && <button className={'btn' + (alt ? ' on' : '')} aria-pressed={alt} onClick={() => setAlt(!alt)}>{alt ? 'Gespielten Zug zeigen' : 'Besseren Zug zeigen'}</button>}{onBoard && <button className="btn quiet" onClick={onBoard}><Microscope size={16} />Am Brett ausprobieren</button>}</div>
      <Nav onFirst={() => go(0)} onPrev={() => go(ply - 1)} onNext={() => go(ply + 1)} onLast={() => go(1e9)} /></div>
  </div></Dialog>
}

export function JobBar({ job, onRetry }: { job: Job; onRetry: () => void }) {
  return job.error ? <p className="error" role="alert">{job.error} <button className="link" onClick={onRetry}>Noch einmal versuchen</button></p>
    : <div className="prog" role="status"><span>Jeder Zug wird bewertet, {Math.round(job.part * 100)} %</span><Bar value={job.part} /></div>
}

/** Zählung aller Bewertungen für beide Seiten. */
export function Tally({ rev, names }: { rev: GameReview; names: { w: string; b: string } }) {
  return <table className="tally"><thead className="sr"><tr><th>{names.w}</th><th>Bewertung</th><th>{names.b}</th></tr></thead><tbody>{VERDICTS.filter((v) => rev.counts.w[v] + rev.counts.b[v] > 0 || ['brillant', 'grossartig', 'beste', 'exzellent', 'gut', 'buch', 'ungenau', 'fehler', 'gewinnverpasst', 'patzer'].includes(v)).map((v) => <tr key={v} className={rev.counts.w[v] + rev.counts.b[v] ? '' : 'nil'}><td>{rev.counts.w[v]}</td><th scope="row"><VIcon v={v} size={20} quiet />{VERDICT[v].plural}</th><td>{rev.counts.b[v]}</td></tr>)}</tbody></table>
}
/** Verlauf der Gewinnchancen. Ziehen oder Tippen wählt einen Zug. */
export function Graph({ rev, at, onPick, names }: { names?: { w: string; b: string }; rev: GameReview; at: number; onPick: (i: number) => void }) {
  const n = rev.moves.length, w = 100, pts = rev.moves.map((m, i) => [n > 1 ? (i / (n - 1)) * w : 50, 100 - winPct(m.after)]), line = pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L'), box = useRef<HTMLDivElement>(null)
  const pick = (e: React.PointerEvent) => { const b = box.current!.getBoundingClientRect(); onPick(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))) }
  return <div className="review">
    <div className="graph" ref={box} onPointerDown={pick} role="img" aria-label="Bewertungsverlauf der Partie">{names && <><small className="gb">{names.b}</small><small className="gw">{names.w}</small></>}<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path className="area" d={`M0 100L${line}L${w} 100Z`} /><path className="ln" d={`M${line}`} /><path className="mid" d="M0 50H100" />{at >= 0 && <path className="cur" d={`M${pts[at][0]} 0V100`} />}</svg>
      {rev.moves.map((m, i) => (isError(m.verdict) || m.verdict === 'brillant' || m.verdict === 'grossartig') && <i key={i} className={'v-' + m.verdict} style={{ left: pts[i][0] + '%', top: Math.max(4, Math.min(96, pts[i][1])) + '%' }} />)}</div>
  </div>
}


/** Zusammenfassung einer Partie: Leistung, Zählung beider Seiten, Schlüsselmomente. */
export function Summary({ rev, names, me, onPick }: { rev: GameReview; names: { w: string; b: string }; me?: 'w' | 'b'; onPick: (ply: number) => void }) {
  const sides = ['w', 'b'] as const, mine = (m: MoveReview) => !me || m.mover === me
  const slips = rev.moves.filter((m) => isError(m.verdict)).sort((a, b) => b.loss - a.loss), turn = slips[0], star = rev.moves.find((m) => mine(m) && m.verdict === 'brillant') ?? rev.moves.find((m) => mine(m) && m.verdict === 'grossartig')
  const ph = me && (Object.entries(rev.phases[me]) as [Phase, number | null][]).filter((x): x is [Phase, number] => x[1] !== null).sort((a, b) => b[1] - a[1])
  return <div className="sum">
    <div className="acc">{sides.map((k) => <div key={k} className={me === k ? 'me' : ''}><span><i className={'dotc ' + k} />{names[k]}</span><b>{rev.accuracy[k]?.toFixed(1).replace('.', ',') ?? '–'} %</b><small>{gradeOf(rev.accuracy[k])}</small></div>)}</div>
    {ph && ph.length > 1 && ph[0][1] - ph.at(-1)![1] >= 3 && <p className="muted small">Am genauesten warst du in der Phase {PHASE[ph[0][0]]} ({ph[0][1].toFixed(0)} %), am ungenauesten in der Phase {PHASE[ph.at(-1)![0]]} ({ph.at(-1)![1].toFixed(0)} %).</p>}
    <Tally rev={rev} names={names} />
    {(star || turn) && <div className="keys">{star && <button onClick={() => onPick(star.ply)}><VIcon v={star.verdict} size={26} quiet /><span><small>Bester Moment</small><b>{moveNo(star.ply)} <San san={star.san} /></b></span></button>}{turn && <button onClick={() => onPick(turn.ply)}><VIcon v={turn.verdict} size={26} quiet /><span><small>Wendepunkt</small><b>{moveNo(turn.ply)} <San san={turn.san} /></b></span></button>}</div>}
  </div>
}
