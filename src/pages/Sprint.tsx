import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Heart, RotateCcw, X } from '../components/icons.tsx'
import { Board, type BoardMove } from '../components/Board.tsx'
import { Head } from '../components/common.tsx'
import { Mini } from '../components/Mini.tsx'
import { Finish, Podium, Stat } from '../components/ui.tsx'
import { checkPuzzleMove, itemAt } from '../chess/puzzle.ts'
import { pickSprint, sprintRating } from '../chess/sprint.ts'
import { THEMES, type PuzzleSet } from '../data.ts'
import type { PuzzleItem } from '../components/PuzzleRunner.tsx'
import { count, noteRun, recordPuzzle, update, useStore } from '../state/store.ts'
import { go, moveSound, plural, sound, playClock } from '../ui.ts'

export const SPRINTS = [{ id: '3', title: '3 Minuten', text: 'Der Klassiker', seconds: 180 }, { id: '5', title: '5 Minuten', text: 'Mehr Zeit zum Rechnen', seconds: 300 }, { id: 'x', title: 'Überleben', text: 'Ohne Uhr, bis zum dritten Fehler', seconds: 0 }]
const LIVES = 3, part = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function Sprint({ d, mode }: { d: PuzzleSet; mode: string }) {
  const m = SPRINTS.find((x) => x.id === mode), [n, setN] = useState(0), s = useStore()
  if (!m) return <><Head title="Sprint" text="So viele Aufgaben wie möglich" /><Podium hue="taktik" art="aufgabe" title="Gegen die Uhr" text="Es beginnt leicht und wird immer schwerer. Der dritte Fehler beendet den Lauf. Deine Wertung bleibt unberührt, Fehler kommen in die Wiederholung." />
    <div className="modes three-up">{SPRINTS.map((x) => { const best = s.runs['sprint-' + x.id]?.best; return <button key={x.id} className="mode tall" onClick={() => go('taktik/sprint/' + x.id)}><strong>{x.seconds ? time(x.seconds) : <Heart size={34} solid />}</strong><b>{x.title}</b><small>{x.text}</small><span className={'tag' + (best ? ' gold-t' : '')}>{best ? `Rekord ${best}` : 'Noch kein Lauf'}</span></button> })}</div></>
  return <Run key={n} d={d} m={m} again={() => setN(n + 1)} />
}

