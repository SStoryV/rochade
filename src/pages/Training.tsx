import { Bar, Head } from '../components/common.tsx'
import { Row, Section } from '../components/ui.tsx'
import { Scene, type SceneName } from '../components/Art.tsx'
import { ENDGAMES } from '../content/endgames.ts'
import { MASTERS } from '../content/masters.ts'
import { LESSONS } from '../content/lessons.ts'
import { courses } from '../data.ts'
import { STAGES } from '../chess/springer.ts'
import { PLACES } from '../nav.ts'
import { queue } from '../state/fehler.ts'
import { stepOf } from '../state/stand.ts'
import { dueKeys } from '../state/srs.ts'
import { useStore } from '../state/store.ts'
import { plural } from '../ui.ts'

const place = (id: string) => PLACES.find((x) => x.id === id)!
/** Übersicht aller Übungsarten: zuerst, was wartet, dann die großen Bereiche, dann kurze Übungen. */
export default function Training() {
  const s = useStore(), run = (k: string) => s.runs[k]?.best, sum = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0), blind = Object.values(s.blind).reduce((a, x) => a + x!.games, 0), lines = courses().flatMap((c) => c.lines), solid = lines.filter((l) => stepOf(s, l) === 3).length, field = Math.max(run('felder-w') ?? 0, run('felder-b') ?? 0), stars = sum(s.stages)
  const due: [string, number, string][] = [['wiederholen', dueKeys(s.srs).length, 'fällig'], ['fehler', queue(s).filter((x) => x.due).length, 'aus deinen Partien'], ['eroeffnungen/karten', dueKeys(s.cards).length, 'Stellungen']]
  const eg = ENDGAMES.filter((e) => s.endgames[e.id]?.wins).length, fin = LESSONS.filter((l) => s.lessons[l.id]?.finished).length, seen = MASTERS.filter((g) => s.masters[g.id]).length
  // Bereich, Bild, Stand in Worten, Stand als Anteil. Ohne Anteil gibt es kein festes Ende.
  const big: [string, SceneName, string, number?][] = [
    ['taktik', 'taktik', s.puzzles.done.length ? `Wertung ${s.puzzles.rating}, ${plural(s.puzzles.done.length, 'Aufgabe', 'Aufgaben')} gelöst` : 'Noch keine Aufgabe gelöst'], ['eroeffnungen', 'eroeffnung', `${solid} von ${lines.length} Varianten geschafft`, solid / lines.length], ['endspiele', 'endspiel', `${eg} von ${ENDGAMES.length} geschafft`, eg / ENDGAMES.length],
    ['lernen', 'lernen', `${fin} von ${LESSONS.length} fertig`, fin / LESSONS.length], ['meister', 'meister', `${seen} von ${MASTERS.length} gespielt`, seen / MASTERS.length], ['blind', 'blind', blind ? plural(blind, 'Partie', 'Partien') + ' gespielt' : 'Noch keine Partie'],
  ]
  const small: [string, string][] = [['taktik/sprint', run('sprint-3') ? `Rekord ${run('sprint-3')}` : ''], ['taktik/voraus', run('voraus') ? `Rekord ${run('voraus')}` : ''], ['einschaetzen', run('urteil') ? `Bestwert ${run('urteil')}` : ''], ['springer', stars ? `${stars} von ${STAGES * 3} Sternen` : ''], ['koordinaten', field ? `Rekord ${field}` : '']]
  return <><Head title="Training" text="Wähle, woran du arbeiten willst" />
    <Section title="Jetzt dran"><div className="due">{due.map(([id, n, what]) => { const p = place(id); return <a key={id} href={'#/' + id} className={'hue-' + p.hue + (n ? '' : ' none')}><span className="glyph"><p.icon size={22} /></span><b>{n}</b><span>{p.title.replace('skarten', 's\u00adkarten')}</span><small>{n ? what : 'nichts fällig'}</small></a> })}</div></Section>
    <Section title="Können aufbauen"><div className="areas-g">{big.map(([id, art, note, part]) => { const p = place(id); return <a key={id} href={'#/' + id} className={'area hue-' + p.hue}><span className="area-a"><Scene name={art} /></span><h3>{p.title}</h3><p>{p.text}</p><small>{note}</small>{part !== undefined && <Bar value={part} />}</a> })}</div></Section>
    <Section title="Kurze Übungen"><div className="rows-card grid">{small.map(([id, note]) => { const p = place(id); return <Row key={id} hue={p.hue} icon={p.icon} title={p.title} text={p.text} href={id}>{note && <span className="tag">{note}</span>}</Row> })}</div></Section></>
}
