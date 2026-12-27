import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, Lightbulb, Play, RotateCcw, Route, Star, Timer, Undo2 } from '../components/icons.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { Head, Seg } from '../components/common.tsx'
import { Count, Podium, Section, Stat } from '../components/ui.tsx'
import { CHAPTERS, fenOf, guards, knightMoves, knightTask, shortest, SPEEDS, stage, STAGES, starsFor, type KnightTask, type Speed } from '../chess/springer.ts'
import { count, noteRun, update, useStore } from '../state/store.ts'
import { go, plural, sound, toTop, useKeys, useTraining, playClock } from '../ui.ts'

const SECONDS = 90, PENALTY = 3
export const runKey = (s: Speed) => (s === 'mittel' ? 'springer' : 'springer-' + s)
const arrowsOf = (path: string[], tone: Arrow['tone']): Arrow[] => path.slice(1).map((to, i) => ({ from: path[i], to, tone }))
const Stars = ({ n, size = 13 }: { n: number; size?: number }) => <span className="stars" role="img" aria-label={`${n} von 3 Sternen`}>{[1, 2, 3].map((k) => <Star key={k} size={size} className={k <= n ? 'on' : ''} />)}</span>

/** Springerlauf: den Springer auf sicheren Feldern ans Ziel führen, in festen Stufen oder auf Zeit. */
export default function Springer({ route }: { route: string[] }) {
  useTraining('taktik')
  const n = Math.floor(+route[2]), speed = (route[2] in SPEEDS ? route[2] : 'mittel') as Speed
  return route[1] === 'stufe' && n >= 1 && n <= STAGES ? <Stage key={n} n={n} /> : route[1] === 'zeit' ? <Timed key={speed} speed={speed} /> : <Overview />
}

function Overview() {
  const s = useStore(), sum = Object.values(s.stages).reduce((a, b) => a + b, 0), next = [...Array(STAGES)].findIndex((_, i) => !s.stages[i + 1]) + 1, [speed, setSpeed] = useState<Speed>('mittel'), run = s.runs[runKey(speed)]
  return <><Head title="Springerlauf" text="Sicher zum Ziel, in möglichst wenigen Zügen" />
    <Podium hue="endspiele" art="springer" title={next ? `Stufe ${next}` : 'Alle Stufen gespielt'} text="Der Springer darf weder auf besetzte noch auf gedeckte Felder. Für den kürzesten Weg ohne Hilfe gibt es drei Sterne." value={sum / (STAGES * 3)} note={`${sum} von ${STAGES * 3} Sternen`}><a className="btn main" href={`#/springer/stufe/${next || 1}`}><Play size={17} />{next ? `Stufe ${next} spielen` : 'Von vorn spielen'}</a></Podium>
    <div className="with-side"><div className="stack wide-g">{CHAPTERS.map((c, k) => { const got = [...Array(10)].reduce((a, _, i) => a + (s.stages[k * 10 + i + 1] ?? 0), 0); return <Section key={c.title} title={c.title} text={c.text} more={<span className="tag">{got} von 30 Sternen</span>}><div className="stages">{[...Array(10)].map((_, i) => { const n = k * 10 + i + 1; return <a key={n} className={(n === next ? 'next' : '') + (s.stages[n] ? ' done' : '')} href={`#/springer/stufe/${n}`} aria-label={`Stufe ${n}, ${s.stages[n] ?? 0} von 3 Sternen`}><b>{n}</b><Stars n={s.stages[n] ?? 0} /></a> })}</div></Section> })}</div>
      <section className="panel" aria-label="Springerlauf auf Zeit"><h2>Auf Zeit</h2><p className="muted">Neunzig Sekunden. Jedes Ziel zählt einen Punkt, der kürzeste Weg einen zweiten. Ein gedecktes Feld kostet {PENALTY} Sekunden.</p><Seg label="Schwierigkeit" value={speed} onChange={setSpeed} items={(Object.keys(SPEEDS) as Speed[]).map((id) => ({ id, title: SPEEDS[id] }))} />
        <p className="lead">{run ? `Rekord ${run.best}` : 'Noch kein Rekord'}</p><a className="btn" href={`#/springer/zeit/${speed}`}><Timer size={17} />Zum Zeitlauf</a></section></div></>
}

