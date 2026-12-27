import { useState } from 'react'
import { ArrowRight, Lightbulb, Target, TrendingUp } from '../components/icons.tsx'
import { Columns, Line } from '../components/Charts.tsx'
import { Bar, Head, Seg } from '../components/common.tsx'
import { CAT, CATS, Ic } from '../components/Tiles.tsx'
import { Rank, Section, Stat } from '../components/ui.tsx'
import { insights, type Insight } from '../state/insights.ts'
import { accuracyOf, changeOf, seriesOf } from '../state/overview.ts'
import { awards, leagueOf, streakOf } from '../state/rank.ts'
import { trained } from '../state/stats.ts'
import { today, useStore, type Area, type RatingKey, type State } from '../state/store.ts'
import { fmtDuration, go, plural } from '../ui.ts'
import ProgressGames from './ProgressGames.tsx'
import ProgressTraining from './ProgressTraining.tsx'

const VIEWS = [{ id: 'blick', title: 'Überblick' }, { id: 'partien', title: 'Partien' }, { id: 'training', title: 'Training' }] as const
const AREAS: Record<Area, [string, string]> = { eroeffnungen: ['Eröffnungen', 'eroeffnungen'], taktik: ['Taktik', 'taktik'], spielen: ['Partien', 'spielen'], lernen: ['Lernen und Endspiele', 'lernen'], analyse: ['Analyse', 'analyse'] }
const ICONS: Record<Insight['tone'], typeof Target> = { warn: Target, good: TrendingUp, info: Lightbulb }
const short = (d: Date) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), noon = (day: string) => new Date(day + 'T12:00')

export default function Progress({ route }: { route: string[] }) {
  const s = useStore(), view = VIEWS.find((x) => x.id === route[1])?.id ?? 'blick', total = Object.values(s.time).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + (y ?? 0), 0), 0)
  return <>
    <Head title="Fortschritt" text={`${plural(streakOf(s.time), 'Tag', 'Tage')} in Folge, ${fmtDuration(total)} trainiert`}><Seg label="Ansicht" value={view} onChange={(v) => go('fortschritt' + (v === 'blick' ? '' : '/' + v))} items={[...VIEWS]} /></Head>
    {view === 'partien' ? <ProgressGames /> : view === 'training' ? <ProgressTraining /> : <Overview s={s} />}
  </>
}

function Overview({ s }: { s: State }) {
  const tact = seriesOf(s, 'taktik'), cat = [...CATS].sort((a, b) => s.ratings[b].games - s.ratings[a].games)[0], game = seriesOf(s, cat), acc = accuracyOf(s), week = trained(s, 7), before = trained(s, 7, 7), tips = insights(s), list = (x: { y: number }[]) => x.slice(-14).map((v) => v.y)
  const area = (Object.keys(AREAS) as Area[]).map((a) => ({ a, v: Object.values(s.time).reduce((x, d) => x + (d[a] ?? 0), 0) })).filter((x) => x.v >= 60).sort((x, y) => y.v - x.v), sum = area.reduce((a, x) => a + x.v, 0)
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 13 + i); const v = Object.values(s.time[today(d)] ?? {}).reduce((a, b) => a + (b ?? 0), 0); return { d, v } }), goal = s.settings.goal, met = days.filter((x) => x.v >= goal * 60).length
  const aw = awards(s), won = aw.filter((a) => a.done).length, lg = leagueOf(s.puzzles.solved)
  return <>
    <div className="statgrid"><Stat label="Taktik" value={s.puzzles.rating} change={changeOf(tact)} since="in 7 Tagen" note={plural(s.puzzles.done.length, 'Aufgabe gelöst', 'Aufgaben gelöst')} spark={list(tact)} />
      <Stat label={CAT[cat]} value={s.ratings[cat].value} change={changeOf(game)} since="in 7 Tagen" note={s.ratings[cat].games ? plural(s.ratings[cat].games, 'gewertete Partie', 'gewertete Partien') : 'noch keine gewertete Partie'} spark={list(game)} />
      <Stat label="Genauigkeit" value={acc.value === null ? '–' : `${Math.round(acc.value)} %`} change={acc.change} since="zu den Partien davor" note={acc.value === null ? 'noch keine Auswertung' : 'in den letzten Partien'} spark={acc.list} />
      <Stat label="Training in 7 Tagen" value={fmtDuration(week)} change={before >= 60 ? Math.round((week - before) / 60) : null} since="min zur Woche davor" note={week < 60 ? 'noch nichts in dieser Woche' : 'gutes Tempo'} /></div>
    <div className="dash lead"><Ratings s={s} />
      <section><div className="sec"><h2>Trainingszeit in Minuten</h2><small>{met} von 14 Tagen am Ziel</small></div><Columns label="Trainingszeit" unit="" low={10} goal={{ y: goal, name: `Ziel ${goal}` }} head="Tag" cols={days.map(({ d, v }, i) => ({ x: i === 13 ? 'Heute' : i % 3 === 1 && i < 12 ? short(d).replace('.', '') : '', y: v / 60, name: d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }), text: v >= 60 ? fmtDuration(v) : 'kein Training' }))} /></section></div>
    {tips.length > 0 && <Section title="Was deine Daten zeigen" text="Jede Aussage stützt sich auf eine Mindestzahl eigener Züge oder Partien"><div className="tips">{tips.map((x) => { const I = ICONS[x.tone]; return <a key={x.id} className={'tip ' + x.tone} href={'#/' + x.href}><I size={26} /><b>{x.title}</b><p>{x.text}</p><span>{x.cta}<ArrowRight size={15} /></span></a> })}</div></Section>}
    <div className="dash trail"><Calendar time={s.time} />
      <section><div className="sec"><h2>Womit du trainierst</h2></div>{area.length ? <Rank tall hue="auswerten" items={area.map(({ a, v }) => ({ name: AREAS[a][0], n: v, text: `${fmtDuration(v)}, ${Math.round((v / sum) * 100)} %`, href: AREAS[a][1] }))} /> : <p className="muted">Nach den ersten Minuten siehst du hier, wie sich deine Zeit verteilt.</p>}</section></div>
    <Section title="Auszeichnungen" text={`${won} von ${aw.length} erreicht, Taktikstufe ${lg.name} ${lg.level}`}><div className="medals">{aw.map((a) => <div key={a.title} className={'medal' + (a.done ? ' done' : '')}><i><Ic id={a.icon} size={26} /></i><b>{a.title}</b><small>{a.text}</small>{!a.done && <Bar value={a.value} />}</div>)}</div></Section>
  </>
}

