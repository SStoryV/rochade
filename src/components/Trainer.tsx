import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, Check, Compass, FlipVertical2, MoveUpRight, Lightbulb, Maximize2, Minimize2, Pause, Play, RotateCcw, Shuffle, TriangleAlert } from './icons.tsx'
import { Mascot } from './Art.tsx'
import { Board, type Arrow, type BoardMove } from './Board.tsx'
import { Bar, MoveList, Nav, San, Seg, Txt } from './common.tsx'
import { epd, titleOf, type Course, type CourseLine } from '../chess/course.ts'
import { branches, heroBefore, heroMoves, heroToMove, judge, pickLine } from '../chess/training.ts'
import { describeMove } from '../chess/describe.ts'
import { fmtScore, VERDICT, type Verdict } from '../chess/classify.ts'
import { rateMove } from '../chess/rate.ts'
import type { MoveReview } from '../chess/review.ts'
import { VIcon } from './VerdictIcon.tsx'
import { useData, type Eco } from '../data.ts'
import { pvToSan } from '../chess/uci.ts'
import { moveNo } from '../chess/san.ts'
import { addMistake, beginLine, get, grade, update, useStore } from '../state/store.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { standOf } from '../state/stand.ts'
import { Done, StandBar } from './Stand.tsx'
import { useFull } from '../fullscreen.ts'
import { go, moveSound, plural, sound } from '../ui.ts'

export type Mode = 'ansehen' | 'ueben' | 'pruefen'
export const lineKey = (l: CourseLine) => `line:${l.courseId}/${l.id}`
interface Miss { ply: number; san: string; text: string; verdict?: Verdict }

/** Erklärt einen Zug, zu dem der Kurs nichts sagt, mit einer echten Engine-Rechnung. */
function explain(r: MoveReview, expected: string): string {
  const c = new Chess(r.fen); c.move(r.san)
  if (c.isCheckmate()) return 'Das ist sogar matt. In dieser Variante geht es aber anders weiter.'
  const pv = pvToSan(c.fen(), r.reply ? [r.reply] : []), score = `Stockfish: ${fmtScore(r.after)} statt ${fmtScore(r.before)} aus Sicht von Weiß.`
  if (r.loss < 5) return `${r.san} ist spielbar, gehört aber nicht zu dieser Variante. ${score}`
  return pv[0] ? `${r.san} erlaubt ${pv[0]}. ${describeMove(c.fen(), pv[0])} ${score}` : `In dieser Variante ist ${expected} vorgesehen. ${score}`
}
const known = new Map<string, Verdict>()

