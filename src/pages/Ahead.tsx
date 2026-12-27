import { useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, Heart, Play, RotateCcw } from '../components/icons.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { Head, Nav, San } from '../components/common.tsx'
import { Finish, Podium, Stat } from '../components/ui.tsx'
import { aheadPlies, pickAhead } from '../chess/ahead.ts'
import { checkPuzzleMove, itemAt } from '../chess/puzzle.ts'
import type { PuzzleSet } from '../data.ts'
import { count, noteRun, update, useStore } from '../state/store.ts'
import { moveSound, plural, sound, useKeys } from '../ui.ts'

const LIVES = 3, KEY = 'voraus', part = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
/** Vorausdenken: Die Züge stehen nur als Notation da, das Brett bleibt stehen. Gesucht ist der nächste Zug. */
export function Ahead({ d }: { d: PuzzleSet }) {
  const s = useStore(), best = s.runs[KEY], [n, setN] = useState(0)
  if (!n) return <><Head title="Vorausdenken" text="Züge im Kopf spielen" /><Podium hue="taktik" art="blind" title="Rechne, ohne zu ziehen" text="Du siehst eine Stellung und eine Zugfolge in Notation. Die Figuren bleiben stehen. Finde den Zug, der danach am besten ist." stats={<><Stat label="Rekord" value={best?.best ?? 0} /><Stat label="Läufe" value={best?.last.length ?? 0} /></>}><button className="btn main" onClick={() => setN(1)}><Play size={17} />Lauf starten</button></Podium>
    <ol className="howto"><li><b>Lies die Züge</b>Am Anfang sind es zwei Halbzüge, später vier und sechs.</li><li><b>Stell dir das Brett vor</b>Wo stehen die Figuren danach, was ist frei geworden?</li><li><b>Tippe zwei Felder</b>Erst das Startfeld, dann das Zielfeld des besten Zuges. Der dritte Fehler beendet den Lauf.</li></ol></>
  return <Run key={n} d={d} again={() => setN(n + 1)} />
}

