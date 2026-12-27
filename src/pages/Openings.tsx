import { useRef, useState } from 'react'
import { Dumbbell, Plus, RotateCcw, Search, Star } from '../components/icons.tsx'
import { Dialog, Head, Seg } from '../components/common.tsx'
import { lineKey } from '../components/Trainer.tsx'
import { StandBar } from '../components/Stand.tsx'
import { Mini } from '../components/Mini.tsx'
import { Podium, Section, Stat } from '../components/ui.tsx'
import { courses, fold, readCustom } from '../data.ts'
import { titleOf, type Course } from '../chess/course.ts'
import { nextLine } from '../state/plan.ts'
import { standOf, stepOf } from '../state/stand.ts'
import { update, useStore } from '../state/store.ts'
import { go, plural, useTraining } from '../ui.ts'
import AllOpenings from './AllOpenings.tsx'
import Cards from './Cards.tsx'
import { CoursePage, EcoPage } from './Course.tsx'
import ExplorerView from './Explorer.tsx'
import Praxis from './Praxis.tsx'
import Repertoire from './Repertoire.tsx'

const TABS = [{ id: 'kurse', title: 'Kurse', text: 'Komplette Varianten mit Erklärung' }, { id: 'repertoire', title: 'Repertoire', text: 'Was du mit Weiß und Schwarz spielst' }, { id: 'alle', title: 'Alle', text: 'Jede benannte Eröffnung zum Üben' }, { id: 'explorer', title: 'Explorer', text: 'Fortsetzungen mit Zahlen aus echten Partien' }] as const

export default function Openings({ route }: { route: string[] }) {
  useTraining('eroeffnungen')
  const [, tab = '', a = '', b = ''] = route
  if (tab === 'kurs') return <CoursePage key={a} id={a} start={b} />
  if (tab === 'praxis') { const c = courses().find((x) => x.id === a); return c ? <Praxis key={a} course={c} /> : <CoursePage id={a} start="" /> }
  if (tab === 'karten') return <Cards key={a} from={a} />
  if (tab === 'eco') return <EcoPage key={a + b} idx={+a} side={b === 'w' || b === 'b' ? b : undefined} />
  const cur = TABS.find((x) => x.id === tab) ?? TABS[0]
  return <>
    <Head title="Eröffnungen" text={cur.text}><Seg label="Bereich" value={cur.id} onChange={(v) => go('eroeffnungen' + (v === 'kurse' ? '' : '/' + v))} items={TABS.map(({ id, title }) => ({ id, title }))} /></Head>
    {cur.id === 'kurse' ? <CourseList /> : cur.id === 'repertoire' ? <Repertoire /> : cur.id === 'alle' ? <AllOpenings /> : <ExplorerView key={a} start={a} />}
  </>
}

/** Auftritt über den Kursen: Wiederholen geht vor, sonst die nächste neue Variante. */
function Next({ all }: { all: Course[] }) {
  const s = useStore(), lines = all.flatMap((c) => c.lines), done = lines.filter((l) => stepOf(s, l) === 3).length, due = lines.filter((l) => (s.srs[lineKey(l)]?.due ?? Infinity) <= Date.now()).length, begun = all.filter((c) => standOf(s, c).tone !== 'neu').length
  const n = nextLine(s, all), first = all.find((c) => c.id === 'italian-game') ?? all[0], to = n ? `eroeffnungen/kurs/${n.course.id}/${n.line.id}` : `eroeffnungen/kurs/${first.id}`
  const stats = begun > 0 && <><Stat label="Varianten geschafft" value={done.toLocaleString('de-DE')} note={`von ${lines.length.toLocaleString('de-DE')}`} /><Stat label="Kurse begonnen" value={begun} note={`von ${all.length}`} /><Stat label="Heute fällig" value={due} note={due ? 'zum Wiederholen' : 'alles frisch'} /></>
  if (due) return <Podium art="eroeffnung" hue="eroeffnungen" kick="Zuerst auffrischen" title={plural(due, 'Variante ist fällig', 'Varianten sind fällig')} text="Kurz vor dem Vergessen wiederholt bleibt eine Variante am längsten im Kopf." stats={stats}><button className="btn main" onClick={() => go('wiederholen')}><RotateCcw size={18} />Wiederholen</button>{n && <button className="btn" onClick={() => go(to)}>Neue Variante</button>}</Podium>
  return <Podium art="eroeffnung" hue="eroeffnungen" kick={n ? 'Als Nächstes' : 'Dein erster Kurs'} title={n ? n.line.name : titleOf(first)} text={n ? `${titleOf(n.course)}, ${n.course.side === 'w' ? 'mit Weiß' : 'mit Schwarz'}. ${n.course.short}` : `${first.short} Du siehst jede Variante erst mit Erklärung und spielst sie dann aus dem Kopf.`} stats={stats}><button className="btn main" onClick={() => go(to)}><Dumbbell size={18} />{n ? 'Weiterlernen' : 'Kurs beginnen'}</button></Podium>
}

