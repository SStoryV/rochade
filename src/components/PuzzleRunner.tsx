import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Check, Eye, Lightbulb, Microscope, TriangleAlert } from 'lucide-react'
import { Mascot } from './Art.tsx'
import { Board, type Arrow, type BoardMove } from './Board.tsx'
import { MoveList, San, Txt } from './common.tsx'
import { describeMove, describeSolution } from '../chess/describe.ts'
import { THEMES } from '../data.ts'
import { addMistake, markSolved, recordPuzzle } from '../state/store.ts'
import { go, moveSound, sound } from '../ui.ts'
import { isError, VERDICT, type Verdict } from '../chess/classify.ts'
import { pvToSan } from '../chess/uci.ts'
import { rateMove } from '../chess/rate.ts'
import type { MoveReview } from '../chess/review.ts'
import { VIcon } from './VerdictIcon.tsx'
import { verdictSound } from './Verdict.tsx'
import { checkPuzzleMove } from '../chess/puzzle.ts'

/** setup: Zug des Gegners, der die Aufgabe einleitet. solution: eigener Zug, Antwort, eigener Zug ... */
export interface PuzzleItem { id: string; fen: string; setup?: string; solution: string[]; rating: number; themes: string[] }
const split = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })

/** Sagt, warum ein Versuch nicht reicht, ohne die Lösung zu verraten. */
function slipText(r: MoveReview) {
  const c = new Chess(r.fen); c.move(r.san); const reply = isError(r.verdict) && r.reply ? pvToSan(c.fen(), [r.reply])[0] : ''
  return reply ? `Der Gegner hat ${reply}. ${describeMove(c.fen(), reply)}` : r.loss < 2 ? 'Stockfish hält den Zug für fast gleichwertig. Die Aufgabe sucht aber eine andere Lösung.' : r.loss < 5 ? 'Der Zug ist spielbar, es gibt aber etwas deutlich Besseres oder Schnelleres.' : 'Es gibt etwas Stärkeres.'
}

