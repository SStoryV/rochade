import { Chess } from 'chess.js'
import { Check, Compass, Plus, RotateCcw, Shuffle, Star, Users, X } from '../components/icons.tsx'
import { Mini } from '../components/Mini.tsx'
import { San } from '../components/common.tsx'
import { StandBar } from '../components/Stand.tsx'
import { lineKey } from '../components/Trainer.tsx'
import { Empty, Podium, Section, Stat } from '../components/ui.tsx'
import { courses, useData, type Explorer } from '../data.ts'
import { titleOf, type Course } from '../chess/course.ts'
import { coverage, type Cover } from '../state/coverage.ts'
import { standOf, stepOf } from '../state/stand.ts'
import { update, useStore } from '../state/store.ts'
import { go, plural } from '../ui.ts'

const toggle = (id: string) => update((x) => { x.repertoire = x.repertoire.includes(id) ? x.repertoire.filter((y) => y !== id) : [...x.repertoire, id] })
/** Die Zugfolge bis zur Lücke in der Schreibweise des Explorers. */
const way = (...sans: string[]) => { const c = new Chess(); return sans.filter(Boolean).map((x) => { const m = c.move(x); return m.from + m.to }).join(',') }
const pct = (v: number) => `${Math.round(v * 100)} %`

/** Worauf bin ich vorbereitet? Die Anteile stammen aus gezählten Partien, die Zuordnung aus den Kursen selbst. */
function Covered({ list }: { list: Cover[] }) {
  return <Section title="Worauf du vorbereitet bist" text="So oft spielen Gegner diese Züge. Zu Lücken stehen passende Kurse daneben."><div className="covers">{list.map((c) => <section className="panel" key={c.side + c.first}>
    <header><i className={'dotc ' + c.side} /><h3>{c.side === 'b' ? 'Mit Schwarz' : <>Mit Weiß nach 1. <San san={c.first} /></>}</h3><strong>{pct(c.known)}<small> abgedeckt</small></strong></header>
    <ul>{c.replies.map((r) => <li key={r.san} className={r.mine.length ? 'has' : ''}><b>{c.side === 'b' ? '1. ' : '1… '}<San san={r.san} /></b><span className="share" title={`${pct(r.share)} der Partien`}><i style={{ width: `${Math.min(100, r.share * 150)}%` }} /><small>{pct(r.share)}</small></span>
      <span className="who">{r.mine.length ? r.mine.map((m) => <a key={m.id} href={`#/eroeffnungen/kurs/${m.id}`}><Check size={14} />{titleOf(m)}</a>) : r.offer.length ? r.offer.slice(0, 2).map((o) => <button key={o.id} onClick={() => toggle(o.id)} aria-label={`${titleOf(o)} ins Repertoire aufnehmen`}><Plus size={14} />{titleOf(o)}</button>) : <a className="look" href={`#/eroeffnungen/explorer/${way(c.first, r.san)}`}><Compass size={14} />Im Explorer ansehen</a>}</span></li>)}</ul>
  </section>)}</div></Section>
}

