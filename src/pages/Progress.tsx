import { VERDICT, VERDICTS } from '../chess/classify.ts'
import { VIcon } from '../components/VerdictIcon.tsx'
import { ownPhases, ownTally } from '../state/analysis.ts'
import { useMemo, useState } from 'react'
import { ArrowRight, Swords } from 'lucide-react'
import { Empty, Section, Shelf, Stat, Trend } from '../components/ui.tsx'
import { MASTERS } from '../content/masters.ts'
import { ENDGAMES } from '../content/endgames.ts'
import { insights, ownGames, scoreOf } from '../state/insights.ts'
import { openingName } from './Games.tsx'
import { Bar, Head, San, Seg } from '../components/common.tsx'
import { courses, THEMES, useData, type Eco } from '../data.ts'
import { LESSONS } from '../content/lessons.ts'
import { lineKey } from '../components/Trainer.tsx'
import { CAT, CATS, Ic } from '../components/Tiles.tsx'
import { awards, leagueOf, streakOf } from '../state/rank.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { today, useStore, type Area, type RatingKey } from '../state/store.ts'
import { fmtDuration, plural } from '../ui.ts'

const AREAS: Record<Area, string> = { eroeffnungen: 'Eröffnungen', taktik: 'Taktik', spielen: 'Spielen', lernen: 'Lernen', analyse: 'Analyse' }

const RECORDS = [['sprint-3', 'Sprint, 3 Minuten', 'taktik/sprint/3'], ['sprint-5', 'Sprint, 5 Minuten', 'taktik/sprint/5'], ['sprint-x', 'Überleben', 'taktik/sprint/x'], ['karten', 'Eröffnungskarten', 'eroeffnungen/karten'], ['karten-zeit', 'Eröffnungskarten auf Zeit', 'eroeffnungen/karten'], ['springer-leicht', 'Springerlauf, leicht', 'springer/zeit/leicht'], ['springer', 'Springerlauf, mittel', 'springer/zeit/mittel'], ['springer-schwer', 'Springerlauf, schwer', 'springer/zeit/schwer'], ['merken', 'Stellung merken', 'blind/merken'], ['felder-w', 'Koordinaten, Weiß', 'koordinaten'], ['felder-b', 'Koordinaten, Schwarz', 'koordinaten'], ['voraus', 'Vorausdenken', 'taktik/voraus']]
const PHASES = { eroeffnung: ['Eröffnung', 'eroeffnungen'], mittelspiel: ['Mittelspiel', 'taktik'], endspiel: ['Endspiel', 'endspiele'] } as const

/** Halbes Jahr auf einen Blick. Die Stufen stehen für 1, 10, 20 und 40 Minuten. */
function Calendar({ time }: { time: Record<string, Partial<Record<Area, number>>> }) {
  const weeks = 26, end = new Date(); end.setHours(12, 0, 0, 0); const back = (weeks - 1) * 7 + ((end.getDay() + 6) % 7)
  const all = [...Array(back + 1)].map((_, i) => { const d = new Date(end); d.setDate(d.getDate() - back + i); const v = Object.values(time[today(d)] ?? {}).reduce((a, b) => a + (b ?? 0), 0); return { d, v, l: v >= 2400 ? 4 : v >= 1200 ? 3 : v >= 600 ? 2 : v >= 60 ? 1 : 0 } })
  const on = all.filter((x) => x.l).length, months = [...Array(weeks)].map((_, w) => { const d = all[w * 7].d, p = w ? all[w * 7 - 7].d : null; return !p || p.getMonth() !== d.getMonth() ? d.toLocaleDateString('de-DE', { month: 'short' }) : '' })
  return <div className="panel cal"><div className="cal-m" aria-hidden="true">{months.map((m, i) => <span key={i}>{m}</span>)}</div>
    <div className="cal-g" role="img" aria-label={`An ${plural(on, 'Tag', 'Tagen')} der letzten ${weeks} Wochen trainiert`}>{all.map((x, i) => <i key={i} className={'l' + x.l} title={`${x.d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })}: ${x.v >= 60 ? fmtDuration(x.v) : 'kein Training'}`} />)}</div>
    <p className="muted small"><span>{plural(on, 'Trainingstag', 'Trainingstage')}</span><span className="cal-l">wenig{[0, 1, 2, 3, 4].map((l) => <i key={l} className={'l' + l} />)}viel</span></p></div>
}