export function PuzzleRunner({ item, rated, onNext, nextTitle = 'Nächste Aufgabe', onResult, side: extra }: { item: PuzzleItem; rated: boolean; onNext: () => void; nextTitle?: string; onResult?: (ok: boolean) => void; side?: React.ReactNode }) {
  const [moves, setMoves] = useState<string[]>([]), [state, setState] = useState<'run' | 'solved' | 'shown'>('run'), [hint, setHint] = useState(0), [wrong, setWrong] = useState<string | null>(null), [clean, setClean] = useState(true)
  const [marks, setMarks] = useState<Record<number, Verdict>>({}), [slip, setSlip] = useState<MoveReview | null>(null), ac = useRef(new AbortController())
  const booked = useRef(false), told = useRef(false), timers = useRef<number[]>([])
  const seq = item.setup ? [item.setup, ...item.solution] : item.solution, off = item.setup ? 1 : 0
  const c = new Chess(item.fen), sans: string[] = []; for (const u of moves) sans.push(c.move(split(u)).san)
  const fen = c.fen(), start = new Chess(item.fen); if (item.setup) start.move(split(item.setup))
  const side = start.turn(), step = moves.length - off, mine = state === 'run' && step >= 0 && step % 2 === 0
  const later = (f: () => void, ms: number) => { timers.current.push(window.setTimeout(f, ms)) }
  useEffect(() => { if (item.setup) later(() => { moveSound(new Chess(item.fen).move(split(item.setup!)).san); setMoves([item.setup!]) }, 550); return () => timers.current.forEach(clearTimeout) }, [])
  useEffect(() => { const c = (ac.current = new AbortController()); return () => c.abort() }, [])
  /** Die Lösung ist vorab mit mehr Rechenzeit geprüft. Eine kurze Rechnung darf sie nur aufwerten. */
  const rate = (ply: number, uci: string) => void rateMove(fen, uci, { ply, book: false, signal: ac.current.signal }).then((r) => { if (!r) return; const top = r.verdict === 'brillant' || r.verdict === 'grossartig' || r.verdict === 'erzwungen'; setMarks((x) => ({ ...x, [ply]: top ? r.verdict : 'beste' })); if (top) verdictSound(r) }).catch(() => {})

  const names = THEMES.filter((t) => t.tags.some((x) => item.themes.includes(x)))
  const book = (ok: boolean) => { if (booked.current) return; booked.current = true; recordPuzzle(item.id, names.map((t) => t.id), item.rating, ok, rated); onResult?.(ok) }
  const finish = (how: 'solved' | 'shown') => { setState(how); if (how === 'solved' && !told.current) markSolved(item.id); sound(how === 'solved' ? 'good' : 'end') }
  const play = (m: BoardMove) => {
    const mv = new Chess(fen).move(m), uci = mv.from + mv.to + (mv.promotion ?? '')
    if (checkPuzzleMove(fen, uci, item.solution[step])) {
      const now = [...moves, uci]; setMoves(now); setWrong(null); setHint(0); moveSound(mv.san); setSlip(null); rate(moves.length, uci)
      if (step + 1 >= item.solution.length || mv.san.endsWith('#')) { book(clean); later(() => finish('solved'), 250); return }
      later(() => { const r = new Chess(fen); r.move(m); setMoves([...now, item.solution[step + 1]]); moveSound(r.move(split(item.solution[step + 1])).san) }, 450)
    } else { sound('bad'); setWrong(mv.san); setSlip(null); void rateMove(fen, uci, { book: false, signal: ac.current.signal }).then(setSlip).catch(() => {}); setClean(false); book(false); addMistake(fen, mv.san, new Chess(fen).move(split(item.solution[step])).san, 'Taktik') }
  }
  const help = () => { setHint(hint + 1); setClean(false); if (hint >= 1) { told.current = true; book(false) } }
  const show = () => {
    book(false); setClean(false); setWrong(null); setState('shown')
    const rest = seq.slice(moves.length)
    const r = new Chess(fen), names = rest.map((u) => r.move(split(u)).san)
    rest.forEach((_, i) => later(() => { moveSound(names[i]); setMoves([...moves, ...rest.slice(0, i + 1)]) }, 300 + i * 750))
  }
  const exp = item.solution[step], arrows: Arrow[] = mine && hint > 1 ? [{ ...split(exp), tone: 'hint' }] : [], over = state !== 'run'
  return <div className="play-grid">
    <div className="board-col">
      <Board fen={fen} flip={side === 'b'} movable={mine ? side : null} onMove={play} last={moves.at(-1)} arrows={arrows} hint={mine && hint === 1 ? exp.slice(0, 2) : undefined}
        badge={moves.length && marks[moves.length - 1] ? { square: moves.at(-1)!.slice(2, 4), verdict: marks[moves.length - 1] } : undefined} />
      <div className="under"><span className="turn"><i className={side} />{over ? (state === 'solved' ? 'Gelöst' : 'Lösung') : `${side === 'w' ? 'Weiß' : 'Schwarz'} am Zug`}</span><span className="muted small">{item.solution.length > 1 ? `${Math.ceil(item.solution.length / 2)} Züge` : '1 Zug'}</span></div>
    </div>
    <section className="panel" aria-label="Aufgabe">
      {extra}
      <div className="talk"><Mascot size={78} mood={over ? 'froh' : wrong ? 'oh' : 'denkt'} /><div className="coach bubble" aria-live="polite">
        {over ? <>
          <p className="lead">{state === 'solved' ? <><Check size={20} className="c-good" />{clean ? 'Richtig gelöst.' : 'Geschafft, mit Umweg.'}</> : 'So geht die Lösung.'}</p>
          <p>{describeSolution(start.fen(), item.solution)}</p>
          <ol className="explain">{item.solution.map((u, i) => { if (i % 2) return null; const b = new Chess(start.fen()); item.solution.slice(0, i).forEach((x) => b.move(split(x))); const san = new Chess(b.fen()).move(split(u)).san; return <li key={i}><b><San san={san} /></b> <Txt>{describeMove(b.fen(), split(u))}</Txt></li> })}</ol>
          {names.length > 0 && <p className="tags">{names.map((t) => <span key={t.id} className="tag" title={t.text}>{t.title}</span>)}<span className="tag">Wertung {item.rating}</span></p>}
        </> : wrong ? <><p className="lead"><TriangleAlert size={20} className="c-bad" /><San san={wrong} /> ist nicht die Lösung.</p>{slip && slip.san === wrong && <p className="vline"><VIcon v={slip.verdict} size={22} quiet /><span><b>{VERDICT[slip.verdict].label}.</b> <Txt>{slipText(slip)}</Txt></span></p>}<p>Die Stellung steht noch. Suche weiter oder nimm einen Hinweis.</p></>
          : <><p className="lead">Finde den besten Zug.</p><p>{hint && names[0] ? `Motiv: ${names[0].title}. ${names[0].text}` : 'Prüfe zuerst Schachgebote, dann Schlagzüge, dann Drohungen.'}</p></>}
      </div></div>
      <MoveList black={side === 'b'} sans={sans.slice(off)} at={sans.length - off} marks={Object.fromEntries(Object.entries(marks).map(([k, v]) => [+k - off, v]))} />
      <div className="actions">{over ? <><button className="btn main" onClick={onNext} autoFocus>{nextTitle}</button><button className="btn" onClick={() => go('analyse/fen/' + encodeURIComponent(start.fen()))}><Microscope size={16} />Analysieren</button></>
        : <><button className="btn" disabled={!mine || hint > 1} onClick={help}><Lightbulb size={16} />{hint ? 'Zug zeigen' : 'Hinweis'}</button><button className="btn quiet" disabled={!mine} onClick={show}><Eye size={16} />Lösung</button></>}</div>
    </section>
  </div>
}