/** Eigenes Repertoire: ausgewählte Kurse je Farbe mit Stand, dazu die Lücken gegen häufige Züge. */
export default function Repertoire() {
  const s = useStore(), all = courses(), ex = useData<Explorer>('explorer'), mine = all.filter((c) => s.repertoire.includes(c.id)), lines = mine.flatMap((c) => c.lines.map((l) => ({ c, l }))), due = lines.filter(({ l }) => (s.srs[lineKey(l)]?.due ?? Infinity) <= Date.now()).length, next = lines.find(({ l }) => !s.srs[lineKey(l)]), done = lines.filter(({ l }) => stepOf(s, l) === 3).length
  const list = ex ? coverage(mine, all, ex) : []
  if (!mine.length) return <><Empty art="eroeffnung" title="Noch kein Repertoire" text="Wähle für jede Farbe ein paar Kurse. Der Tagesplan übt sie bevorzugt, und das Game Review zeigt dir, wo eine Partie davon abwich." />
    <Section title="Zum Anfangen geeignet"><div className="rows-card reper">{all.filter((c) => c.level === 'Einsteiger').slice(0, 6).map((c) => <Line key={c.id} c={c}><button className="btn" onClick={() => toggle(c.id)}><Plus size={16} />Aufnehmen</button></Line>)}</div></Section></>
  const stats = <><Stat label="Varianten geschafft" value={done} note={`von ${lines.length}`} /><Stat label="Kurse" value={mine.length} note={`${mine.filter((c) => c.side === 'w').length} mit Weiß, ${mine.filter((c) => c.side === 'b').length} mit Schwarz`} /><Stat label="Heute fällig" value={due} note={due ? 'zum Wiederholen' : 'alles frisch'} /></>
  return <>
    {due ? <Podium art="karten" hue="eroeffnungen" kick="Dein Repertoire" title={plural(due, 'Variante ist fällig', 'Varianten sind fällig')} text="Danach sitzt dein Repertoire wieder." stats={stats}><button className="btn main" onClick={() => go('wiederholen')}><RotateCcw size={18} />Wiederholen</button>{next && <button className="btn" onClick={() => go(`eroeffnungen/kurs/${next.c.id}/${next.l.id}`)}>Neue Variante</button>}</Podium>
      : next ? <Podium art="karten" hue="eroeffnungen" kick="Als Nächstes neu" title={next.l.name} text={`${titleOf(next.c)}, ${next.c.side === 'w' ? 'mit Weiß' : 'mit Schwarz'}.`} stats={stats}><button className="btn main" onClick={() => go(`eroeffnungen/kurs/${next.c.id}/${next.l.id}`)}>Weiterlernen</button></Podium>
      : <Podium art="karten" hue="eroeffnungen" kick="Dein Repertoire" title="Alles im Training, nichts fällig" text="Mit den Karten hältst du einzelne Stellungen frisch." stats={stats}><button className="btn main" onClick={() => go('eroeffnungen/karten')}>Karten üben</button></Podium>}
    <div className="sides">{(['w', 'b'] as const).map((k) => { const l = mine.filter((c) => c.side === k); return <Section key={k} title={k === 'w' ? 'Mit Weiß' : 'Mit Schwarz'}>{l.length ? <div className="rows-card reper">{l.map((c) => <Line key={c.id} c={c}><a className="btn" href={`#/eroeffnungen/kurs/${c.id}/gemischt`}><Shuffle size={16} />Üben</a><a className="icon" href={`#/eroeffnungen/praxis/${c.id}`} aria-label={`Praxistest ${titleOf(c)}`} title="Praxistest"><Users size={18} /></a><button className="icon" aria-label={`${titleOf(c)} aus dem Repertoire nehmen`} title="Aus dem Repertoire nehmen" onClick={() => toggle(c.id)}><X size={18} /></button></Line>)}</div>
      : <a className="nothing" href="#/eroeffnungen"><Star size={22} /><span><b>Noch kein Kurs für {k === 'w' ? 'Weiß' : 'Schwarz'}</b><small>Öffne einen Kurs und tippe auf „Ins Repertoire“.</small></span></a>}</Section> })}</div>
    {list.length > 0 && <Covered list={list} />}
    {ex && list.length > 0 && <p className="muted small">{ex.source}</p>}
  </>
}
const Line = ({ c, children }: { c: Course; children: React.ReactNode }) => { const s = useStore(), l = c.lines.find((x) => x.kind === 'haupt') ?? c.lines[0]; return <div className="rowx"><a href={`#/eroeffnungen/kurs/${c.id}`}><Mini fen={l.fens[Math.min(l.fens.length - 1, 8)]} flip={c.side === 'b'} /><span className="row-t"><b>{titleOf(c)}</b><StandBar x={standOf(s, c)} /></span></a><span className="tools">{children}</span></div> }