function Run({ d, m, again }: { d: PuzzleSet; m: (typeof SPRINTS)[number]; again: () => void }) {
  const ratings = useMemo(() => d.puzzles.map((p) => p[3]), [d]), used = useRef(new Set<number>()), next = (k: number) => { const i = pickSprint(ratings, k, used.current); used.current.add(i); return itemAt(d, i) as PuzzleItem }
  const [k, setK] = useState(0), [item, setItem] = useState<PuzzleItem>(() => next(0)), [score, setScore] = useState(0), [missed, setMissed] = useState<PuzzleItem[]>([]), [end, setEnd] = useState(0), [left, setLeft] = useState(m.seconds), [over, setOver] = useState<{ record: boolean } | null>(null), [flash, setFlash] = useState<'ok' | 'no' | null>(null), timer = useRef(0), ref = useRef({ score, over: false }); ref.current.score = score
  const s = useStore(), key = 'sprint-' + m.id
  const finish = () => { if (ref.current.over) return; ref.current.over = true; let record = false; update((x) => { record = noteRun(x, key, ref.current.score); count(x, 'sprint') }); setOver({ record: record && ref.current.score > 0 }); sound('end') }
  useEffect(() => { setEnd(playClock() + m.seconds * 1000); return () => clearTimeout(timer.current) }, [])
  useEffect(() => { if (!m.seconds || !end || over) return; const id = setInterval(() => { const l = Math.max(0, (end - playClock()) / 1000); setLeft(l); if (!l) finish() }, 200); return () => clearInterval(id) }, [end, over])
  const done = (ok: boolean) => {
    if (ref.current.over) return
    recordPuzzle(item.id, THEMES.filter((t) => t.tags.some((x) => item.themes.includes(x))).map((t) => t.id), item.rating, ok, false)
    setFlash(ok ? 'ok' : 'no'); const bad = ok ? missed : [...missed, item]; if (ok) { ref.current.score++; setScore(ref.current.score) } else { sound('bad'); setMissed(bad) }
    timer.current = window.setTimeout(() => { setFlash(null); if (bad.length >= LIVES) return finish(); setK(k + 1); setItem(next(k + 1)) }, ok ? 260 : 650)
  }
  if (over) return <><Head title={`Sprint, ${m.title}`} /><Finish art={over.record ? 'sieg' : 'taktik'} title={over.record ? 'Neuer Rekord' : 'Lauf beendet'} text={over.record ? 'So weit bist du in dieser Spielart noch nie gekommen.' : `Bis zum Rekord ${(s.runs[key]?.best ?? score) - score > 0 ? `fehlen ${(s.runs[key]?.best ?? score) - score}` : 'fehlt nichts mehr, du hast ihn eingestellt'}.`} stats={<><Stat label="Gelöst" value={score} /><Stat label="Rekord" value={s.runs[key]?.best ?? score} /><Stat label="Höchste Stufe" value={sprintRating(k)} /></>}>
    <button className="btn main" autoFocus onClick={again}><RotateCcw size={16} />Noch ein Lauf</button><a className="btn" href="#/taktik/sprint">Andere Spielart</a></Finish>
    {missed.length > 0 && <section className="sect"><div className="sec"><div><h2>Das ging daneben</h2><p>{plural(missed.length, 'Aufgabe liegt', 'Aufgaben liegen')} in deiner Wiederholung.</p></div></div><div className="egrid">{missed.map((x) => { const c = new Chess(x.fen); if (x.setup) c.move(part(x.setup)); return <a key={x.id} className="ecard" href={'#/analyse/fen/' + encodeURIComponent(c.fen())}><Mini fen={c.fen()} flip={c.turn() === 'b'} /><span className="row-t"><b>{c.move(part(x.solution[0])).san} war richtig</b><small>Wertung {x.rating}</small></span></a> })}</div></section>}</>
  return <><Head title={`Sprint, ${m.title}`} /><div className="play-grid"><div className={'board-col sprint ' + (flash ?? '')}><One key={item.id} item={item} locked={flash !== null} onDone={done} /></div>
    <section className="panel" aria-label="Lauf"><div className="statgrid two-up"><Stat label="Gelöst" value={score} note={`Rekord ${s.runs[key]?.best ?? 0}`} /><Stat label={m.seconds ? 'Zeit' : 'Stufe'} value={m.seconds ? time(left) : sprintRating(k)} note={m.seconds ? `Stufe ${sprintRating(k)}` : undefined} /></div>
      <p className="lives" aria-label={`${LIVES - missed.length} Fehler übrig`}>{[...Array(LIVES)].map((_, i) => <Heart key={i} size={24} className={i < LIVES - missed.length ? 'on' : ''} />)}</p><div className="actions"><button className="btn" onClick={finish}><X size={16} />Lauf beenden</button></div></section></div></>
}
function One({ item, locked, onDone }: { item: PuzzleItem; locked: boolean; onDone: (ok: boolean) => void }) {
  const [moves, setMoves] = useState<string[]>([]), t = useRef(0), off = item.setup ? 1 : 0, c = new Chess(item.fen); for (const u of moves) c.move(part(u))
  const first = new Chess(item.fen); if (item.setup) first.move(part(item.setup)); const side = first.turn(), step = moves.length - off, mine = !locked && step >= 0 && step % 2 === 0 && step < item.solution.length
  useEffect(() => { if (item.setup) t.current = window.setTimeout(() => { moveSound('Nf3'); setMoves([item.setup!]) }, 260); return () => clearTimeout(t.current) }, [])
  const play = (m: BoardMove) => {
    const mv = new Chess(c.fen()).move(m), u = mv.from + mv.to + (mv.promotion ?? '')
    if (!checkPuzzleMove(c.fen(), u, item.solution[step])) return onDone(false)
    const now = [...moves, u]; setMoves(now); moveSound(mv.san)
    if (step + 1 >= item.solution.length || mv.san.endsWith('#')) return onDone(true)
    t.current = window.setTimeout(() => { setMoves([...now, item.solution[step + 1]]); moveSound('Nf3') }, 260)
  }
  return <><Board fen={c.fen()} flip={side === 'b'} movable={mine ? side : null} onMove={play} last={moves.at(-1)} /><div className="under"><span className="turn"><i className={side} />{side === 'w' ? 'Weiß' : 'Schwarz'} am Zug</span><span className="muted small">Finde den besten Zug</span></div></>
}