/** Prüft einen Sprung. Die Begründung nennt den Wächter, der das Feld deckt. */
function check(task: KnightTask, at: string, sq: string): { ok: true } | { ok: false; far?: boolean; text: string; arrow?: Arrow } {
  if (!knightMoves(at).includes(sq)) return { ok: false, far: true, text: `Von ${at} springt der Springer nicht nach ${sq}.` }
  if (task.foes.some((f) => f.sq === sq)) return { ok: false, text: `Auf ${sq} steht eine Figur.` }
  const by = guards(task.foes).get(sq); return by ? { ok: false, text: `${sq} wird von ${by} gedeckt.`, arrow: { from: by, to: sq, tone: 'bad' } } : { ok: true }
}
const TIPS = ['Der Springer wechselt mit jedem Sprung die Feldfarbe. Auf ein gleichfarbiges Feld braucht er immer eine gerade Zahl an Zügen.', 'Denke vom Ziel aus rückwärts: Von welchen sicheren Feldern aus erreicht er es im letzten Sprung?', 'Sind die direkten Wege gesperrt, suche ein sicheres Sprungbrett abseits der langen Linien.']

function Stage({ n }: { n: number }) {
  const s = useStore(), task = useMemo(() => stage(n), [n]), [path, setPath] = useState([task.from]), [jumps, setJumps] = useState(0), [slips, setSlips] = useState(0), [helped, setHelped] = useState(false), [show, setShow] = useState(false), [solved, setSolved] = useState(false), [tip, setTip] = useState<string | null>(null), [bad, setBad] = useState<Arrow | null>(null), [say, setSay] = useState('')
  const at = path.at(-1)!, done = at === task.to, got = done && !solved ? starsFor(jumps, task.min, slips, helped) : 0, best = useMemo(() => shortest(task.from, task.to, task.foes)!, [task])
  const reset = () => { setPath([task.from]); setJumps(0); setSlips(0); setHelped(false); setShow(false); setSolved(false); setTip(null); setBad(null); setSay('') }
  useEffect(() => { if (!bad) return; const t = setTimeout(() => setBad(null), 1400); return () => clearTimeout(t) }, [bad])
  const tap = (sq: string) => {
    if (done || solved || sq === at) return
    const r = check(task, at, sq); if (!r.ok) { sound('bad'); setSay(r.text); setBad(r.arrow ?? null); if (!r.far) setSlips(slips + 1); return }
    const k = jumps + 1; setPath([...path, sq]); setJumps(k); setSay(''); setTip(null); setBad(null)
    if (sq !== task.to) return sound('move')
    const stars = starsFor(k, task.min, slips, helped); sound(stars === 3 ? 'win' : 'good'); update((x) => { x.stages[n] = Math.max(x.stages[n] ?? 0, stars); count(x, 'felder') })
  }
  // Zurücknehmen macht den Sprung nicht ungeschehen: Die Zahl der Sprünge bleibt.
  const undo = () => { if (path.length > 1 && !done) { setPath(path.slice(0, -1)); setTip(null); setSay('') } }
  const hint = () => { setHelped(true); setTip(shortest(at, task.to, task.foes)![1]); setSay('') }, onward = () => go(n < STAGES ? `springer/stufe/${n + 1}` : 'springer')
  useKeys({ Enter: () => { if (done) onward() }, Backspace: undo, r: reset })
  const marks = show && !done ? [...guards(task.foes).keys()] : []
  return <><Head title={`Stufe ${n}`} text={CHAPTERS[Math.floor((n - 1) / 10)].title} /><Count n={Object.keys(s.stages).length} of={STAGES} what="Stufen geschafft" /><div className="play-grid">
    <div className={'board-col goal' + (show ? ' watched' : '')}><Board fen={fenOf(solved ? task.from : at, task.foes)} onTap={done || solved ? undefined : tap} hint={task.to} marks={marks} arrows={solved ? arrowsOf(best, 'best') : done ? [...arrowsOf(best, 'best'), ...(jumps > task.min ? arrowsOf(path, 'user') : [])] : [...(bad ? [bad] : []), ...(tip ? [{ from: at, to: tip, tone: 'hint' as const }] : [])]} />
      <div className="under"><span className="turn" role="status">{solved ? 'Kürzester Weg' : done ? 'Geschafft' : say || `Von ${at} nach ${task.to}`}</span><span className="muted small">{done || solved ? plural(jumps, 'Sprung', 'Sprünge') : `${jumps} von mindestens ${task.min} Sprüngen`}</span></div></div>
    <section className={'panel' + (done || solved ? '' : ' act-first')} aria-label="Stufe">
      {done && !solved ? <div className="note" aria-live="polite"><Stars n={got} size={30} /><p className="lead">{got === 3 ? 'Perfekt gelöst.' : jumps > task.min ? `Es geht in ${task.min} Sprüngen, du hast ${jumps} gebraucht.` : slips ? 'Kürzester Weg, aber mit Fehltritt.' : 'Kürzester Weg, aber mit Hilfe.'}</p>{jumps > task.min && <p className="muted small">Der kürzeste Weg: {best.join(', ')}.</p>}</div>
        : solved ? <div className="note"><p className="lead">{best.join(', ')}</p><p>So geht es in {task.min} Sprüngen. Spiele die Stufe jetzt selbst, um Sterne zu bekommen.</p></div>
          : <div className="note"><p className="lead"><Route size={18} />Ziel: {task.to}</p><p>Der kürzeste sichere Weg hat {task.min} Sprünge.</p></div>}
      <div className="actions">{done && !solved ? <><button className="btn main" autoFocus onClick={onward}>{n < STAGES ? 'Nächste Stufe' : 'Zur Übersicht'}<ArrowRight size={16} /></button><button className="btn" onClick={reset}><RotateCcw size={16} />Noch einmal</button></>
        : solved ? <button className="btn main" onClick={reset}><RotateCcw size={16} />Selbst spielen</button>
          : <><button className="btn" disabled={path.length < 2} onClick={undo}><Undo2 size={16} />Zurück</button><button className="btn" onClick={hint}><Lightbulb size={16} />Tipp</button><button className="btn" aria-pressed={show} onClick={() => { setShow(!show); setHelped(true) }}>{show ? <EyeOff size={16} /> : <Eye size={16} />}Gedeckte Felder</button><button className="btn quiet" onClick={() => { setHelped(true); setSolved(true); setTip(null); setBad(null) }}>Lösung</button></>}</div>
      {!done && !solved && <p className="muted small">{TIPS[Math.floor((n - 1) / 10)]}</p>}
      <p className="muted small">Bestes Ergebnis: {s.stages[n] ? plural(s.stages[n], 'Stern', 'Sterne') : 'noch offen'}. <a className="link" href="#/springer">Alle Stufen</a></p></section></div></>
}