export function CourseCard({ c }: { c: Course }) {
  const s = useStore(), x = standOf(s, c), l = c.lines.find((x) => x.kind === 'haupt') ?? c.lines[0], mine = s.repertoire.includes(c.id)
  return <a className={'ccard ' + x.tone} href={`#/eroeffnungen/kurs/${c.id}`}><Mini fen={l.fens[Math.min(l.fens.length - 1, 8)]} flip={c.side === 'b'} />
    <div><h3>{titleOf(c)}{mine && <Star size={15} solid className="star" aria-label="In deinem Repertoire" />}</h3><p>{c.short}</p><div className="meta"><i className={'dotc ' + c.side} />{c.side === 'w' ? 'Weiß' : 'Schwarz'}{c.level && <span>{c.level}</span>}</div><StandBar x={x} /></div></a>
}

function CourseList() {
  const s = useStore(), all = courses(), [g, setG] = useState(''), [side, setSide] = useState<'' | 'w' | 'b'>(''), [q, setQ] = useState(''), [add, setAdd] = useState(false), w = fold(q).split(/\s+/).filter(Boolean)
  const last = (c: Course) => Math.max(0, ...c.lines.map((l) => s.srs[lineKey(l)]?.last ?? 0)), begun = (c: Course) => standOf(s, c).tone !== 'neu'
  const shown = all.filter((c) => (!g || c.group === g) && (!side || c.side === side) && w.every((x) => fold(`${c.title} ${c.name} ${c.eco} ${c.short}`).includes(x))), mine = shown.filter(begun).sort((a, b) => last(b) - last(a)), fresh = shown.filter((c) => !begun(c))
  const grid = (l: Course[]) => <div className="cards">{l.map((c) => <CourseCard key={c.id} c={c} />)}</div>
  return <>
    <Next all={all} />
    <div className="finder"><label className="search"><Search size={18} /><input type="search" value={q} aria-label="Kurse durchsuchen" placeholder="Kurs suchen" onChange={(e) => setQ(e.target.value)} /></label>
      <Seg label="Farbe" value={side} onChange={setSide} items={[{ id: '', title: 'Alle' }, { id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} />
      <select aria-label="Art der Eröffnung" value={g} onChange={(e) => setG(e.target.value)}><option value="">Alle Arten</option>{[...new Set(all.map((c) => c.group))].map((x) => <option key={x}>{x}</option>)}</select></div>
    {mine.length > 0 && <Section title="Angefangen" more={<small className="muted">{plural(mine.length, 'Kurs', 'Kurse')}</small>}>{grid(mine)}</Section>}
    {fresh.length > 0 && (mine.length ? <Section title="Noch nicht angefangen" more={<small className="muted">{plural(fresh.length, 'Kurs', 'Kurse')}</small>}>{grid(fresh)}</Section> : grid(fresh))}
    {!shown.length && <p className="muted pad">Dazu gibt es keinen Kurs. Unter „Alle“ stehen weitere Eröffnungen zum Üben.</p>}
    <button className="btn center" onClick={() => setAdd(true)}><Plus size={16} />Eigenen Kurs hinzufügen</button>
    {add && <AddCourse onClose={() => setAdd(false)} />}
  </>
}

function AddCourse({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState(''), [side, setSide] = useState<'w' | 'b'>('w'), [text, setText] = useState(''), [err, setErr] = useState(''), file = useRef<HTMLInputElement>(null)
  const save = () => {
    const src = text.trimStart().startsWith('---') ? text : `pgn|${side}|${title.trim() || 'Eigener Kurs'}\n${text}`
    try { const c = readCustom(src); if (courses().some((x) => x.id === c.id)) throw new Error('Ein Kurs mit diesem Namen existiert schon'); update((s) => { s.custom.push(src) }); onClose(); go('eroeffnungen/kurs/' + c.id) } catch (e) { setErr((e as Error).message + '.') }
  }
  return <Dialog title="Eigenen Kurs hinzufügen" onClose={onClose}>
    <p>Füge eine PGN-Datei mit Varianten und Kommentaren ein. Jede Variante wird zu einer trainierbaren Linie. Kurse im Rochade-Format funktionieren auch.</p>
    <label className="field"><span>Name</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Zum Beispiel Trompowsky" /></label>
    <div className="field"><span>Du spielst</span><Seg label="Du spielst" value={side} onChange={setSide} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} /></div>
    <label className="field"><span>PGN</span><textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. d4 Nf6 2. Bg5 {Die Trompowsky-Eröffnung.} Ne4 (2... d5 3. Bxf6) 3. Bf4" /></label>
    <input ref={file} type="file" accept=".pgn,.md,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setTitle((t) => t || f.name.replace(/\.\w+$/, '')) } }} />
    {err && <p className="error" role="alert">{err}</p>}
    <div className="actions"><button className="btn main" disabled={!text.trim()} onClick={save}>Kurs speichern</button><button className="btn" onClick={() => file.current?.click()}>Datei auswählen</button></div>
  </Dialog>
}
