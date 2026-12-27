import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, Check, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import { Board } from './Board.tsx'
import { Txt } from './common.tsx'
import { REASON } from './GameList.tsx'
import { engine } from '../chess/engine.ts'
import { endOf, replay } from '../chess/tree.ts'
import { plural } from '../ui.ts'
import { moveSound, sound } from '../sound/player.ts'

const LIMIT = 39
interface Props { title: string; prompt: string; fen: string; goal: 'win' | 'draw'; onDone: (moves: number) => void; onTry?: () => void; onNext: () => void; nextTitle?: string; children?: ReactNode }
/** Eine Stellung gegen Stockfish ausspielen. Kippt das Ergebnis, sagt der Trainer es sofort. */
export function Practice({ title, prompt, fen, goal, onDone, onTry, onNext, nextTitle = 'Weiter', children }: Props) {
  const side = fen.split(' ')[1] as 'w' | 'b', [moves, setMoves] = useState<string[]>([]), [err, setErr] = useState(''), [again, setAgain] = useState(0), c = useMemo(() => replay(moves, fen), [moves]), end = endOf(c), [slip, setSlip] = useState(''), [evals, setEvals] = useState<Record<number, number>>({})
  // Bei Remisaufgaben entscheidet nach 20 eigenen Zügen die Bewertung.
  const [verdict, setVerdict] = useState<boolean | null>(null), won = end && end.result === (side === 'w' ? '1-0' : '0-1'), good = verdict ?? (end ? !!won || (goal === 'draw' && end.result === '1/2-1/2') : null), own = Math.ceil(moves.length / 2)
  useEffect(() => { if (good) { onDone(own); sound('win') } else if (good === false) sound('lose') }, [good])
  useEffect(() => {
    if (end || verdict !== null || c.turn() === side) return
    const ac = new AbortController(), t = setTimeout(() => engine.search(fen, { moves, movetime: 400, signal: ac.signal }).then((a) => {
      if (ac.signal.aborted) return; if (!a.best) throw new Error('Stockfish hat keinen Zug geliefert.')
      const l = a.lines[0], v = (l?.mate !== undefined ? Math.sign(l.mate) * 9999 : l?.cp ?? 0) * (side === 'w' ? 1 : -1), before = evals[moves.length - 2]
      setEvals((x) => ({ ...x, [moves.length]: v }))
      if (goal === 'draw' && moves.length >= LIMIT) { setVerdict(v > -120); return }
      if (goal === 'win' && v < 60 && (before ?? 200) >= 120) setSlip('Der Gewinn ist weg. Nimm den letzten Zug zurück und such einen anderen.')
      else if (goal === 'draw' && v < -350 && (before ?? 0) > -250) setSlip('Diese Stellung ist verloren. Nimm den letzten Zug zurück und such einen anderen.')
      moveSound(c.moves({ verbose: true }).find((m) => m.from + m.to + (m.promotion ?? '') === a.best)?.san ?? ''); setMoves([...moves, a.best])
    }).catch((e: Error) => { if (!ac.signal.aborted) setErr(e.message) }), 250)
    return () => { clearTimeout(t); ac.abort() }
  }, [moves, verdict, again])
  const reset = () => { setVerdict(null); setMoves([]); setSlip(''); setErr('') }, back = () => { setSlip(''); setErr(''); setMoves(moves.slice(0, end ? (c.turn() === side ? -2 : -1) : -2)) }
  const canBack = verdict === null && !good && (end ? moves.length > 0 : moves.length >= 2 && c.turn() === side)
  return <div className="play-grid"><div className="board-col"><Board fen={c.fen()} flip={side === 'b'} movable={end || verdict !== null ? null : side} onMove={(m) => { if (!moves.length) onTry?.(); const x = replay(moves, fen).move(m); setSlip(''); moveSound(x.san); setMoves([...moves, x.from + x.to + (x.promotion ?? '')]) }} last={moves.at(-1)} />
    <div className="under"><span className="turn"><i className={c.turn()} />{end || verdict !== null ? 'Beendet' : c.turn() === side ? 'Du bist am Zug' : 'Stockfish rechnet'}</span><span className="muted small">{plural(own, 'Zug', 'Züge')}</span></div></div>
    <section className="panel"><div className="line-title"><h2>{title}</h2><span className="tag">{goal === 'win' ? 'Ziel: Gewinn' : 'Ziel: Remis'}</span></div><p className="prose"><Txt>{prompt}</Txt></p>{err && <div className="stack"><p className="error" role="alert">{err}</p><button className="btn" onClick={() => { setErr(''); setAgain(again + 1) }}>Noch einmal</button></div>}
      <div className="note" aria-live="polite">{good === null ? slip ? <p className="lead"><TriangleAlert size={20} className="c-warn" />{slip}</p> : <p className="muted">{goal === 'win' ? 'Gewinne gegen Stockfish in voller Stärke.' : 'Halte gegen Stockfish in voller Stärke remis. Nach 20 Zügen entscheidet die Bewertung.'}</p> : good ? <p className="lead"><Check size={20} className="c-good" />Geschafft in {plural(own, 'Zug', 'Zügen')}.</p> : <p className="lead"><TriangleAlert size={20} className="c-warn" />{end?.reason === 'patt' ? 'Patt. Lass dem König ein Feld.' : end?.reason === 'matt' ? 'Matt. Versuch es noch einmal.' : end ? `Remis ${REASON[end.reason]}. Versuch es noch einmal.` : 'Die Stellung ist verloren. Versuch es noch einmal.'}</p>}</div>
      {children}
      <div className="actions">{good ? <button className="btn main" onClick={onNext}>{nextTitle}<ArrowRight size={16} /></button> : <button className="btn" disabled={!canBack} onClick={back}><Undo2 size={16} />Zug zurück</button>}<button className="btn" disabled={!moves.length} onClick={reset}><RotateCcw size={16} />Neu starten</button>{!good && <button className="btn quiet" onClick={onNext}>Überspringen</button>}</div></section></div>
}