function Run({ d, again }: { d: PuzzleSet; again: () => void }) {
  const used = useRef(new Set<number>()), next = (k: number) => { const i = pickAhead(d, k, used.current); used.current.add(i); return itemAt(d, i) }
  const [k, setK] = useState(0), [item, setItem] = useState(() => next(0)), [score, setScore] = useState(0), [miss, setMiss] = useState(0), [from, setFrom] = useState<string | null>(null), [res, setRes] = useState<{ ok: boolean; san: string } | null>(null), [at, setAt] = useState(0), [over, setOver] = useState<{ record: boolean } | null>(null), s = useStore()
  const line = useMemo(() => { const c = new Chess(item.fen); c.move(part(item.setup)); const fens = [c.fen()], sans: string[] = []; for (const u of item.solution) { sans.push(c.move(part(u)).san); fens.push(c.fen()) } return { fens, sans, side: fens[0].split(' ')[1] as 'w' | 'b', no: +fens[0].split(' ')[5] } }, [item])
  const hidden = item.solution.length - 1, goal = item.solution[hidden], start = line.fens[0], real = line.fens[hidden], black = line.side === 'b'
  const answer = (to: string) => {
    if (!from) return
    let mv; try { mv = new Chess(real).move({ from, to, promotion: 'q' }) } catch { sound('bad'); setFrom(null); setRes({ ok: false, san: '' }); setMiss(miss + 1); setAt(hidden + 1); return }
    const ok = checkPuzzleMove(real, mv.from + mv.to + (mv.promotion ?? ''), goal); setFrom(null); setRes({ ok, san: mv.san }); setAt(hidden + 1); sound(ok ? 'good' : 'bad'); if (ok) setScore(score + 1); else setMiss(miss + 1)
  }
  const tap = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), x = Math.max(0, Math.min(7, Math.floor(((e.clientX - b.left) / b.width) * 8))), y = Math.max(0, Math.min(7, Math.floor(((e.clientY - b.top) / b.height) * 8))), sq = 'abcdefgh'[black ? 7 - x : x] + (black ? y + 1 : 8 - y); if (!from) { setFrom(sq); sound('tap') } else if (sq === from) setFrom(null); else answer(sq) }
  const finish = () => { let record = false; update((x) => { record = noteRun(x, KEY, score); count(x, 'sprint') }); setOver({ record: record && score > 0 }); sound('end') }
  const on = () => { if (!res) return; if (miss >= LIVES) return finish(); setK(k + 1); setItem(next(k + 1)); setRes(null); setAt(0) }
  useKeys(over ? {} : { Enter: on })
  if (over) return <><Head title="Vorausdenken" /><Finish art={over.record ? 'sieg' : 'blind'} title={over.record ? 'Neuer Rekord' : 'Lauf beendet'} text={score ? `${plural(score, 'Kombination', 'Kombinationen')} im Kopf gefunden.` : 'Ein Lauf zum Warmwerden. Spiel die Züge einzeln im Kopf durch.'} stats={<><Stat label="Gefunden" value={score} /><Stat label="Rekord" value={s.runs[KEY]?.best ?? score} /><Stat label="Zuletzt im Kopf" value={`${aheadPlies(k)} Halbzüge`} /></>}><button className="btn main" onClick={again}><RotateCcw size={16} />Noch ein Lauf</button><a className="btn" href="#/training">Andere Übung</a></Finish></>
  const step = (x: number) => { const m = Math.max(0, Math.min(line.sans.length, x)); if (m === at + 1) moveSound(line.sans[at]); setAt(m) }, arrow: Arrow[] = res && at === hidden + 1 ? [{ from: goal.slice(0, 2), to: goal.slice(2, 4), tone: 'best' }] : []
  return <><Head title="Vorausdenken" /><div className="play-grid"><div className="board-col"><div className="blind"><Board fen={res ? line.fens[at] : start} flip={black} last={res ? (at ? item.solution[at - 1] : item.setup) : item.setup} marks={from ? [from] : []} arrows={arrow} />{!res && <div className="tap" data-goal={goal} role="application" aria-label="Startfeld und Zielfeld antippen" onPointerDown={tap} />}</div>
    {res ? <Nav onFirst={() => step(0)} onPrev={() => step(at - 1)} onNext={() => step(at + 1)} onLast={() => step(line.sans.length)}><b className={'res ' + (res.ok ? 'c-good' : 'c-warn')}>{res.ok ? 'Richtig' : 'Daneben'}</b></Nav> : <div className="under"><span className="turn"><i className={line.side} />{from ? `Von ${from} nach …` : 'Erst das Startfeld antippen'}</span></div>}</div>
    <section className="panel" aria-label="Lauf"><div><h3>Stell dir diese Züge vor</h3><p className="ahead">{line.sans.slice(0, hidden).map((m, i) => { const w = (i % 2 === 0) !== black, no = line.no + Math.floor((i + (black ? 1 : 0)) / 2); return <span key={i} className={res && at === i + 1 ? 'on' : ''}>{w ? <i>{no}.</i> : i === 0 ? <i>{no}…</i> : null}<San san={m} /></span> })}</p></div>
      <div className="note" aria-live="polite">{res ? <><p className="lead">{res.ok ? 'Richtig gesehen.' : res.san ? <><San san={res.san} /> war nicht der beste Zug.</> : 'Diesen Zug gibt es in der Stellung nicht.'}</p><p>Gesucht war <San san={line.sans[hidden]} />. Mit den Pfeilen spielst du die Folge auf dem Brett nach.</p></> : <p className="muted">{line.side === 'w' ? 'Weiß' : 'Schwarz'} ist danach am Zug. Welcher Zug gewinnt?</p>}</div>
      <div className="actions">{res ? <button className="btn main" onClick={on}>{miss >= LIVES ? 'Zum Ergebnis' : 'Weiter'}<ArrowRight size={16} /></button> : <button className="btn" onClick={finish}>Lauf beenden</button>}</div>
      <div className="statgrid two-up"><Stat label="Gefunden" value={score} note={`Rekord ${s.runs[KEY]?.best ?? 0}`} /><Stat label="Im Kopf" value={`${hidden} Halbzüge`} /></div>
      <p className="lives" aria-label={`${LIVES - miss} Fehler übrig`}>{[...Array(LIVES)].map((_, i) => <Heart key={i} size={24} className={i < LIVES - miss ? 'on' : ''} />)}</p></section></div></>
}
