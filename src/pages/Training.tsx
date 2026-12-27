import { Head } from '../components/common.tsx'
import { Row, Section } from '../components/ui.tsx'
import { ENDGAMES } from '../content/endgames.ts'
import { MASTERS } from '../content/masters.ts'
import { LESSONS } from '../content/lessons.ts'
import { courses } from '../data.ts'
import { STAGES } from '../chess/springer.ts'
import { PLACES } from '../nav.ts'
import { lineKey } from '../components/Trainer.tsx'
import { queue } from '../state/fehler.ts'
import { dueKeys } from '../state/srs.ts'
import { useStore } from '../state/store.ts'
import { plural } from '../ui.ts'

/** Übersicht aller Übungsarten mit dem jeweiligen Stand. */
export default function Training() {
  const s = useStore(), due = dueKeys(s.srs).length, cards = dueKeys(s.cards).length, blind = Object.values(s.blind).reduce((a, x) => a + x!.games, 0), wrong = queue(s).filter((x) => x.due).length, begun = courses().filter((c) => c.lines.some((l) => s.srs[lineKey(l)])).length
  const note: Record<string, string> = {
    taktik: `Wertung ${s.puzzles.rating}`, eroeffnungen: begun ? `${plural(begun, 'Kurs', 'Kurse')} begonnen` : 'Noch nichts begonnen', endspiele: `${ENDGAMES.filter((e) => s.endgames[e.id]?.wins).length} von ${ENDGAMES.length} geschafft`, lernen: `${LESSONS.filter((l) => s.lessons[l.id]?.finished).length} von ${LESSONS.length} fertig`,
    meister: `${MASTERS.filter((g) => s.masters[g.id]).length} von ${MASTERS.length} gespielt`, fehler: wrong ? `${wrong} jetzt dran` : 'Nichts fällig', 'taktik/sprint': s.runs['sprint-3']?.best ? `Rekord ${s.runs['sprint-3'].best}` : 'Noch kein Lauf', 'taktik/voraus': s.runs.voraus?.best ? `Rekord ${s.runs.voraus.best}` : 'Noch kein Lauf', einschaetzen: s.runs.urteil?.best ? `Bestwert ${s.runs.urteil.best}` : 'Noch keine Runde', springer: `${Object.values(s.stages).reduce((a, b) => a + b, 0)} von ${STAGES * 3} Sternen`, blind: blind ? plural(blind, 'Partie', 'Partien') : 'Noch keine Partie', 'eroeffnungen/karten': cards ? `${cards} fällig` : `${Object.keys(s.cards).length} gelernt`, koordinaten: s.runs['felder-w']?.best || s.runs['felder-b']?.best ? `Rekord ${Math.max(s.runs['felder-w']?.best ?? 0, s.runs['felder-b']?.best ?? 0)}` : 'Noch kein Lauf', wiederholen: due ? `${due} fällig` : 'Alles erledigt',
  }
  const part = (ids: string[]) => <div className="rows-card grid">{ids.map((id) => { const p = PLACES.find((x) => x.id === id)!; return <Row key={id} icon={p.icon} title={p.title} text={p.text} href={id}><span className={'tag' + ((id === 'wiederholen' && due) || (id === 'fehler' && wrong) || (id === 'eroeffnungen/karten' && cards) ? ' warn' : '')}>{note[id]}</span></Row> })}</div>
  return <><Head title="Training" text="Wähle, woran du arbeiten willst" />
    <Section title="Täglich dranbleiben" text="Was fällig ist und was aus deinen eigenen Partien stammt">{part(['wiederholen', 'fehler'])}</Section>
    <Section title="Können aufbauen" text="Inhalte in deinem Tempo">{part(['taktik', 'eroeffnungen', 'eroeffnungen/karten', 'endspiele', 'lernen', 'meister'])}</Section>
    <Section title="Denken und Tempo" text="Urteilen, rechnen und Spielen ohne Sicht">{part(['einschaetzen', 'taktik/voraus', 'taktik/sprint', 'blind', 'springer', 'koordinaten'])}</Section></>
}