/** Wertungsverlauf mit Auswahl der Wertung und des Zeitraums. */
function Ratings({ s }: { s: State }) {
  const [key, setKey] = useState<RatingKey>('taktik'), [span, setSpan] = useState<'30' | '90' | 'alle'>('90'), from = Date.now() - (span === 'alle' ? 1e15 : +span * 864e5), full = seriesOf(s, key), pts = full.filter((p) => noon(p.day).getTime() >= from), name = (k: RatingKey) => (k === 'taktik' ? 'Taktik' : CAT[k])
  const points = pts.map((p) => ({ y: p.y, t: noon(p.day).getTime(), label: noon(p.day).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) })), diff = pts.length > 1 ? Math.round(pts.at(-1)!.y - pts[0].y) : 0
  return <section><div className="sec"><h2>Wertungsverlauf</h2>{points.length > 1 && <small className="delta"><i className={diff > 0 ? 'up' : diff < 0 ? 'down' : ''}>{diff > 0 ? '+' : diff < 0 ? '−' : '±'}{Math.abs(diff)}</i> seit {short(noon(pts[0].day))}</small>}</div>
    <div className="cfilter"><div className="filters" role="group" aria-label="Wertung">{(['taktik', ...CATS] as RatingKey[]).filter((k) => k === 'taktik' || k === key || s.ratings[k].games).map((k) => <button key={k} className={'chip' + (key === k ? ' on' : '')} aria-pressed={key === k} onClick={() => setKey(k)}>{name(k)}</button>)}</div><Seg label="Zeitraum" value={span} onChange={setSpan} items={[{ id: '30', title: '30 Tage' }, { id: '90', title: '90 Tage' }, { id: 'alle', title: 'Alles' }]} /></div>
    {points.length > 1 ? <Line key={key + span} points={points} label={`Wertung ${name(key)}`} /> : <p className="muted hollow">{full.length > 1 ? 'In diesem Zeitraum gibt es zu wenige Werte.' : `Sobald du an zwei Tagen ${key === 'taktik' ? 'Aufgaben gelöst' : 'gewertete Partien gespielt'} hast, erscheint hier der Verlauf.`}</p>}</section>
}

/** Halbes Jahr auf einen Blick. Die Stufen stehen für 1, 10, 20 und 40 Minuten. */
function Calendar({ time }: { time: State['time'] }) {
  const [at, setAt] = useState<number | null>(null), weeks = 26, end = new Date(); end.setHours(12, 0, 0, 0); const back = (weeks - 1) * 7 + ((end.getDay() + 6) % 7)
  const all = [...Array(back + 1)].map((_, i) => { const d = new Date(end); d.setDate(d.getDate() - back + i); const v = Object.values(time[today(d)] ?? {}).reduce((a, b) => a + (b ?? 0), 0); return { d, v, l: v >= 2400 ? 4 : v >= 1200 ? 3 : v >= 600 ? 2 : v >= 60 ? 1 : 0 } })
  const on = all.filter((x) => x.l).length, months = [...Array(weeks)].map((_, w) => { const d = all[w * 7].d, p = w ? all[w * 7 - 7].d : null; return !p || p.getMonth() !== d.getMonth() ? d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '') : '' })
  const find = (e: React.PointerEvent) => { const i = (e.target as HTMLElement).dataset.i; setAt(i ? +i : null) }, x = at === null ? null : all[at]
  return <section className="cal"><div className="sec"><h2>Trainingskalender</h2><small>{plural(on, 'Trainingstag', 'Trainingstage')} in 26 Wochen</small></div><div className="cal-m" aria-hidden="true">{months.map((m, i) => <span key={i}>{i === 0 && months[1] ? '' : m}</span>)}</div>
    <div className="cal-g" role="img" aria-label={`An ${plural(on, 'Tag', 'Tagen')} der letzten ${weeks} Wochen trainiert`} onPointerOver={find} onPointerDown={find} onPointerLeave={() => setAt(null)}>{all.map((x, i) => <i key={i} data-i={i} className={'l' + x.l + (at === i ? ' on' : '')} />)}</div>
    <p className="muted small"><span>{x ? <><b>{x.v >= 60 ? fmtDuration(x.v) : 'Kein Training'}</b> {x.d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</> : 'Jedes Feld ist ein Tag. Zeige darauf, um die Zeit zu sehen.'}</span><span className="cal-l">wenig{[0, 1, 2, 3, 4].map((l) => <i key={l} className={'l' + l} />)}viel</span></p></section>
}
