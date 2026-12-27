import { useState } from 'react'
import { ChevronRight, Play as PlayIcon } from 'lucide-react'
import { Bar, Head } from '../components/common.tsx'
import { Ring, Section } from '../components/ui.tsx'
import { Mascot } from '../components/Art.tsx'
import { MistakeRunner } from '../components/MistakeRunner.tsx'
import { CATS, cardKey, keyOf, patternName, queue } from '../state/fehler.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { get, useStore } from '../state/store.ts'
import { plural, useTraining } from '../ui.ts'

/** Meine Fehler trainieren: Aufgaben aus den eigenen analysierten Partien. */
export default function Mistakes({ route }: { route: string[] }) {
  const [, cat = '', id] = route
  return cat ? <Session key={route.join('/')} cat={cat === 'partie' ? 'alle' : cat} game={cat === 'partie' ? id : undefined} /> : <Overview />
}
function Overview() {
  const s = useStore(), all = queue(s), due = all.filter((x) => x.due).length, safe = (m: (typeof all)[number]) => (s.srs[cardKey(m.key)]?.box ?? 0) >= MASTERED_BOX, open = s.games.filter((g) => g.mode !== 'zwei' && g.moves.length && !g.accuracy).length
  const freq = new Map<string, number>(); for (const { m } of all) if (m.task!.pattern) freq.set(m.task!.pattern, (freq.get(m.task!.pattern) ?? 0) + m.count)
  const top = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 5)
  return <><Head title="Meine Fehler" text="Stellungen aus deinen eigenen Partien" />
    {!all.length ? <section className="panel solo"><div className="talk"><Mascot size={84} /><div className="bubble"><p className="lead">Noch keine Aufgaben.</p><p>Sobald eine Partie analysiert ist, werden deine Fehler hier zu Aufgaben. {open > 0 && `${plural(open, 'gespeicherte Partie wartet', 'gespeicherte Partien warten')} noch auf ein Review.`}</p></div></div><div className="actions"><a className="btn main" href="#/spielen">Partie spielen</a></div></section> : <>
      <section className="panel next"><Ring value={all.filter(safe).length / all.length} size={72}>{all.filter(safe).length}/{all.length}</Ring><div><h2>{due ? plural(due, 'Stellung ist jetzt dran', 'Stellungen sind jetzt dran') : 'Gerade ist nichts fällig'}</h2><p>{due ? 'Häufige und schwere Fehler kommen zuerst.' : 'Du kannst trotzdem vorzeitig üben.'} {all.filter(safe).length} von {all.length} sitzen sicher.</p></div><a className="btn main" href="#/fehler/alle"><PlayIcon size={16} />{due ? 'Jetzt trainieren' : 'Vorzeitig üben'}</a></section>
      <Section title="Bereiche"><div className="themes">{CATS.slice(1).map((c) => { const q = all.filter((x) => c.has(x.m)); return q.length ? <a key={c.id} href={'#/fehler/' + c.id}><b>{c.title}</b><small>{c.text}</small><span className="score-l"><Bar value={q.filter(safe).length / q.length} /><small>{q.filter((x) => x.due).length ? `${q.filter((x) => x.due).length} jetzt dran` : plural(q.length, 'Stellung', 'Stellungen')}</small></span></a> : <div key={c.id} className="none"><b>{c.title}</b><small>{c.text}</small><small className="muted">Noch keine Stellung</small></div> })}</div></Section>
      {top.length > 0 && <section className="panel"><h2>Deine häufigsten Muster</h2><div className="rows">{top.map(([p, n]) => <div key={p}><span>{patternName(p)}</span><Bar value={n / top[0][1]} tone="bad" /><small className="wide">{n}×</small></div>)}</div><p className="muted small">Je häufiger ein Muster vorkommt, desto früher kehren seine Aufgaben zurück.</p></section>}
    </>}
  </>
}
function Session({ cat, game }: { cat: string; game?: string }) {
  useTraining('taktik')
  const [list] = useState(() => { const q = queue(get(), cat, Date.now(), game), due = q.filter((x) => x.due); return (due.length ? due : q).slice(0, 20) }), [i, setI] = useState(0), [marks, setMarks] = useState<boolean[]>([]), x = list[i], title = game ? 'Fehler dieser Partie' : CATS.find((c) => c.id === cat)?.title ?? 'Alle Fehler'
  if (!x) return <><Head title={title} /><section className="panel solo"><h2>{list.length ? 'Runde geschafft' : 'Hier gibt es keine Aufgabe'}</h2><p className="prose">{list.length ? `${marks.filter(Boolean).length} von ${plural(list.length, 'Stellung', 'Stellungen')} auf Anhieb richtig. Was nicht saß, kommt bald wieder.` : 'Aus analysierten Partien entstehen hier Aufgaben.'}</p><div className="actions"><a className="btn main" href="#/fehler">Zur Übersicht<ChevronRight size={16} /></a></div></section></>
  return <><Head title={title} text={`${i + 1} von ${list.length}`}><div className="score" aria-label="Verlauf dieser Sitzung">{marks.slice(-12).map((ok, k) => <i key={k} className={ok ? 'ok' : 'no'} />)}</div></Head>
    <MistakeRunner key={keyOf(x.m) + i} m={x.m} onNext={() => setI(i + 1)} nextTitle={i + 1 < list.length ? 'Nächste Stellung' : 'Abschließen'} onResult={(ok) => setMarks((a) => [...a, ok])} /></>
}