export default function Progress() {
  const [view, setView] = useState<'blick' | 'partien' | 'training'>('blick'), s = useStore(), p = s.puzzles, tried = p.solved + p.failed, all = courses()
  const cs = all.map((c) => ({ c, tested: c.lines.filter((l) => s.lines[lineKey(l)]).length, m: c.lines.filter((l) => (s.srs[lineKey(l)]?.box ?? 0) >= MASTERED_BOX).length })), begun = cs.filter((x) => x.tested)
  const mastered = Object.entries(s.srs).filter(([k, v]) => k.startsWith('line:') && v.box >= MASTERED_BOX).length, tests = Object.values(s.lines).reduce((a, x) => [a[0] + x.tests, a[1] + x.perfect], [0, 0])
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = today(d); return { k, d, v: Object.values(s.time[k] ?? {}).reduce((a, b) => a + (b ?? 0), 0) } }), max = Math.max(600, ...days.map((d) => d.v))
  const area = (Object.keys(AREAS) as Area[]).map((a) => ({ a, v: Object.values(s.time).reduce((x, d) => x + (d[a] ?? 0), 0) })), total = area.reduce((x, y) => x + y.v, 0)
  const weak = THEMES.map((t) => ({ t, x: p.themes[t.id] })).filter((x) => x.x && x.x[0] + x.x[1] >= 3).map(({ t, x }) => ({ t, n: x[0] + x[1], r: x[0] / (x[0] + x[1]) })).sort((a, b) => a.r - b.r)
  const hard = Object.entries(s.srs).filter(([k, v]) => k.startsWith('line:') && v.lapses > 0).sort((a, b) => b[1].lapses - a[1].lapses).slice(0, 5).flatMap(([k, v]) => { for (const c of all) { const l = c.lines.find((x) => lineKey(x) === k); if (l) return [{ c, l, v }] } return [] })
  const mis = Object.values(s.mistakes).sort((a, b) => b.count - a.count || b.last - a.last).slice(0, 12), rated = s.games.filter((g) => g.accuracy?.[g.color] != null), fin = LESSONS.filter((l) => s.lessons[l.id]?.finished).length
  const wins = s.games.filter((g) => g.mode !== 'zwei' && g.result === (g.color === 'w' ? '1-0' : '0-1')).length, draws = s.games.filter((g) => g.mode !== 'zwei' && g.result === '1/2-1/2').length
  const played = s.games.filter((g) => g.mode !== 'zwei').length, lg = leagueOf(p.solved), aw = awards(s)
  const phases = useMemo(() => ownPhases(s.games), [s.games, s.games.length, view]), own = ownTally(s.games), tips = insights(s), games = ownGames(s), [key, setKey] = useState<RatingKey>('taktik'), eco = useData<Eco>('eco')
  const date = (d: string) => new Date(d + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), line = Object.entries(s.trend).sort(([a], [b]) => a.localeCompare(b)).flatMap(([d, v]) => (v[key] !== undefined ? [{ x: date(d), y: v[key]! }] : [])).slice(-60), acc = [...rated].reverse().slice(-30).map((g) => ({ x: new Date(g.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), y: g.accuracy![g.color]! }))
  const byOpening = useMemo(() => { const m = new Map<string, { n: number; p: number }>(); for (const g of games) { const n = openingName(eco, g); if (!n) continue; const x = m.get(n) ?? { n: 0, p: 0 }; x.n++; x.p += scoreOf(g); m.set(n, x) } return [...m].filter(([, x]) => x.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 8) }, [eco, s.games, s.games.length])
  const side = (c: 'w' | 'b') => { const l = games.filter((g) => g.color === c); return { n: l.length, p: l.length ? l.reduce((a, g) => a + scoreOf(g), 0) / l.length : 0 } }, w = side('w'), b = side('b'), pct = (x: number) => Math.round(x * 100) + ' %'
  return <>
    <Head title="Fortschritt" text={`${plural(streakOf(s.time), 'Tag', 'Tage')} in Folge, ${fmtDuration(total)} trainiert`}><Seg label="Ansicht" value={view} onChange={setView} items={[{ id: 'blick', title: 'Überblick' }, { id: 'partien', title: 'Partien' }, { id: 'training', title: 'Training' }]} /></Head>
    {view === 'blick' && <>
      {tips.length > 0 && <Section title="Was deine Daten zeigen"><div className="tips">{tips.map((x) => <a key={x.id} className={'tip ' + x.tone} href={'#/' + x.href}><b>{x.title}</b><p>{x.text}</p><span>{x.cta}<ArrowRight size={15} /></span></a>)}</div></Section>}
      <div className="dash"><section className="wide2"><div className="sec"><h2>Wertungsverlauf</h2></div><div className="filters">{(['taktik', ...CATS] as RatingKey[]).map((k) => <button key={k} className={'chip' + (key === k ? ' on' : '')} aria-pressed={key === k} onClick={() => setKey(k)}>{k === 'taktik' ? 'Taktik' : CAT[k]} <em>{k === 'taktik' ? p.rating : s.ratings[k].value}</em></button>)}</div>
        {line.length > 1 ? <Trend points={line} label="Wertung" /> : <p className="muted">Sobald du an zwei Tagen {key === 'taktik' ? 'Aufgaben gelöst' : 'gewertete Partien gespielt'} hast, erscheint hier der Verlauf.</p>}<p className="muted small">Partien starten bei 800, Taktik bei 1000. Gewertet werden Partien gegen Bots ohne Hinweise.</p></section>
        <section><h2>Letzte 14 Tage</h2><div className="days" role="img" aria-label={days.map((d) => `${d.d.toLocaleDateString('de-DE')}: ${fmtDuration(d.v)}`).join(', ')}>{days.map((d, i) => <div key={d.k} title={`${d.d.toLocaleDateString('de-DE')}: ${fmtDuration(d.v)}`}><i className={d.v >= s.settings.goal * 60 ? 'full' : ''} style={{ height: `${(d.v / max) * 100}%`, opacity: d.v ? 1 : 0.25 }} /><span>{i === 13 ? 'Heute' : i % 2 ? d.d.getDate() + '.' : ''}</span></div>)}</div>
          <dl className="areas">{area.map(({ a, v }) => <div key={a}><dt>{AREAS[a]}</dt><dd><Bar value={total ? v / total : 0} /></dd><dd>{fmtDuration(v)}</dd></div>)}</dl></section></div>
      <Section title="Trainingskalender" text="Jedes Feld ist ein Tag der letzten 26 Wochen"><Calendar time={s.time} /></Section>
      <Section title="Auszeichnungen" text={`${aw.filter((a) => a.done).length} von ${aw.length} erreicht, Taktikstufe ${lg.name} ${lg.level}`}><Shelf label="Auszeichnungen">{aw.map((a) => <div key={a.title} className={'tile aw' + (a.done ? ' done' : '')}><span className="glyph big"><Ic id={a.icon} size={26} /></span><b>{a.title}</b><small>{a.text}</small>{!a.done && <Bar value={a.value} />}</div>)}</Shelf></Section></>}
    {view === 'partien' && (games.length ? <>
      <div className="statgrid"><Stat label="Partien" value={played} href="partien" /><Stat label="Siege" value={wins} /><Stat label="Remis" value={draws} /><Stat label="Niederlagen" value={played - wins - draws} /><Stat label="Genauigkeit" value={rated.length ? pct(rated.reduce((a, g) => a + g.accuracy![g.color]!, 0) / rated.length / 100) : '–'} note={`aus ${plural(rated.length, 'Partie', 'Partien')}`} /></div>
      <div className="dash"><section className="wide2"><h2>Genauigkeit je Partie</h2>{acc.length > 1 ? <Trend points={acc} unit=" %" label="Genauigkeit" /> : <p className="muted">Ab zwei ausgewerteten Partien siehst du hier den Verlauf.</p>}</section>
        <section><h2>Genauigkeit nach Phase</h2>{phases.games ? <><div className="rows">{phases.phases.map((x) => <a key={x.id} href={'#/' + PHASES[x.id][1]}><span>{PHASES[x.id][0]}</span><Bar value={(x.acc ?? 0) / 100} tone={x.acc !== null && x.acc < 70 ? 'bad' : ''} /><small>{x.acc === null ? 'noch keine' : `${Math.round(x.acc)} %`}</small></a>)}</div><p className="muted small">Aus deinen letzten {plural(phases.games, 'ausgewerteten Partie', 'ausgewerteten Partien')}. Eine Phase zählt ab drei eigenen Zügen.</p></> : <p className="muted">Werte eine Partie aus, dann siehst du hier, in welcher Phase du am sichersten spielst.</p>}</section>
        <section><h2>Punkte nach Farbe</h2><div className="rows"><div><span>Mit Weiß</span><Bar value={w.p} /><small>{w.n ? `${pct(w.p)} von ${w.n}` : 'keine'}</small></div><div><span>Mit Schwarz</span><Bar value={b.p} /><small>{b.n ? `${pct(b.p)} von ${b.n}` : 'keine'}</small></div></div></section>
        <section><h2>Punkte nach Eröffnung</h2>{byOpening.length ? <div className="rows">{byOpening.map(([n, x]) => <div key={n}><span>{n}</span><Bar value={x.p / x.n} tone={x.n >= 3 && x.p / x.n < 0.35 ? 'bad' : ''} /><small>{pct(x.p / x.n)} von {x.n}</small></div>)}</div> : <p className="muted">Ab zwei Partien mit derselben Eröffnung erscheint sie hier.</p>}</section>
        <section><div className="sec"><h2>Häufige Fehler</h2><a href="#/fehler">Trainieren</a></div>{mis.length ? <div className="rows">{mis.map((m) => <a key={m.fen + m.played} href={'#/analyse/fen/' + encodeURIComponent(m.fen)}><span><b><San san={m.played} /></b> statt <b><San san={m.expected} /></b><small className="muted"> {m.source}</small></span><small className="wide">{m.count}×</small></a>)}</div> : <p className="muted">Noch keine Fehler aufgezeichnet.</p>}</section></div>
      <Section title="Zugbewertungen" className="vstats">{own.total ? <><div className="vgrid">{VERDICTS.map((v) => <div key={v}><VIcon v={v} size={30} quiet /><b>{own.n[v]}</b><span>{VERDICT[v].plural}</span></div>)}</div><p className="muted small">{plural(own.total, 'eigener Zug', 'eigene Züge')} aus {plural(own.games, 'bewerteten Partie', 'bewerteten Partien')}. Auf 100 Züge kommen {(own.n.patzer / own.total * 100).toFixed(1).replace('.', ',')} Patzer und {((own.n.brillant + own.n.grossartig) / own.total * 100).toFixed(1).replace('.', ',')} brillante oder großartige Züge.</p></> : <p className="muted">Nach deiner nächsten Auswertung zählt diese Übersicht jeden deiner Züge.</p>}</Section></>
      : <Empty icon={Swords} title="Noch keine Partien" text="Spiele eine Partie oder importiere deine bisherigen, dann entstehen hier Auswertungen."><a className="btn main" href="#/spielen">Partie spielen</a><a className="btn" href="#/partien">Partien importieren</a></Empty>)}
    {view === 'training' && <>
      <div className="statgrid"><Stat label="Gelöste Aufgaben" value={p.solved} note={tried ? pct(p.solved / tried) + ' richtig' : undefined} href="taktik" /><Stat label="Varianten beherrscht" value={mastered} href="eroeffnungen" /><Stat label="Lektionen" value={`${fin} / ${LESSONS.length}`} href="lernen" /><Stat label="Endspiele" value={`${ENDGAMES.filter((e) => s.endgames[e.id]?.wins).length} / ${ENDGAMES.length}`} href="endspiele" /><Stat label="Meisterpartien" value={`${MASTERS.filter((g) => s.masters[g.id]?.runs).length} / ${MASTERS.length}`} href="meister" /></div>
      <div className="dash"><section><h2>Schwächste Motive</h2>{weak.length ? <div className="rows">{weak.slice(0, 6).map(({ t, r, n }) => <a key={t.id} href={`#/taktik/${t.id}/auto`}><span>{t.title}</span><Bar value={r} tone={r < 0.5 ? 'bad' : r < 0.7 ? 'warn' : ''} /><small>{pct(r)} von {n}</small></a>)}</div> : <p className="muted">Ab drei Versuchen pro Motiv siehst du hier, was dir schwerfällt.</p>}</section>
        <section><h2>Schwierige Varianten</h2>{hard.length ? <div className="rows">{hard.map(({ c, l, v }) => <a key={c.id + l.id} href={`#/eroeffnungen/kurs/${c.id}/${l.id}`}><span>{c.title}: {l.name}</span><small className="wide">{v.lapses}× vergessen</small></a>)}</div> : <p className="muted">Hier stehen Varianten, die du beim Prüfen vergessen hast.</p>}</section>
        <section><h2>Eröffnungskurse</h2>{begun.length ? <div className="rows">{begun.sort((a, b) => b.m / b.c.lines.length - a.m / a.c.lines.length).map(({ c, m }) => <a key={c.id} href={`#/eroeffnungen/kurs/${c.id}`}><span>{c.title}</span><Bar value={m / c.lines.length} /><small>{m}/{c.lines.length}</small></a>)}</div> : <p className="muted">Übe oder prüfe eine Variante, dann erscheint sie hier.</p>}{tests[0] > 0 && <p className="muted small">{tests[1]} von {plural(tests[0], 'Prüfung', 'Prüfungen')} fehlerfrei.</p>}</section>
        <section><h2>Bestwerte auf Zeit</h2><div className="rows">{RECORDS.map(([k, t, h]) => <a key={k} href={'#/' + h}><span>{t}</span><small className="wide">{s.runs[k]?.best ?? 'noch kein Lauf'}</small></a>)}</div></section></div></>}
  </>
}