export function Trainer({ course, line: first, mode, mixed = false, open = 1, onMode, onLine, onDone, next, aside }: {
  course: Course; line: CourseLine; mode: Mode; mixed?: boolean; /** Zählt gezielt gewählte Varianten. 0: Die Kursseite wurde nur geöffnet, das Vollbild wartet auf den ersten Zug. */ open?: number; onMode?: (m: Mode) => void; onLine?: (l: CourseLine, ply?: number) => void
  onDone?: (ok: boolean) => void; next?: { title: string; run: () => void }; /** Steht am PC unter der Übung, am Handy darunter. Im Vollbild entfällt es. */ aside?: ReactNode
}) {
  const [roll, setRoll] = useState(false)
  const s = useStore()
  const [line, setLine] = useState(first), [ply, setPly] = useState(0), [flip, setFlip] = useState(course.side === 'b')
  const [misses, setMisses] = useState<Miss[]>([]), [note, setNote] = useState<{ san: string; text: string | null; verdict?: Verdict } | null>(null), eco = useData<Eco>('eco'), [, seen] = useState(0)
  const [hint, setHint] = useState(0), [helped, setHelped] = useState(false), [run, setRun] = useState(0)
  const abort = useRef<AbortController | null>(null), gone = useRef<AbortController | null>(null), doneRef = useRef(false)
  const view = mode === 'ansehen', test = mode === 'pruefen', side = course.side
  const total = line.sans.length, done = !view && ply >= total, mine = !view && !done && heroToMove(side, ply)

  /** Beim Ansehen antwortet der Gegner an diesem Halbzug von selbst. Wer in der Zugliste springt, bleibt stehen. */
  const [answer, setAnswer] = useState(0), myTurn = ply < total && heroToMove(side, ply)
  useEffect(() => {
    if (!view || roll || answer !== ply || ply >= total || myTurn) return
    const t = setTimeout(() => { moveSound(line.sans[ply]); setPly(ply + 1) }, ply === 0 ? 700 : 480)
    return () => clearTimeout(t)
  }, [view, roll, answer, ply, line, total, myTurn])
  const [began, setBegan] = useState(!view || open > 0), [won, setWon] = useState(false)
  useEffect(() => { if (open || !view) setBegan(true) }, [open, view])
  /** Der erste eigene Zug: Die Variante gilt als angefangen, und das Brett bekommt den ganzen Bildschirm. */
  const begin = (l = line) => { setBegan(true); beginLine(lineKey(l)) }
  const jump = (p: number, l = line, on = false) => { setLine(l); setPly(p); setAnswer(on ? p : -1) }
  const forward = () => { if (ply >= total) return; begin(); moveSound(line.sans[ply]); jump(ply + 1, line, true) }
  useEffect(() => { if (view) { abort.current?.abort(); setNote(null) } }, [ply, line, view])

  const reset = (l = line, at = 0) => { abort.current?.abort(); setLine(l); setPly(at); setMisses([]); setNote(null); setHint(0); setHelped(false); setWon(false); setAnswer(at); doneRef.current = false; setRun((r) => r + 1) }
  useEffect(() => { reset(first) }, [first, mode, mixed])
  useEffect(() => () => abort.current?.abort(), [])

  useEffect(() => {
    if (view || done || mine) return
    const t = setTimeout(() => { moveSound(line.sans[ply]); setPly(ply + 1) }, ply === 0 ? 600 : 420)
    return () => clearTimeout(t)
  }, [ply, line, view, done, mine, run])

  useEffect(() => {
    if (!done || doneRef.current) return
    doneRef.current = true
    const ok = misses.length === 0 && !helped
    sound(ok ? 'good' : 'end')
    const before = standOf(get(), course).tone
    if (test) grade(lineKey(line), ok)
    update((st) => { const x = (st.lines[lineKey(line)] ??= { guided: 0, tests: 0, perfect: 0 }); if (test) { x.tests++; if (ok) x.perfect++ } else { x.guided++; if (ok) x.clean = (x.clean ?? 0) + 1 } })
    setWon(before !== 'gruen' && standOf(get(), course).tone === 'gruen')
    onDone?.(ok)
  }, [done])

  // Theorie steht sofort fest. Kurszüge jenseits der Eröffnungsliste bewertet Stockfish.
  const verdictAt = (i: number): Verdict | undefined => !line.ucis[i] ? undefined : eco?.positions[epd(line.fens[i + 1])] ? 'buch' : known.get(line.fens[i] + line.ucis[i])
  const upto = useRef(0), busy = useRef(false); upto.current = view ? total : ply
  useEffect(() => {
    if (!eco || busy.current) return
    const ac = new AbortController(), todo = () => line.ucis.findIndex((_, i) => i < upto.current && !verdictAt(i)); gone.current = ac; busy.current = true
    void (async () => { for (let i; (i = todo()) >= 0 && !ac.signal.aborted;) { const r = await rateMove(line.fens[i], line.ucis[i], { book: false, ply: i, signal: ac.signal, ms: 160 }); if (r) { known.set(r.fen + r.uci, r.verdict); seen((n) => n + 1) } } })().catch(() => {}).finally(() => { if (gone.current === ac) busy.current = false })
  }, [ply, line, eco, view])
  useEffect(() => () => { gone.current?.abort(); busy.current = false }, [line])
  // Im Kurs ist fast jeder Zug Theorie. Angezeigt wird deshalb nur, was davon abweicht.
  const marks = Object.fromEntries(line.ucis.slice(0, view ? line.ucis.length : ply).flatMap((_, i) => { const v = verdictAt(i); return v && v !== 'buch' ? [[i, v]] : [] })), shownBadge = ply > 0 && !note ? marks[ply - 1] : undefined

  const play = (m: BoardMove) => {
    const c = new Chess(line.fens[ply]), mv = c.move(m), uci = mv.from + mv.to + (mv.promotion ?? '')
    // Beim Ansehen darf der eigene Zug auch in eine andere Kurslinie führen. Alles andere ist falsch, auch wenn es legal ist.
    const way = view ? ways.find((x) => x.uci === uci) : undefined, to = way && (way.lines.find((x) => x.line === line) ?? way.lines[0])
    if (to) { begin(to.line); moveSound(mv.san); setRoll(false); jump(to.ply + 1, to.line, true); onLine?.(to.line, to.ply + 1); return }
    const a = judge(course, line, ply, uci, mv.san, mixed)
    if (a.kind === 'right' || a.kind === 'switch') { begin(a.kind === 'switch' ? a.line : line); if (a.kind === 'switch') setLine(a.line); moveSound(mv.san); setNote(null); setHint(0); setPly(ply + 1); return }
    sound('bad')
    const fen = line.fens[ply], expected = line.sans[ply], firstMiss = !misses.some((x) => x.ply === ply)
    if (firstMiss && !view) { addMistake(fen, mv.san, expected, course.title); setMisses((x) => [...x, { ply, san: mv.san, text: '' }]) }
    const say = (text: string) => { setNote((n) => (n?.san === mv.san ? { ...n, text } : n)); setMisses((x) => x.map((y) => (y.ply === ply && y.san === mv.san ? { ...y, text } : y))) }
    setNote({ san: mv.san, text: null })
    if (a.kind === 'known') setTimeout(() => say(a.text))
    if (a.kind === 'other-line') return void setTimeout(() => say(`${mv.san} gehört zur Variante „${a.line.name}“. Hier trainierst du „${line.name}“.`))
    abort.current?.abort(); const ac = (abort.current = new AbortController())
    rateMove(fen, uci, { book: false, ply, signal: ac.signal, ms: 300 }).then((r) => {
      if (!r) return
      if (a.kind !== 'known') say(explain(r, expected))
      setNote((n) => (n?.san === mv.san ? { ...n, verdict: r.verdict } : n)); setMisses((x) => x.map((y) => (y.ply === ply && y.san === mv.san ? { ...y, verdict: r.verdict } : y)))
    }).catch(() => { if (a.kind !== 'known') say(`In dieser Variante ist ${expected} vorgesehen.`) })
  }

  // Der eigene Zug und die Antwort darauf stehen zusammen da, sonst wäre die Erklärung zum eigenen Zug sofort wieder weg.
  const said = useMemo(() => (ply > 1 && !heroToMove(side, ply - 1) ? [ply - 2, ply - 1] : ply ? [ply - 1] : []).map((i) => { const c = course.comments[epd(line.fens[i + 1])]; return { i, own: heroToMove(side, i), text: c || describeMove(line.fens[i], line.sans[i]), auto: !c } }), [ply, line, course, side])
  const traps = [...new Map(course.lines.flatMap((l) => l.wrong).filter((w) => epd(w.fen) === epd(line.fens[ply])).map((w) => [w.san, w])).values()]
  const ways = view && myTurn ? branches(course, line.fens[ply]) : [], replies = view && myTurn && ply ? branches(course, line.fens[ply - 1]) : []
  const nextUci = line.ucis[ply]
  // Abspielen: Die Pause richtet sich nach der Länge der Erklärung, damit man sie lesen kann.
  useEffect(() => { if (!roll) return; if (!view || ply >= total) return setRoll(false); const t = setTimeout(() => { moveSound(line.sans[ply]); setPly(ply + 1) }, ply ? Math.min(9000, 1500 + 42 * (said.at(-1)?.text.length ?? 0)) : 500); return () => clearTimeout(t) }, [roll, ply, view, line])
  const from = Math.max(0, ply - 4), right = note && nextUci ? line.sans.slice(from, ply + 1) : null
  const arrows: Arrow[] = !view && mine && (hint > 1 || right) && nextUci ? [{ from: nextUci.slice(0, 2), to: nextUci.slice(2, 4), tone: 'hint' }] : view && myTurn && s.settings.guide ? ways.map((w) => ({ from: w.uci.slice(0, 2), to: w.uci.slice(2, 4), tone: w.uci === nextUci ? 'best' as const : 'user' as const })) : []
  const [full, toggleFull] = useFull(view ? 'ansehen' : 'ueben', began)
  const card = s.srs[lineKey(line)], ok = misses.length === 0 && !helped, own = heroMoves(line, side), played = line.sans.slice(0, ply).filter((_, i) => heroToMove(side, i)).length

  const modes = onMode && <Seg label="Trainingsart" value={mode} onChange={onMode} items={[{ id: 'ansehen', title: 'Ansehen' }, { id: 'ueben', title: 'Üben' }, { id: 'pruefen', title: 'Prüfen' }]} />

  return <div className={'play-grid' + (full ? ' vollbild learn' : '')}>
    <div className="board-col">
      {full && <div className="topbar"><button className="icon" aria-label="Zur Übersicht" title="Zur Übersicht" onClick={() => setBegan(false)}><ArrowLeft size={20} /></button>{modes ?? <b>{mixed ? 'Gemischte Varianten' : line.name}</b>}</div>}
      <Board fen={line.fens[ply]} flip={flip} last={ply ? line.ucis[ply - 1] : undefined} movable={mine || (view && myTurn) ? side : null}
        onMove={play}
        arrows={arrows} badge={shownBadge ? { square: line.ucis[ply - 1].slice(2, 4), verdict: shownBadge } : undefined} hint={!view && mine && hint === 1 ? nextUci?.slice(0, 2) : undefined} />
      <div className="under">
        <span className="turn"><i className={mine || view ? (heroToMove('w', ply) ? 'w' : 'b') : side === 'w' ? 'b' : 'w'} />{done ? 'Variante beendet' : view ? (ply >= total ? 'Ende' : myTurn ? 'Du' : 'Gegner') : mine ? 'Du bist am Zug' : 'Gegner zieht'}</span>
        {view ? <Nav onFirst={() => jump(0, line, true)} onPrev={() => { setRoll(false); jump(heroBefore(side, ply)) }} onNext={forward} onLast={() => { setRoll(false); jump(total) }}><button aria-label={roll ? 'Anhalten' : 'Abspielen'} title={roll ? 'Anhalten' : 'Variante abspielen'} aria-pressed={roll} onClick={() => { if (!roll) begin(); if (!roll && ply >= total) jump(0); setAnswer(ply); setRoll(!roll) }}>{roll ? <Pause size={17} /> : <Play size={17} />}</button></Nav>
          : <button className="btn quiet" onClick={() => reset()}><RotateCcw size={16} />Neu starten</button>}
        <button className="icon" aria-label="Brett drehen" title="Brett drehen" onClick={() => setFlip(!flip)}><FlipVertical2 size={18} /></button>
        <button className="icon" aria-label={full ? 'Vollbild verlassen' : 'Vollbild'} title={full ? 'Vollbild verlassen' : 'Vollbild'} onClick={() => { setBegan(true); toggleFull() }}>{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
      </div>
    </div>
    <section className="panel train" aria-label="Training">
      {!full && modes}
      <div className="line-title"><h2>{mixed && !done ? 'Gemischte Varianten' : line.name}</h2>{line.kind === 'falle' && (!mixed || done) && <span className="tag warn">Falle</span>}{card && card.box >= MASTERED_BOX && <span className="tag good">Beherrscht</span>}</div>
      {!view && <div className="pace"><Bar value={own ? played / own : 0} /><small>{done ? plural(own, 'eigener Zug', 'eigene Züge') : `Zug ${Math.min(own, played + 1)} von ${own}`}{misses.length > 0 && `, ${plural(misses.length, 'Fehler', 'Fehler')}`}</small></div>}
      <div className="talk"><Mascot size={78} mood={done ? (ok ? 'froh' : 'denkt') : note ? 'oh' : 'froh'} /><div className="coach bubble" aria-live="polite">
        {done ? <>
          {won && <p className="lead won"><Done size={26} />{titleOf(course)} geschafft! Du hast jede Variante fehlerfrei gespielt.</p>}
          <p className="lead">{ok ? <><Check size={20} className="c-good" />Fehlerfrei gespielt.</> : <><TriangleAlert size={20} className="c-warn" />{misses.length ? plural(misses.length, 'Stelle', 'Stellen') + ' zum Wiederholen.' : 'Mit Hilfe geschafft.'}</>}</p>
          {misses.map((x) => <p key={x.ply + x.san} className="miss">{x.verdict && <VIcon v={x.verdict} size={18} />} <b>{moveNo(x.ply)} <San san={x.san} /></b> statt <b><San san={line.sans[x.ply]} /></b>{x.text && <>: <Txt>{x.text}</Txt></>}</p>)}
          {test && <p className="muted">{ok ? 'Die Variante kommt später wieder dran.' : 'Die Variante kommt in zehn Minuten wieder in deine Wiederholung.'}</p>}
          <StandBar x={standOf(s, course)} />
        </> : note ? <>
          <p className="lead"><TriangleAlert size={20} className="c-bad" /><San san={note.san} /> ist hier nicht richtig.</p>
          {right && <p className="right">Richtige Zugfolge: {right.map((x, i) => { const k = from + i, no = k % 2 === 0 || i === 0 ? moveNo(k) + ' ' : ''; return i === right.length - 1 ? <b key={k}>{no}<San san={x} /></b> : <span key={k}>{no}<San san={x} /> </span> })}</p>}
          {!test && note.verdict && note.verdict !== 'buch' && <p className="vline"><VIcon v={note.verdict} size={22} quiet /><span>Für sich genommen: <b>{VERDICT[note.verdict].label}</b></span></p>}
          {test ? <p>Versuch es noch einmal. Die Erklärung bekommst du am Ende.</p> : <p>{note.text === null ? 'Stockfish prüft den Zug …' : <Txt>{note.text}</Txt>}</p>}
        </> : test ? <p>{mine ? `Finde den ${Math.floor(ply / 2) + 1}. Zug aus dem Gedächtnis.` : 'Der Gegner überlegt …'}</p> : <>
          {!said.length && <p><Txt>{line.summary || course.short}</Txt></p>}
          {said.map((x) => <div key={x.i} className={'said' + (x.own ? ' own' : '')}><p><small>{x.own ? 'Du' : 'Gegner'}</small><b>{moveNo(x.i)} <San san={line.sans[x.i]} /></b></p><p title={x.auto ? 'Automatisch aus der Stellung berechnet' : undefined}><Txt>{x.text}</Txt></p></div>)}
        </>}
      </div></div>
      {view && traps.map((w) => <p key={w.san} className="trap"><TriangleAlert size={16} /><span><b>Häufiger Fehler: <San san={w.san} />.</b> <Txt>{w.text}</Txt></span></p>)}
      {([['Du hast die Wahl', ways, nextUci], ['Der Gegner kann auch anders antworten', replies, line.ucis[ply - 1]]] as const).map(([title, list, cur]) => list.length > 1 && <div className="ways" key={title}><h3>{title}</h3>{list.map((w) => <button key={w.uci} className={w.uci === cur ? 'on' : ''} aria-pressed={w.uci === cur} onClick={() => { const t = w.lines.find((x) => x.line === line) ?? w.lines[0]; setRoll(false); moveSound(w.san); jump(t.ply + 1, t.line, true); onLine?.(t.line, t.ply + 1) }}><b><San san={w.san} /></b><span>{w.lines.map((x) => x.line.name).slice(0, 2).join(' · ')}{w.lines.length > 2 && ` +${w.lines.length - 2}`}</span></button>)}</div>)}
      <MoveList sans={view ? line.sans : line.sans.slice(0, ply)} at={ply} marks={marks} onPick={view ? (p) => { setRoll(false); jump(p) } : undefined} />
      <div className="actions">
        {done ? <>
          {next && (test || ok) && <button className="btn main" onClick={next.run}>{next.title}</button>}
          {(!next || !ok) && !test && onMode && <button className="btn main" onClick={() => onMode('pruefen')}>Ohne Hilfe prüfen</button>}
          <button className="btn" onClick={() => reset()}><RotateCcw size={16} />Wiederholen</button>
        </> : view ? <button className="btn main" onClick={() => onMode?.('ueben')}>Jetzt üben</button>
          : !test && <button className="btn" disabled={!mine} onClick={() => { setHint(Math.min(2, hint + 1)); setHelped(true) }}><Lightbulb size={16} />{hint ? 'Zug zeigen' : 'Tipp'}</button>}
        <button className="btn quiet" onClick={() => go('eroeffnungen/explorer/' + line.ucis.slice(0, ply).join(','))}><Compass size={16} />Frei ausprobieren</button>
        {view && <button className="btn quiet" aria-pressed={s.settings.guide} onClick={() => update((x) => { x.settings.guide = !x.settings.guide })}><MoveUpRight size={16} />{s.settings.guide ? 'Pfeil ausblenden' : 'Pfeil einblenden'}</button>}
      </div>
    </section>
    {!full && aside}
  </div>
}

export const weightOf = (l: CourseLine) => { const c = get().srs[lineKey(l)]; return !c ? 3 : c.due <= Date.now() ? 4 + c.lapses : 1 / (1 + c.box) }

/** Endloses Training: Der Gegner wählt bei jedem Durchgang eine andere Variante. */
export function MixedTrainer({ course, onExit, aside }: { course: Course; onExit: () => void; aside?: ReactNode }) {
  const [line, setLine] = useState(() => pickLine(course, weightOf)), [n, setN] = useState(0)
  return <>
    <p className="strip"><Shuffle size={16} />Der Gegner wählt seine Antworten selbst. Linien, die dir schwerfallen, kommen öfter.{n > 0 && <b>{plural(n, 'Durchgang', 'Durchgänge')}</b>}<button className="link" onClick={onExit}>Einzelne Varianten</button></p>
    <Trainer key={line.id + n} course={course} line={line} mode="pruefen" mixed aside={aside} next={{ title: 'Nächste Variante', run: () => { setLine(pickLine(course, weightOf, line.id)); setN(n + 1) } }} />
  </>
}
