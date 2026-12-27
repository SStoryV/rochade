import { useMemo } from 'react'
import { VERDICT, VERDICTS } from '../chess/classify.ts'
import { Portrait } from '../components/Art.tsx'
import { Columns, Line } from '../components/Charts.tsx'
import { San } from '../components/common.tsx'
import { REASON } from '../components/GameList.tsx'
import { Empty, Rank, Section, Stat } from '../components/ui.tsx'
import { VIcon } from '../components/VerdictIcon.tsx'
import { BOTS, botOf, levelOf } from '../content/bots.ts'
import { useData, type Eco } from '../data.ts'
import { ownPhases, ownTally } from '../state/analysis.ts'
import { ownGames, scoreOf } from '../state/insights.ts'
import { accuracyOf } from '../state/overview.ts'
import { byFoe, errorsByMove, lossesBy } from '../state/stats.ts'
import { useStore } from '../state/store.ts'
import { plural } from '../ui.ts'
import { openingName } from './Games.tsx'

const PHASES = { eroeffnung: ['Eröffnung', 'eroeffnungen'], mittelspiel: ['Mittelspiel', 'taktik'], endspiel: ['Endspiel', 'endspiele'] } as const
const pct = (x: number) => Math.round(x * 100) + ' %', dec = (x: number) => x.toFixed(1).replace('.', ',')

