import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, Lightbulb, Microscope, RotateCcw } from '../components/icons.tsx'
import { Board, type Arrow, type BoardMove } from '../components/Board.tsx'
import { Wait } from '../components/Art.tsx'
import { Bar, Head, MoveList, San, Txt } from '../components/common.tsx'
import { Stat } from '../components/ui.tsx'
import { VIcon } from '../components/VerdictIcon.tsx'
import { VERDICT, isError, type Verdict } from '../chess/classify.ts'
import { epd, titleOf, type Course } from '../chess/course.ts'
import { engine } from '../chess/engine.ts'
import { bookOf, OWN_MOVES, replyFor, stem, type Reply } from '../chess/praxis.ts'
import { rateMove } from '../chess/rate.ts'
import { replay } from '../chess/tree.ts'
import { addMistake, beginLine, count, update } from '../state/store.ts'
import { useData, type Explorer } from '../data.ts'
import { go, moveSound, plural, sound, useKeys } from '../ui.ts'

interface Turn { ply: number; san: string; kind: 'kurs' | 'gut' | 'fehler' | 'offen'; verdict?: Verdict; better?: string; text?: string }
const uciOf = (fen: string, san: string) => { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion ?? '') }

/** Praxistest: Der Gegner spielt, was in echten Partien gespielt wird. So kommen auch Züge vor, die in keinem Kurs stehen. */
export default function Praxis({ course }: { course: Course }) {
  const [n, setN] = useState(0), ex = useData<Explorer>('explorer')
  return <><Head title="Praxistest" text={titleOf(course)} />{ex === undefined ? <Wait /> : <Run key={n} c={course} ex={ex} again={() => setN(n + 1)} />}</>
}