interface Leg { task: KnightTask; steps: number }
function Timed({ speed }: { speed: Speed }) {
  const key = runKey(speed), s = useStore(), best = s.runs[key], [task, setTask] = useState(() => knightTask(0, speed)), [at, setAt] = useState(task.from), [steps, setSteps] = useState(0), [end, setEnd] = useState(0), [left, setLeft] = useState(SECONDS), [legs, setLegs] = useState<Leg[]>([])
  const [bad, setBad] = useState<Arrow | null>(null), [done, setDone] = useState<{ record: boolean } | null>(null), [say, setSay] = useState(''), now = useRef(legs); now.current = legs
  const scoreOf = (l: Leg[]) => l.reduce((a, x) => a + (x.steps === x.task.min ? 2 : 1), 0), clean = legs.filter((l) => l.steps === l.task.min).length, slow = legs.filter((l) => l.steps > l.task.min)
  const fresh = (level: number, from?: string) => { const t = knightTask(level, speed, Math.random, from); setTask(t); setAt(t.from); setSteps(0) }
  const start = () => { setLegs([]); setDone(null); setBad(null); setSay(''); fresh(0); setLeft(SECONDS); setEnd(playClock() + SECONDS * 1000); sound('start'); toTop(true) }
  useEffect(() => {
    if (!end) return
    const id = setInterval(() => {
      const l = Math.max(0, (end - playClock()) / 1000); setLeft(l); if (l > 0) return
      clearInterval(id); const score = scoreOf(now.current); let record = false
      update((x) => { record = noteRun(x, key, score); count(x, 'felder') }); setDone({ record: record && score > 0 }); setEnd(0); sound('end')
    }, 100)
    return () => clearInterval(id)
  }, [end])
  useEffect(() => { if (!bad) return; const t = setTimeout(() => setBad(null), 1100); return () => clearTimeout(t) }, [bad])
  const tap = (sq: string) => {
    if (!end || sq === at) return
    const r = check(task, at, sq); if (!r.ok) { if (r.far) return; sound('bad'); setSay(`${r.text} −${PENALTY} s`); setBad(r.arrow ?? null); setEnd(end - PENALTY * 1000); return }
    const n = steps + 1; setBad(null); setSay(''); setAt(sq); setSteps(n)
    if (sq !== task.to) return sound('move')
    sound('good'); setSay(n === task.min ? 'Kürzester Weg.' : `Es ging auch in ${plural(task.min, 'Zug', 'Zügen')}.`); setLegs([...legs, { task, steps: n }]); fresh(legs.length + 1, sq)
  }
  useKeys({ Enter: () => { if (!end) start() } })
  return <><Head title={`Zeitlauf, ${SPEEDS[speed]}`} /><div className="play-grid">
    <div className="board-col goal"><Board fen={fenOf(at, task.foes)} onTap={end ? tap : undefined} hint={end ? task.to : undefined} arrows={bad ? [bad] : []} />
      <div className="under"><span className="turn" role="status">{end ? say || `Ziel: ${task.to}` : done ? 'Lauf beendet' : 'Bereit'}</span>{end > 0 && <span className="muted small">{steps} von mindestens {task.min} Zügen</span>}</div></div>
    <section className="panel" aria-label="Lauf"><div className="statgrid two-up"><Stat label="Punkte" value={scoreOf(legs)} note={plural(clean, 'kürzester Weg', 'kürzeste Wege')} /><Stat label="Zeit" value={(end ? Math.ceil(left) : SECONDS) + ' s'} note={best?.best ? `Rekord ${best.best}` : 'Noch kein Rekord'} /></div>
      {done && <p className="lead" role="status">{done.record ? 'Neuer Rekord: ' : ''}{plural(scoreOf(legs), 'Punkt', 'Punkte')} bei {plural(legs.length, 'Ziel', 'Zielen')}.</p>}
      {done && slow.length > 0 && <div><h3>Das ging kürzer</h3><div className="rows">{slow.slice(0, 5).map((l, i) => <div key={i} className="two-c"><span>{l.task.from} nach {l.task.to}: {l.steps} statt {l.task.min}</span><span>{shortest(l.task.from, l.task.to, l.task.foes)!.join(', ')}</span></div>)}</div></div>}
      {!end && !done && <p className="muted">Tippe die Felder an, auf die der Springer ziehen soll. Jedes Ziel zählt einen Punkt, der kürzeste Weg einen zweiten. Ein gedecktes Feld kostet {PENALTY} Sekunden.</p>}
      <div className="actions">{end ? <button className="btn" onClick={() => { setEnd(0); setLeft(SECONDS) }}>Abbrechen</button> : <button className="btn main cta" onClick={start}>{done ? <RotateCcw size={18} /> : <Play size={18} />}{done ? 'Noch einmal' : 'Lauf starten'}</button>}</div>
      {best?.last.length ? <div><h3>Letzte Läufe</h3><p className="tags">{best.last.slice(0, 8).map((r) => <span className="tag" key={r.at}>{r.score}</span>)}</p></div> : null}</section></div></>
}
