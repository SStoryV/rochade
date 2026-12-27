import { courses, THEMES } from '../data.ts'
import { titleOf } from '../chess/course.ts'
import { Columns } from '../components/Charts.tsx'
import { StandBar } from '../components/Stand.tsx'
import { lineKey } from '../components/Trainer.tsx'
import { Rank, Section, Stat } from '../components/ui.tsx'
import { ENDGAMES } from '../content/endgames.ts'
import { LESSONS } from '../content/lessons.ts'
import { MASTERS } from '../content/masters.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { standOf } from '../state/stand.ts'
import { dueAhead } from '../state/stats.ts'
import { useStore } from '../state/store.ts'
import { plural } from '../ui.ts'

const RECORDS: [string, string, string][] = [['sprint-3', 'Sprint, 3 Minuten', 'taktik/sprint/3'], ['sprint-5', 'Sprint, 5 Minuten', 'taktik/sprint/5'], ['sprint-x', 'Überleben', 'taktik/sprint/x'], ['voraus', 'Vorausdenken', 'taktik/voraus'], ['urteil', 'Stellung einschätzen', 'einschaetzen'], ['karten', 'Eröffnungskarten', 'eroeffnungen/karten'], ['karten-zeit', 'Karten auf Zeit', 'eroeffnungen/karten'], ['springer-leicht', 'Springerlauf, leicht', 'springer/zeit/leicht'], ['springer', 'Springerlauf, mittel', 'springer/zeit/mittel'], ['springer-schwer', 'Springerlauf, schwer', 'springer/zeit/schwer'], ['merken', 'Stellung merken', 'blind/merken'], ['felder-w', 'Koordinaten, Weiß', 'koordinaten'], ['felder-b', 'Koordinaten, Schwarz', 'koordinaten']]
const pct = (x: number) => Math.round(x * 100) + ' %'

export default function ProgressTraining() {
  const s = useStore(), p = s.puzzles, all = courses(), tried = p.solved + p.failed, begun = all.map((c) => ({ c, x: standOf(s, c) })).filter(({ x }) => x.tone !== 'neu').sort((a, b) => b.x.value - a.x.value)
  const mastered = Object.entries(s.srs).filter(([k, v]) => k.startsWith('line:') && v.box >= MASTERED_BOX).length, tests = Object.values(s.lines).reduce((a, x) => [a[0] + x.tests, a[1] + x.perfect], [0, 0]), fin = LESSONS.filter((l) => s.lessons[l.id]?.finished).length
  const motifs = THEMES.map((t) => ({ t, x: p.themes[t.id] })).filter((m) => m.x && m.x[0] + m.x[1] >= 3).map(({ t, x }) => ({ t, n: x[0] + x[1], r: x[0] / (x[0] + x[1]) })).sort((a, b) => a.r - b.r)
  const hard = Object.entries(s.srs).filter(([k, v]) => k.startsWith('line:') && v.lapses > 0).sort((a, b) => b[1].lapses - a[1].lapses).slice(0, 5).flatMap(([k, v]) => { for (const c of all) { const l = c.lines.find((x) => lineKey(x) === k); if (l) return [{ c, l, v }] } return [] })
  const ahead = dueAhead(s), waiting = ahead.reduce((a, x) => a + x.n, 0), runs = RECORDS.filter(([k]) => s.runs[k]?.best !== undefined), open = RECORDS.filter(([k]) => s.runs[k]?.best === undefined)
  return <>
    <div className="statgrid"><Stat label="Gelöste Aufgaben" value={p.done.length.toLocaleString('de-DE')} note={tried ? pct(p.solved / tried) + ' auf Anhieb' : 'noch keine'} href="taktik" /><Stat label="Varianten beherrscht" value={mastered} note={tests[0] ? `${tests[1]} von ${plural(tests[0], 'Prüfung', 'Prüfungen')} fehlerfrei` : 'noch keine Prüfung'} href="eroeffnungen" /><Stat label="Lektionen" value={`${fin} / ${LESSONS.length}`} href="lernen" /><Stat label="Endspiele" value={`${ENDGAMES.filter((e) => s.endgames[e.id]?.wins).length} / ${ENDGAMES.length}`} href="endspiele" /><Stat label="Meisterpartien" value={`${MASTERS.filter((g) => s.masters[g.id]?.runs).length} / ${MASTERS.length}`} href="meister" /></div>
    <div className="dash">
      <section><div className="sec"><h2>Kommende Wiederholungen</h2>{ahead[0].n > 0 && <a href="#/wiederholen">Jetzt wiederholen</a>}</div>{waiting ? <Columns label="Fällige Wiederholungen" low={5} head="Tag" cols={ahead.map(({ date, n }, i) => ({ x: i ? date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') : 'Heute', y: n, name: i ? date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Heute', text: n ? `${n} fällig` : 'nichts fällig' }))} /> : <p className="muted hollow">Wenn du Varianten prüfst oder Fehler übst, plant Rochade hier die nächsten Wiederholungen.</p>}</section>
      <section><div className="sec"><h2>Trefferquote nach Motiv</h2><small>{motifs.length ? 'schwächste zuerst' : ''}</small></div>{motifs.length ? <Rank of={1} hue="taktik" items={motifs.slice(0, 7).map(({ t, r, n }) => ({ name: t.title, n: r, text: `${pct(r)} aus ${n}`, href: `taktik/${t.id}/auto` }))} /> : <p className="muted hollow">Ab drei Versuchen pro Motiv siehst du hier, was dir schwerfällt.</p>}</section>
      <section><div className="sec"><h2>Eröffnungskurse</h2><a href="#/eroeffnungen">Alle Kurse</a></div>{begun.length ? <div className="rows">{begun.slice(0, 8).map(({ c, x }) => <a key={c.id} href={`#/eroeffnungen/kurs/${c.id}`}><span>{titleOf(c)}</span><StandBar x={x} /></a>)}</div> : <p className="muted hollow">Übe oder prüfe eine Variante, dann erscheint sie hier.</p>}</section>
      <section><h2>Schwierige Varianten</h2>{hard.length ? <div className="rows">{hard.map(({ c, l, v }) => <a key={c.id + l.id} href={`#/eroeffnungen/kurs/${c.id}/${l.id}`}><span><b>{titleOf(c)}</b><small> {l.name}</small></span><small className="wide">{v.lapses}-mal vergessen</small></a>)}</div> : <p className="muted hollow">Hier stehen Varianten, die du beim Prüfen vergessen hast.</p>}</section></div>
    <Section title="Bestwerte" text={runs.length ? undefined : 'Noch kein Lauf. Jeder Zeitlauf hält hier deinen besten Wert fest.'}>{runs.length > 0 && <div className="statgrid">{runs.map(([k, t, h]) => <Stat key={k} label={t} value={s.runs[k].best} note={`zuletzt ${s.runs[k].last.at(-1)?.score ?? s.runs[k].best}`} href={h} />)}</div>}{open.length > 0 && <div className="filters wrap">{open.map(([k, t, h]) => <a key={k} className="chip" href={'#/' + h}>{t}</a>)}</div>}</Section>
  </>
}
