import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, Blocks, BookOpen, Brain, Castle, Check, ChevronRight, Compass, Crown, Eye, Flag, Gauge, Lightbulb, Puzzle, RotateCcw, Shield, Swords, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Head, San, Txt } from '../components/common.tsx'
import { Practice } from '../components/Practice.tsx'
import { Count, Ring } from '../components/ui.tsx'
import { Board, type BoardMove } from '../components/Board.tsx'
import { CATEGORIES, LESSONS, type ExerciseStep, type Lesson, type Step } from '../content/lessons.ts'
import { count, update, useStore } from '../state/store.ts'
import { go, moveSound, plural, sound, toTop, useTraining } from '../ui.ts'

export default function Learn({ route }: { route: string[] }) {
  useTraining('lernen')
  const l = LESSONS.find((x) => x.id === route[1])
  return l ? <LessonView key={l.id} l={l} /> : <Overview />
}

const CAT_ICON: Record<string, LucideIcon> = { grundlagen: Crown, eroeffnungen: BookOpen, mittelspiel: Brain, endspiele: Flag, taktik: Puzzle, strategie: Compass, angriff: Swords, verteidigung: Shield, bauernstrukturen: Blocks, figurenaktivitaet: Gauge, koenigssicherheit: Castle }
function Overview() {
  const s = useStore(), fin = LESSONS.filter((l) => s.lessons[l.id]?.finished).length, cur = LESSONS.find((l) => !s.lessons[l.id]?.finished) ?? LESSONS[0], begun = (s.lessons[cur.id]?.done.length ?? 0) > 0
  const part = (l: Lesson) => { const p = s.lessons[l.id]; return p?.finished ? 1 : (p?.done.length ?? 0) / (l.steps.length + 1) }
  return <>
    <Head title="Lektionen" text={`${fin} von ${LESSONS.length} abgeschlossen`} />
    <section className="panel next"><Ring value={fin / LESSONS.length} size={72}>{Math.round((fin / LESSONS.length) * 100)}%</Ring><div><small className="muted">{fin === LESSONS.length ? 'Alles geschafft. Zum Auffrischen' : begun ? 'Hier geht es weiter' : 'Als Nächstes'}</small><h2>{cur.title}</h2><p>{cur.intro}</p></div><button className="btn main" onClick={() => go('lernen/' + cur.id)}>{begun ? 'Weiterlernen' : 'Lektion starten'}<ArrowRight size={16} /></button></section>
    {CATEGORIES.map((c) => { const list = LESSONS.filter((l) => l.cat === c.id), I = CAT_ICON[c.id] ?? Brain, done = list.filter((l) => s.lessons[l.id]?.finished).length; return <section className="cat" key={c.id}><div className="cat-h"><span className="glyph"><I size={20} /></span><div><h2>{c.title}</h2><p className="muted">{c.text}</p><small className="muted">{done} von {list.length} fertig</small></div></div><div className="rows-card">{list.map((l) => <a key={l.id} className={'rowx' + (l === cur ? ' now' : '')} href={`#/lernen/${l.id}`}><span className={'check-dot' + (part(l) === 1 ? ' ok' : part(l) ? ' half' : '')}>{part(l) === 1 && <Check size={14} />}</span><span className="row-t"><b>{l.title}</b><small>{l.intro}</small></span><small className="muted">{plural(l.steps.length, 'Schritt', 'Schritte')}</small><ChevronRight size={18} className="chev" /></a>)}</div></section> })}
  </>
}

function LessonView({ l }: { l: Lesson }) {
  const s = useStore(), p = s.lessons[l.id], [i, setI] = useState(() => (p && !p.finished ? Math.min(l.steps.length, [...l.steps.keys()].find((k) => !p.done.includes(k)) ?? l.steps.length) : 0)), step = l.steps[i], idx = LESSONS.indexOf(l), nx = LESSONS[idx + 1]
  const mark = (k: number) => update((st) => { const x = (st.lessons[l.id] ??= { done: [], finished: false }); if (!x.done.includes(k)) x.done.push(k) })
  const next = () => { if (step?.type === 'text' || step?.type === 'puzzles') mark(i); setI(i + 1); toTop() }
  useEffect(() => { if (i === l.steps.length) update((st) => { const x = (st.lessons[l.id] ??= { done: [], finished: false }); const was = x.finished; x.finished = l.steps.every((q, k) => q.type === 'puzzles' || x.done.includes(k)); if (x.finished && !was) count(st, 'lektionen') }) }, [i])
  return <>
    <Head title={l.title} text={l.intro} />
    <Count n={LESSONS.filter((x) => s.lessons[x.id]?.finished).length} of={LESSONS.length} what="Lektionen abgeschlossen" />
    <div className="steps" role="tablist" aria-label="Schritte">{[...l.steps, null].map((q: Step | null, k) => <button key={k} role="tab" aria-selected={k === i} className={(k === i ? 'on ' : '') + (p?.done.includes(k) || (!q && p?.finished) ? 'ok' : '')} onClick={() => setI(k)} title={q?.title ?? 'Zusammenfassung'}><i /><span>{q?.title ?? 'Zusammenfassung'}</span></button>)}</div>
    {!step ? <Summary l={l} next={nx} open={l.steps.flatMap((q, k) => (q.type !== 'puzzles' && !p?.done.includes(k) ? [{ k, title: q.title }] : []))} onOpen={setI} />
      : step.type === 'text' ? <div className="play-grid"><div className="board-col"><Board fen={step.fen} arrows={step.arrows?.map(([from, to]) => ({ from, to, tone: 'best' }))} marks={step.marks} /></div><section className="panel"><h2>{step.title}</h2><p className="prose"><Txt>{step.text}</Txt></p><div className="actions"><button className="btn main" onClick={next}>Weiter<ArrowRight size={16} /></button></div></section></div>
        : step.type === 'exercise' ? <Exercise key={i} s={step} onDone={() => mark(i)} onNext={next} />
          : step.type === 'play' ? <Practice key={i} title={step.title} prompt={step.prompt} fen={step.fen} goal={step.goal} onDone={() => mark(i)} onNext={next} />
            : <section className="panel solo"><h2>{step.title}</h2><p className="prose">{step.prompt}</p><div className="actions"><button className="btn main" onClick={() => { mark(i); go(`taktik/${step.theme}/auto`) }}>Aufgaben starten</button><button className="btn" onClick={next}>Zur Zusammenfassung</button></div></section>}
  </>
}