export default function ProgressGames() {
  const s = useStore(), eco = useData<Eco>('eco'), games = ownGames(s), n = s.games.length, wins = games.filter((g) => scoreOf(g) === 1).length, draws = games.filter((g) => scoreOf(g) === 0.5).length, lost = games.length - wins - draws, acc = accuracyOf(s), rated = games.filter((g) => g.accuracy?.[g.color] != null)
  const phases = useMemo(() => ownPhases(s.games), [s.games, n]), wrong = useMemo(() => errorsByMove(s.games), [s.games, n]), own = ownTally(s.games), foes = byFoe(s).sort((a, b) => levelOf(a.level).elo - levelOf(b.level).elo), why = lossesBy(s)
  const line = [...rated].slice(0, 30).reverse().map((g) => ({ y: g.accuracy![g.color]!, label: new Date(g.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) }))
  const openings = useMemo(() => { const m = new Map<string, { n: number; p: number }>(); for (const g of games) { const o = openingName(eco, g); if (!o) continue; const x = m.get(o) ?? { n: 0, p: 0 }; x.n++; x.p += scoreOf(g); m.set(o, x) } return [...m].filter(([, x]) => x.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 7) }, [eco, s.games, n])
  const side = (c: 'w' | 'b') => { const l = games.filter((g) => g.color === c); return { n: l.length, p: l.reduce((a, g) => a + scoreOf(g), 0) } }, w = side('w'), b = side('b'), mis = Object.values(s.mistakes).sort((x, y) => y.count - x.count || y.last - x.last).slice(0, 6)
  const worst = wrong.bins.filter((x) => x.moves >= 20).sort((x, y) => y.errors / y.moves - x.errors / x.moves)[0]
  if (!games.length) return <Empty art="partie" title="Noch keine Partien" text="Spiele eine Partie oder importiere deine bisherigen, dann entstehen hier Auswertungen."><a className="btn main" href="#/spielen">Partie spielen</a><a className="btn" href="#/partien">Partien importieren</a></Empty>
  return <>
    <div className="statgrid"><Stat label="Partien" value={games.length} note={`${wins} Siege, ${draws} Remis, ${lost} Niederlagen`} href="partien" /><Stat label="Geholte Punkte" value={pct((wins + draws / 2) / games.length)} note="Sieg 1, Remis ½" /><Stat label="Genauigkeit" value={acc.value === null ? '–' : `${Math.round(acc.value)} %`} change={acc.change} since="zu den Partien davor" note={`aus ${plural(rated.length, 'Partie', 'Partien')}`} spark={acc.list} /><Stat label="Patzer je 100 Züge" value={own.total ? dec((own.n.patzer / own.total) * 100) : '–'} note={own.total ? `aus ${plural(own.total, 'Zug', 'Zügen')}` : 'noch keine Auswertung'} /></div>
    <section className="panel balance" aria-label="Bilanz"><div className="split-bar">{([['good', wins], ['even', draws], ['bad', lost]] as const).filter(([, k]) => k).map(([c, k]) => <i key={c} className={c} style={{ flexGrow: k }} />)}</div><p><span className="good"><b>{wins}</b> {wins === 1 ? 'Sieg' : 'Siege'}</span><span className="even"><b>{draws}</b> Remis</span><span className="bad"><b>{lost}</b> {lost === 1 ? 'Niederlage' : 'Niederlagen'}</span></p>{why.length > 0 && <small className="muted">Verloren {why.slice(0, 3).map(([r, k]) => `${k}-mal ${REASON[r] ?? r}`).join(', ')}.</small>}</section>
    <div className="dash">
      <section><div className="sec"><h2>Genauigkeit je Partie</h2><small>{line.length > 1 ? `letzte ${line.length} Partien` : ''}</small></div>{line.length > 1 ? <Line points={line} unit=" %" label="Genauigkeit" /> : <p className="muted hollow">Ab zwei ausgewerteten Partien siehst du hier den Verlauf.</p>}</section>
      <section><div className="sec"><h2>Wann deine Fehler passieren</h2><small>{wrong.games ? `aus ${plural(wrong.games, 'Partie', 'Partien')}` : ''}</small></div>{wrong.games ? <><Columns label="Anteil fehlerhafter Züge" unit=" %" low={10} head="Zugnummer" cols={wrong.bins.map((x) => { const name = x.to === Infinity ? 'Ab Zug 41' : `Zug ${x.from} bis ${x.to}`; return { x: x.to === Infinity ? 'ab 41' : `${x.from}–${x.to}`, y: x.moves ? (x.errors / x.moves) * 100 : 0, name, text: x.moves ? `${x.errors} von ${plural(x.moves, 'Zug', 'Zügen')}` : 'keine Züge', faint: x.moves > 0 && x.moves < 20 } })} />{worst && worst.errors > 0 && <p className="muted small">Am häufigsten {worst.to === Infinity ? 'ab Zug 41' : `zwischen Zug ${worst.from} und ${worst.to}`}: {pct(worst.errors / worst.moves)} deiner Züge dort waren Fehler.</p>}</> : <p className="muted hollow">Werte eine Partie aus, dann siehst du, in welchem Abschnitt deine Konzentration nachlässt.</p>}</section>
      <section><h2>Genauigkeit nach Phase</h2>{phases.games ? <><Rank of={100} hue="auswerten" items={phases.phases.map((x) => ({ name: PHASES[x.id][0], n: x.acc ?? 0, text: x.acc === null ? 'noch keine' : `${Math.round(x.acc)} %`, href: PHASES[x.id][1] }))} /><p className="muted small">Aus deinen letzten {plural(phases.games, 'ausgewerteten Partie', 'ausgewerteten Partien')}. Eine Phase zählt ab drei eigenen Zügen.</p></> : <p className="muted">Werte eine Partie aus, dann siehst du hier, in welcher Phase du am sichersten spielst.</p>}</section>
      <section><h2>Punkte nach Farbe</h2><Rank of={1} hue="auswerten" items={[['Mit Weiß', w], ['Mit Schwarz', b]].map(([name, x]) => { const v = x as typeof w; return { name: name as string, n: v.n ? v.p / v.n : 0, text: v.n ? `${pct(v.p / v.n)} aus ${v.n}` : 'keine Partie' } })} /></section>
      <section><h2>Bilanz gegen Bots</h2>{foes.length ? <ul className="foes-l">{foes.map((f) => { const bot = botOf(f.level); return <li key={f.level}><Portrait look={bot.look} size={38} /><span><b>{bot.name} <em>{levelOf(f.level).elo}</em></b><i><u style={{ width: `${(f.points / f.n) * 100}%` }} /></i></span><small>{f.points.toLocaleString('de-DE')} aus {f.n}</small></li> })}</ul> : <p className="muted">Hier steht, gegen wen du gerne spielst und gegen wen es noch schwer ist.</p>}{foes.length > 0 && foes.length < BOTS.length && <p className="muted small">Noch nicht gespielt: {BOTS.filter((x) => !foes.some((f) => botOf(f.level) === x)).slice(0, 4).map((x) => x.name).join(', ')}.</p>}</section>
      <section><h2>Punkte nach Eröffnung</h2>{openings.length ? <Rank of={1} hue="eroeffnungen" items={openings.map(([name, x]) => ({ name, n: x.p / x.n, text: `${pct(x.p / x.n)} aus ${x.n}` }))} /> : <p className="muted">Ab zwei Partien mit derselben Eröffnung erscheint sie hier.</p>}</section>
    </div>
    <Section title="Deine Züge nach Bewertung" text={own.total ? `${plural(own.total, 'eigener Zug', 'eigene Züge')} aus ${plural(own.games, 'bewerteten Partie', 'bewerteten Partien')}` : undefined}>{own.total ? <div className="panel"><ol className="tally">{VERDICTS.map((v) => <li key={v}><VIcon v={v} size={26} quiet /><b>{VERDICT[v].plural}</b><span><i style={{ width: `${(own.n[v] / Math.max(...VERDICTS.map((x) => own.n[x]))) * 100}%` }} /></span><small>{own.n[v]}</small><em>{dec((own.n[v] / own.total) * 100)} %</em></li>)}</ol></div> : <p className="muted">Nach deiner nächsten Auswertung zählt diese Übersicht jeden deiner Züge.</p>}</Section>
    {mis.length > 0 && <Section title="Häufige Fehler" more={<a href="#/fehler">Alle üben</a>}><div className="rows-card grid">{mis.map((m) => <a key={m.fen + m.played} className="rowx" href={'#/analyse/fen/' + encodeURIComponent(m.fen)}>{m.task ? <VIcon v={m.task.verdict} size={34} /> : null}<span className="row-t"><b><San san={m.played} /> statt <San san={m.expected} /></b><small>{m.source}</small></span>{m.count > 1 && <span className="tag">{m.count}-mal</span>}</a>)}</div></Section>}
  </>
}