function Run({ c, ex, again }: { c: Course; ex: Explorer | null; again: () => void }) {
  const book = useMemo(() => bookOf(c), [c]), base = useMemo(() => stem(c), [c]), [moves, setMoves] = useState(base), [log, setLog] = useState<Turn[]>([]), [card, setCard] = useState<Turn | null>(null), [busy, setBusy] = useState(false), [foe, setFoe] = useState<(Reply & { engine?: boolean }) | null>(null), [tip, setTip] = useState(false), [lost, setLost] = useState(false), ac = useRef<AbortController | null>(null)
  const pos = useMemo(() => replay(moves), [moves]), fen = pos.fen(), sans = useMemo(() => pos.history(), [pos]), over = !card && (lost || log.length >= OWN_MOVES || pos.isGameOver()), mine = !card && !busy && !over && pos.turn() === c.side, known = book.get(epd(fen))
  useEffect(() => () => ac.current?.abort(), [])
  // Zug des Gegners: aus echten Partien, sonst aus dem Kurs, sonst von Stockfish.
  useEffect(() => {
    if (card || busy || over || pos.turn() === c.side) return
    let on = true; const stop = new AbortController()
    const t = setTimeout(async () => {
      let r: (Reply & { engine?: boolean }) | null = replyFor(ex?.positions[epd(fen)], book, fen), uci = r && uciOf(fen, r.san)
      if (!r) { try { const a = await engine.search(fen, { depth: 12, signal: stop.signal }); uci = a.best; if (uci) r = { san: new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san, from: 'kurs', engine: true } } catch { uci = null } }
      if (!on) return
      if (!r || !uci) return setLost(true)
      moveSound(r.san); setFoe(r); setMoves((m) => [...m, uci!])
    }, 700)
    return () => { on = false; stop.abort(); clearTimeout(t) }
  }, [fen, card, busy, over])
  useEffect(() => { if (over && log.length) { update((s) => count(s, 'varianten')); sound('end') } }, [over])
  useEffect(() => { if (card?.kind !== 'kurs') return; const t = setTimeout(() => setCard(null), 700); return () => clearTimeout(t) }, [card])

  /** Am weitesten passende Variante: Sie zählt damit als angefangen. */
  const nearest = (now: string[]) => { const same = (l: string[]) => { let n = 0; while (n < now.length && l[n] === now[n]) n++; return n }; return c.lines.reduce((a, l) => (same(l.ucis) > same(a.ucis) ? l : a)) }
  const settle = (t: Turn, uci: string) => { beginLine(`line:${c.id}/${nearest([...moves, uci]).id}`); setLog((l) => [...l, t]); setCard(t); setMoves((m) => [...m, uci]); setTip(false); setBusy(false) }
  const play = async (m: BoardMove) => {
    const mv = new Chess(fen).move(m), uci = mv.from + mv.to + (mv.promotion ?? ''), ply = moves.length
    if (known?.some((k) => k.san === mv.san)) { moveSound(mv.san); setTimeout(() => sound('good'), 160); return settle({ ply, san: mv.san, kind: 'kurs' }, uci) }
    setBusy(true); const a = (ac.current = new AbortController())
    try {
      const r = await rateMove(fen, uci, { book: false, signal: a.signal }); if (!r) return
      const better = known?.[0] ?? (r.bestUci && r.bestSan ? { san: r.bestSan, uci: r.bestUci } : null)
      // Nach einem Fehler geht es mit dem richtigen Zug weiter, sonst übt man nicht mehr die Eröffnung.
      if ((isError(r.verdict) || r.quality === 'fehler' || r.quality === 'patzer') && better) { sound('bad'); addMistake(fen, mv.san, better.san, c.title); settle({ ply, san: mv.san, kind: 'fehler', verdict: r.verdict, better: better.san }, better.uci) }
      else { moveSound(mv.san); settle({ ply, san: mv.san, kind: 'gut', verdict: r.verdict, better: known?.[0].san }, uci) }
    } catch { if (!a.signal.aborted) settle({ ply, san: mv.san, kind: 'offen' }, uci) }
  }
  useKeys({ Enter: () => { if (card) setCard(null); else if (over) again() } })
  const hint = known?.[0], arrows: Arrow[] = tip && mine && hint ? [{ from: hint.uci.slice(0, 2), to: hint.uci.slice(2, 4), tone: 'hint' }] : [], n = (k: Turn['kind']) => log.filter((t) => t.kind === k).length
  const why = card?.kind === 'fehler' ? c.lines.flatMap((l) => l.wrong).find((w) => epd(w.fen) === epd(replay(moves.slice(0, card.ply)).fen()) && w.san === card.san)?.text : ''
  return <div className="play-grid"><div className="board-col"><Board fen={fen} flip={c.side === 'b'} movable={mine ? c.side : null} onMove={(m) => void play(m)} last={moves.at(-1)} arrows={arrows} />
    <div className="under"><span className="turn"><i className={pos.turn()} />{over ? 'Test beendet' : busy ? 'Stockfish prüft deinen Zug' : mine ? 'Du bist am Zug' : 'Der Gegner zieht'}</span><span className="muted small">{Math.min(log.length + (over ? 0 : 1), OWN_MOVES)} von {OWN_MOVES}</span></div></div>
    <section className="panel" aria-label="Praxistest">
      {over ? <>{lost && <p className="error">Die Engine antwortet nicht. Der Test endet deshalb hier.</p>}<h2>{n('fehler') ? `${plural(n('fehler'), 'Fehler', 'Fehler')} in ${plural(log.length, 'Zug', 'Zügen')}` : 'Fehlerfrei durchgekommen'}</h2><div className="statgrid three-up"><Stat label="Aus dem Kurs" value={n('kurs')} /><Stat label="Eigene gute" value={n('gut')} /><Stat label="Fehler" value={n('fehler')} /></div>
        {n('fehler') > 0 && <div className="rows">{log.filter((t) => t.kind === 'fehler').map((t) => <div key={t.ply} className="two-c"><span>Zug {(t.ply >> 1) + 1}: <San san={t.san} /></span><span>besser <San san={t.better!} /></span></div>)}</div>}
        <div className="actions"><button className="btn main" onClick={again}><RotateCcw size={16} />Noch einmal</button><button className="btn" onClick={() => go('analyse/zuege/' + moves.join(','))}><Microscope size={16} />Analysieren</button><button className="btn quiet" onClick={() => go('eroeffnungen/kurs/' + c.id)}>Zum Kurs</button></div></>
        : <><div className="note" aria-live="polite">{card ? <><p className="lead">{card.kind === 'kurs' ? <>Richtig, <San san={card.san} /></> : card.kind === 'gut' ? <><San san={card.san} /> geht auch</> : card.kind === 'fehler' ? <>Besser ist <San san={card.better!} /></> : <San san={card.san} />}</p>
          {card.kind === 'gut' && <p>{card.verdict && <span className="vtag"><VIcon v={card.verdict} size={18} />{VERDICT[card.verdict].label}</span>}{card.better ? <> Im Kurs steht <San san={card.better} />.</> : ' Diese Stellung steht in keiner Kursvariante, du hast selbst gut entschieden.'}</p>}
          {card.kind === 'fehler' && <p>Dein Zug <San san={card.san} />{card.verdict && <span className="vtag"><VIcon v={card.verdict} size={18} />{VERDICT[card.verdict].label}</span>} {why ? <Txt>{why}</Txt> : 'Weiter geht es mit dem besseren Zug.'}</p>}
          {card.kind === 'offen' && <p>Dieser Zug ließ sich gerade nicht bewerten.</p>}</>
          : <><p className="lead">{busy ? 'Einen Moment.' : mine ? (foe ? <>Der Gegner spielt <San san={foe.san} /></> : 'Du beginnst') : 'Der Gegner überlegt'}</p>{mine && <p>{foe?.share ? `Das kommt in ${Math.max(1, Math.round(foe.share * 100))} % von ${foe.games!.toLocaleString('de-DE')} Partien vor. ` : foe?.engine ? 'Diese Stellung kommt kaum vor, hier antwortet Stockfish. ' : foe ? 'Aus dem Kurs. ' : ''}{known ? 'Du kennst die Antwort aus dem Kurs.' : 'Das steht in keiner Variante. Entscheide selbst.'}</p>}</>}</div>
          <div className="actions">{card && card.kind !== 'kurs' ? <button className="btn main" onClick={() => setCard(null)}>Weiter<ArrowRight size={16} /></button> : <button className="btn" disabled={!mine || !hint || tip} onClick={() => setTip(true)}><Lightbulb size={16} />Kurszug zeigen</button>}</div>
          <Bar value={log.length / OWN_MOVES} /></>}
      <MoveList sans={sans} at={sans.length} />
    </section></div>
}
