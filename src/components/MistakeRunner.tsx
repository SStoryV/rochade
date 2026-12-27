import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Check, Eye, Lightbulb, Microscope, TriangleAlert } from 'lucide-react'
import { Mascot } from './Art.tsx'
import { Board, type Arrow, type BoardMove } from './Board.tsx'
import { San, Txt } from './common.tsx'
import { VIcon } from './VerdictIcon.tsx'
import { VERDICT } from '../chess/classify.ts'
import { describeMove } from '../chess/describe.ts'
import { parts } from '../chess/exchange.ts'
import { motifsOf } from '../chess/motifs.ts'
import { rateMove } from '../chess/rate.ts'
import type { MoveReview } from '../chess/review.ts'
import { plans } from '../chess/strategy.ts'
import { CONCEPT, lineText, motifText, phaseName, pick, PLAN } from '../chess/tutor.ts'
import { pvToSan } from '../chess/uci.ts'
import type { MotifId } from '../chess/motifs.ts'
import type { PlanId } from '../chess/strategy.ts'
import { cardKey, frequency, keyOf, nextCard, patternName } from '../state/fehler.ts'
import { count, get, update, type Mistake } from '../state/store.ts'
import { go, moveSound, sound } from '../ui.ts'

/** Eine Stellung aus einer eigenen Partie, in der ein besserer Zug möglich war. */
export function MistakeRunner({ m, onNext, onResult, nextTitle = 'Nächste Stellung' }: { m: Mistake; onNext: () => void; onResult?: (ok: boolean) => void; nextTitle?: string }) {
  const t = m.task!, [state, setState] = useState<'run' | 'prueft' | 'solved' | 'shown'>('run'), [hint, setHint] = useState(0), [slip, setSlip] = useState<MoveReview | null>(null), [clean, setClean] = useState(true), [err, setErr] = useState(''), [found, setFound] = useState<string | null>(null)
  const booked = useRef(false), ac = useRef(new AbortController()); useEffect(() => { const c = (ac.current = new AbortController()); return () => c.abort() }, [])
  const c = new Chess(m.fen), side = c.turn(), best = useMemo(() => { const x = new Chess(m.fen).move(m.expected); return x.from + x.to + (x.promotion ?? '') }, [m]), over = state === 'solved' || state === 'shown', shown = found ?? best
  const motif = useMemo(() => pick(motifsOf(m.fen, t.line)), [m]), ply = +(m.games?.at(-1)?.split(':')[1] ?? 0), ideas = useMemo(() => plans(m.fen, best, ply), [m])
  const why = motif ? motifText(motif, m.expected) : [describeMove(m.fen, m.expected), ...ideas.map((x) => x.text)].join(' '), concept = t.pattern && t.tactical ? CONCEPT[t.pattern as MotifId] : null
  /** Nur der erste Versuch zählt für den Wiederholungsplan. */
  const book = (ok: boolean) => {
    if (booked.current) return; booked.current = true; const k = keyOf(m), all = Object.values(get().mistakes).filter((x) => x.task)
    update((s) => { s.srs[cardKey(k)] = nextCard(s.srs[cardKey(k)], ok, frequency(m, all)); count(s, 'aufgaben') }); onResult?.(ok)
  }
  const solve = (uci: string) => { book(clean); setFound(uci); setState('solved'); sound('good') }
  const play = async (mv: BoardMove) => {
    const x = new Chess(m.fen).move(mv), uci = x.from + x.to + (x.promotion ?? ''); setErr(''); setSlip(null)
    if (uci === best || x.san.endsWith('#')) { moveSound(x.san); return solve(uci) }
    // Andere Züge gelten nur, wenn Stockfish sie für praktisch gleichwertig hält.
    setState('prueft')
    try {
      const r = await rateMove(m.fen, uci, { book: false, signal: ac.current.signal, ms: 700 }); if (!r) return
      if (r.loss < 2 && x.san !== m.played) { moveSound(x.san); return solve(uci) }
      setSlip(r); setState('run'); sound('bad'); setClean(false); if (r.loss >= 5 || x.san === m.played) book(false)
    } catch (e) { if (!ac.current.signal.aborted) { setErr((e as Error).message); setState('run') } }
  }
  const show = () => { book(false); setClean(false); setSlip(null); setState('shown') }
  const help = () => { setHint(hint + 1); setClean(false); if (hint >= 1) book(false) }
  const fen = over ? (() => { const z = new Chess(m.fen); z.move(parts(shown)); return z.fen() })() : m.fen, arrows: Arrow[] = !over && hint > 1 ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'hint' }] : []
  const slipReply = slip?.reply ? (() => { const z = new Chess(m.fen); z.move(parts(slip.uci)); return pvToSan(z.fen(), [slip.reply!])[0] })() : null
  const where = m.games?.at(-1)?.split(':'), game = where && get().games.some((g) => g.id === where[0]) ? where : null
  return <div className="play-grid">
    <div className="board-col"><Board fen={fen} flip={side === 'b'} movable={state === 'run' ? side : null} onMove={(x) => void play(x)} arrows={arrows} last={over ? shown : undefined} hint={!over && hint === 1 ? best.slice(0, 2) : undefined} badge={over ? { square: shown.slice(2, 4), verdict: 'beste' } : undefined} />
      <div className="under"><span className="turn"><i className={side} />{over ? 'Lösung' : `${side === 'w' ? 'Weiß' : 'Schwarz'} am Zug`}</span><span className="muted small">{phaseName[t.phase]}{m.count > 1 && `, ${m.count}× passiert`}</span></div></div>
    <section className="panel" aria-label="Aufgabe aus eigener Partie">
      <div className="talk"><Mascot size={78} mood={over ? 'froh' : slip ? 'oh' : 'denkt'} /><div className="coach bubble" aria-live="polite">
        {over ? <><p className="lead">{state === 'solved' ? <><Check size={20} className="c-good" />{clean ? 'Diesmal richtig.' : 'Geschafft, mit Umweg.'}</> : 'So wäre es gegangen.'}</p>{found && found !== best && <p>Auch dein Zug <b><San san={new Chess(m.fen).move(parts(found)).san} /></b> ist stark. In der Partie nannte Stockfish <b><San san={m.expected} /></b>.</p>}<p><Txt>{why}</Txt></p></>
          : state === 'prueft' ? <p className="lead">Stockfish prüft deinen Zug …</p>
          : slip ? <><p className="lead"><TriangleAlert size={20} className="c-bad" /><San san={slip.san} /> {slip.san === m.played ? 'war schon in der Partie der Fehler.' : 'reicht nicht.'}</p><p className="vline"><VIcon v={slip.verdict} size={22} quiet /><span><b>{VERDICT[slip.verdict].label}.</b> {slipReply && slip.loss >= 5 ? <Txt>{`Der Gegner hat ${slipReply}.`}</Txt> : 'Es gibt etwas Stärkeres.'}</span></p></>
          : <><p className="lead">Hier ging es schief. Findest du den besseren Zug?</p><p>{hint > 0 && patternName(t.pattern) ? <>Thema: {patternName(t.pattern)}. {concept?.spot}</> : <>In der Partie kam <b><San san={m.played} /></b>, <VIcon v={t.verdict} size={18} quiet /> {VERDICT[t.verdict].label}.</>}</p></>}
      </div></div>
      {err && <p className="error" role="alert">{err}</p>}
      {over && <><div className="versus"><span><small>Damals</small><b><San san={m.played} /></b></span><span className="ok"><small>Bester Zug</small><b><San san={m.expected} /></b></span></div>
        {t.line.length > 1 && <div className="part"><h3>Die Folge</h3><p><Txt>{lineText(m.fen, t.line)}</Txt></p></div>}
        {concept && <div className="concept"><h3><Lightbulb size={17} />So erkennst du es beim nächsten Mal</h3><p>{concept.spot}</p></div>}
        {!concept && t.pattern && PLAN[t.pattern as PlanId] && <p className="links"><a className="link" href={`#/lernen/${PLAN[t.pattern as PlanId].lesson}`}>Lektion zum Thema {PLAN[t.pattern as PlanId].title}</a></p>}</>}
      <div className="actions">{over ? <><button className="btn main" onClick={onNext} autoFocus>{nextTitle}</button><button className="btn" onClick={() => go(game ? `review/${game[0]}/zuege/${game[1]}` : 'analyse/fen/' + encodeURIComponent(m.fen))}><Microscope size={16} />{game ? 'In der Partie ansehen' : 'Analysieren'}</button></>
        : <><button className="btn" disabled={state !== 'run' || hint > 1} onClick={help}><Lightbulb size={16} />{hint ? 'Zug zeigen' : 'Hinweis'}</button><button className="btn quiet" disabled={state !== 'run'} onClick={show}><Eye size={16} />Lösung</button></>}</div>
    </section>
  </div>
}