function Summary({ l, next, open, onOpen }: { l: Lesson; next?: Lesson; open: { k: number; title: string }[]; onOpen: (k: number) => void }) {
  return <section className="panel solo"><h2>Zusammenfassung</h2><ul className="check">{l.summary.map((x) => <li key={x}><Check size={18} /><Txt>{x}</Txt></li>)}</ul>
    {open.length > 0 && <div><p>Noch offen in dieser Lektion:</p><div className="filters">{open.map((o) => <button key={o.k} className="chip" onClick={() => onOpen(o.k)}>{o.title}</button>)}</div></div>}
    <div className="actions">{next && <a className="btn main" href={`#/lernen/${next.id}`}>Nächste Lektion: {next.title}</a>}<a className="btn" href="#/lernen">Alle Lektionen</a></div></section>
}

function Exercise({ s, onDone, onNext }: { s: ExerciseStep; onDone: () => void; onNext: () => void }) {
  const [sans, setSans] = useState<string[]>([]), [wrong, setWrong] = useState(''), [hint, setHint] = useState(false), [done, setDone] = useState(false), c = useMemo(() => { const x = new Chess(s.fen); sans.forEach((m) => x.move(m)); return x }, [sans]), side = new Chess(s.fen).turn(), t = useRef(0)
  const h = c.history({ verbose: true }).at(-1), k = sans.length
  useEffect(() => () => clearTimeout(t.current), [])
  const finish = () => { setDone(true); sound('good'); onDone() }
  const play = (m: BoardMove) => {
    const san = new Chess(c.fen()).move(m).san, right = san === s.line[k], alt = k === 0 && s.accept?.includes(san)
    if (!right && !alt && !san.endsWith('#')) { sound('bad'); setWrong(san); return }
    const n = [...sans, san]; setSans(n); setWrong(''); moveSound(san)
    if (!right || k + 1 >= s.line.length) return finish()
    t.current = window.setTimeout(() => { const r = [...n, s.line[k + 1]]; setSans(r); moveSound(s.line[k + 1]); if (k + 2 >= s.line.length) finish() }, 500)
  }
  const first = new Chess(c.fen()), exp = !done && s.line[k] ? (() => { try { return first.move(s.line[k]) } catch { return null } })() : null
  const show = () => { setSans(s.line); setDone(true); setWrong('') }
  return <div className="play-grid"><div className="board-col"><Board fen={c.fen()} flip={side === 'b'} movable={done || c.turn() !== side ? null : side} onMove={play} last={h ? h.from + h.to : undefined} hint={hint && exp ? exp.from : undefined} /></div>
    <section className="panel"><h2>{s.title}</h2><p className="prose"><Txt>{s.prompt}</Txt></p>
      <div className="note" aria-live="polite">{done ? <><p className="lead"><Check size={20} className="c-good" />{sans.map((x, i) => <span key={i}><San san={x} /> </span>)}</p><p><Txt>{s.explain}</Txt></p></> : wrong ? <><p className="lead"><TriangleAlert size={20} className="c-bad" /><San san={wrong} /> löst die Aufgabe nicht.</p><p>Versuch es noch einmal.</p></> : hint ? <p><Txt>{s.hint}</Txt></p> : <p className="muted">Ziehe direkt auf dem Brett.</p>}</div>
      <div className="actions">{done ? <><button className="btn main" onClick={onNext}>Weiter<ArrowRight size={16} /></button><button className="btn" onClick={() => { setSans([]); setDone(false); setHint(false) }}><RotateCcw size={16} />Noch einmal</button></> : <><button className="btn" onClick={() => setHint(true)}><Lightbulb size={16} />Hinweis</button><button className="btn quiet" onClick={show}><Eye size={16} />Lösung</button></>}</div></section></div>
}
