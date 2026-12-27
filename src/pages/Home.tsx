import { titleOf } from '../chess/course.ts'
import { useEffect, useMemo } from 'react'
import { ArrowRight, BookOpen, Check, Flag, Flame, GraduationCap, Layers, Microscope, Puzzle, RotateCcw, Search, Swords, Trophy, TrendingUp, TriangleAlert, ShieldCheck, type Icon } from '../components/icons.tsx'
import { Head } from '../components/common.tsx'
import { Portrait, Scene, type SceneName } from '../components/Art.tsx'
import { GameList } from '../components/GameList.tsx'
import { Mini } from '../components/Mini.tsx'
import { Ring, Row, Section, Shelf, Stat } from '../components/ui.tsx'
import { CAT, CATS } from '../components/Tiles.tsx'
import { foeOf, levelOf, recommend } from '../content/bots.ts'
import { courses, useData, type PuzzleSet } from '../data.ts'
import { Chess } from 'chess.js'
import { dailyIndex, itemAt } from '../chess/puzzle.ts'
import { insights } from '../state/insights.ts'
import { accuracyOf, changeOf, greeting, seriesOf, weekOf } from '../state/overview.ts'
import { backupDue, doneOf, GOALS, makePlan, nextLine, stale } from '../state/plan.ts'
import { categoryOf, streakOf } from '../state/rank.ts'
import { dueKeys } from '../state/srs.ts'
import { standOf, stepOf } from '../state/stand.ts'
import { StandBar } from '../components/Stand.tsx'
import { today, update, useStore, type Kind, type RatingKey, running } from '../state/store.ts'
import { lineKey } from '../components/Trainer.tsx'
import type { Hue } from '../nav.ts'
import { fmtDuration, go, plural } from '../ui.ts'
import { startGame, TimeButton, timeOf } from './Play.tsx'

/** Symbol, Farbton und Bild je Art von Übung. */
const KIND: Record<Kind, [Icon, Hue, SceneName]> = {
  wiederholt: [RotateCcw, 'fehler', 'karten'], karten: [Layers, 'eroeffnungen', 'karten'], aufgaben: [Puzzle, 'taktik', 'taktik'], sprint: [Puzzle, 'taktik', 'taktik'], felder: [Puzzle, 'lernen', 'taktik'], varianten: [BookOpen, 'eroeffnungen', 'eroeffnung'],
  partien: [Swords, 'spielen', 'partie'], lektionen: [GraduationCap, 'lernen', 'lernen'], endspiele: [Flag, 'endspiele', 'endspiel'], meister: [Trophy, 'meister', 'meister'],
}

/** Der nächste Schritt groß, der Rest des Tages darunter. */
function Plan() {
  const s = useStore(), items = s.plan?.items ?? [], state = items.map((x) => ({ x, n: doneOf(s, x) })), open = state.find(({ x, n }) => n < x.need)?.x, done = state.filter(({ x, n }) => n >= x.need).length, begun = open && doneOf(s, open)
  useEffect(() => { if (stale(s)) update((x) => { x.plan = { day: today(), goal: x.settings.goal, items: makePlan(x) } }) }, [s.settings.goal, s.plan?.day])
  return <section className="hero" aria-label="Trainingsplan">
    <div className="hero-top"><div><small>{open && done ? `Dein Plan, ${done} von ${items.length} erledigt` : 'Dein Plan für heute'}</small><h2>{open ? open.title : items.length ? 'Für heute geschafft' : 'Einen Moment'}</h2>
      <p>{open ? open.why : `${plural(done, 'Aufgabe', 'Aufgaben')} erledigt. Morgen steht hier ein neuer Plan, frei trainieren kannst du jederzeit.`}</p>
      {open ? <button className="btn main" onClick={() => go(open.href)}>{done || begun ? 'Weitermachen' : 'Loslegen'}<ArrowRight size={19} /></button> : <a className="btn main" href="#/training">Frei trainieren<ArrowRight size={19} /></a>}</div><Scene name={open ? KIND[open.kind][2] : 'sieg'} /></div>
    <ol className="plan-list">{state.map(({ x, n }) => { const [I, hue] = KIND[x.kind], ok = n >= x.need; return <li key={x.kind + x.href} className={ok ? 'ok' : x === open ? 'now' : ''}><a href={'#/' + x.href} className={'hue-' + hue} aria-current={x === open ? 'step' : undefined}><span className="glyph">{ok ? <Check size={20} /> : <I size={20} />}</span><b>{x.title}</b><span className="amount">{ok ? 'Erledigt' : x.need > 1 && n ? `${n} von ${x.need}` : `${x.min} Min.`}</span></a></li> })}</ol>
  </section>
}

/** Heute und die laufende Woche. */
function Week() {
  const s = useStore(), days = weekOf(s), goal = s.settings.goal, min = days.find((d) => d.now)!.min, streak = streakOf(s.time), sum = days.reduce((a, d) => a + d.min, 0)
  return <section className="panel week" aria-label="Diese Woche"><div className="week-h"><Ring value={min / goal} size={68}>{min >= goal ? <Check size={26} /> : min}</Ring><div><h2>{min >= goal ? 'Tagesziel erreicht' : `${min} von ${goal} Minuten`}</h2><p>{streak > 1 ? <><Flame size={16} solid /> {streak} Tage in Folge</> : streak ? 'Der erste Tag deiner Serie' : 'Trainiere heute für eine neue Serie'}</p></div>
    <label><span className="sr">Tagesziel</span><select value={goal} onChange={(e) => update((x) => { x.settings.goal = +e.target.value })}>{[...new Set([...GOALS, goal])].sort((a, b) => a - b).map((g) => <option key={g} value={g}>{g} Min.</option>)}</select></label></div>
    <ol className="week-d">{days.map((d) => { const v = Math.min(1, d.min / goal), t = d.date.toLocaleDateString('de-DE', { weekday: 'long' }); return <li key={d.key} className={(d.now ? 'now ' : '') + (d.ahead ? 'ahead' : v >= 1 ? 'full' : '')} title={d.ahead ? undefined : `${t}: ${d.min ? plural(d.min, 'Minute', 'Minuten') : 'kein Training'}`}><i style={{ ['--v' as string]: v }}>{v >= 1 && <Check size={16} />}</i><span aria-hidden="true">{t.slice(0, 2)}</span><span className="sr">{t}: {d.ahead ? 'kommt noch' : plural(d.min, 'Minute', 'Minuten')}</span></li> })}</ol>
    {sum > 0 && <p className="muted small">{fmtDuration(sum * 60)} diese Woche</p>}</section>
}

function QuickPlay() {
  const s = useStore(), t = timeOf(s.time_control), bot = recommend(s.ratings[categoryOf(t.base, t.inc)].value), live = running(s)
  if (live) { const foe = foeOf(live); return <section className="panel quick"><h2>Laufende Partie</h2><div className="foe"><Portrait look={recommend(foe.elo ?? 800).look} size={56} /><div><b>{live.mode === 'zwei' ? 'Zu zweit' : foe.name}</b><small>Zug {Math.floor(live.moves.length / 2) + 1}</small></div></div><button className="btn main" onClick={() => go('spielen')}>Weiterspielen</button></section> }
  return <section className="panel quick"><h2>Schnelle Partie</h2><a className="foe" href="#/spielen" aria-label={`Gegen ${bot.name}, anderen Gegner wählen`}><Portrait look={bot.look} size={56} /><div><b>{bot.name}<em>{levelOf(bot.level).elo}</em></b><small>{bot.text}</small></div></a>
    <div className="quick-b"><TimeButton /><button className="btn main" onClick={() => startGame({ level: bot.level, color: 'r', time: s.time_control })}>Spielen</button></div></section>
}

/** Das Tagesrätsel als Stellung. Der Platz bleibt gleich groß, solange die Aufgaben laden. */
function DailyCard({ done }: { done?: boolean }) {
  const d = useData<PuzzleSet>('puzzles'), fen = useMemo(() => { if (!d) return ''; const x = itemAt(d, dailyIndex(d, today())), c = new Chess(x.fen); c.move({ from: x.setup.slice(0, 2), to: x.setup.slice(2, 4), promotion: x.setup[4] }); return c.fen() }, [d]), white = fen.split(' ')[1] !== 'b'
  return <a className="panel daily" href="#/taktik/tag"><Mini fen={fen || '8/8/8/8/8/8/8/8 w - - 0 1'} flip={!white} /><div><h2>Tagesrätsel</h2><p>{done === undefined ? (fen ? `${white ? 'Weiß' : 'Schwarz'} zieht und gewinnt.` : 'Für heute noch offen') : done ? 'Heute auf Anhieb gelöst' : 'Heute mit Umweg gelöst'}</p><span className="link">{done === undefined ? 'Lösen' : 'Noch einmal ansehen'}</span></div></a>
}

/** Vier Zahlen, die sich wirklich bewegen. Ohne Daten erscheint die Reihe nicht. */
function Numbers() {
  const s = useStore(), cat = [...CATS].sort((a, b) => s.ratings[b].games - s.ratings[a].games)[0], acc = accuracyOf(s), tact = seriesOf(s, 'taktik'), game = seriesOf(s, cat as RatingKey), begun = courses().filter((c) => standOf(s, c).tone !== 'neu'), solid = courses().flatMap((c) => c.lines).filter((l) => stepOf(s, l) === 3).length
  if (!s.puzzles.solved && !s.games.length && !begun.length) return null
  const list = (x: { y: number }[]) => x.slice(-12).map((v) => v.y)
  return <Section title="Dein Stand" more={<a href="#/fortschritt">Alle Auswertungen</a>}><div className="statgrid"><Stat label="Taktik" value={s.puzzles.rating} change={changeOf(tact)} since="in 7 Tagen" note={plural(s.puzzles.done.length, 'Aufgabe gelöst', 'Aufgaben gelöst')} spark={list(tact)} href="taktik" />
    <Stat label={CAT[cat]} value={s.ratings[cat].value} change={changeOf(game)} since="in 7 Tagen" note={s.ratings[cat].games ? plural(s.ratings[cat].games, 'gewertete Partie', 'gewertete Partien') : 'noch keine gewertete Partie'} spark={list(game)} href="partien" />
    <Stat label="Genauigkeit" value={acc.value === null ? '–' : `${Math.round(acc.value)} %`} change={acc.change} since="zu den Partien davor" note={acc.value === null ? 'noch keine Auswertung' : 'letzte 10 Partien'} spark={acc.list} href="fortschritt" />
    <Stat label="Varianten geschafft" value={solid} note={begun.length ? `aus ${plural(begun.length, 'Eröffnung', 'Eröffnungen')}` : 'noch keine Eröffnung begonnen'} href="eroeffnungen" /></div></Section>
}

export default function Home() {
  const s = useStore(), tips = insights(s).slice(0, 3), n = nextLine(s), streak = streakOf(s.time), due = dueKeys(s.srs).length, planned = s.plan?.items.some((x) => x.kind === 'wiederholt' && doneOf(s, x) < x.need)
  const list = courses().map((c) => ({ c, last: Math.max(0, ...c.lines.map((l) => s.srs[lineKey(l)]?.last ?? 0)), mine: s.repertoire.includes(c.id) })).sort((a, b) => +b.mine - +a.mine || b.last - a.last).slice(0, 12)
  const late = due > 0 && !planned, unsaved = backupDue(s), T = { good: TrendingUp, warn: TriangleAlert, info: Microscope }
  return <div className="home">
    <Head title={greeting()} text={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}><a className="chip only-n" href="#/fortschritt" aria-label={`${streak} Tage in Folge`}><Flame size={17} solid={streak > 0} className={streak ? 'lit' : ''} />{streak}</a><button className="icon only-n" aria-label="Suche" onClick={() => dispatchEvent(new Event('suche'))}><Search size={23} /></button></Head>
    <div className="split"><div className="stack"><Plan />
      {n && <a className="panel onward" href={`#/eroeffnungen/kurs/${n.course.id}/${n.line.id}`}><Mini fen={n.line.fens[Math.min(n.line.fens.length - 1, 10)]} flip={n.course.side === 'b'} /><div><small>Deine nächste Variante</small><h2>{n.line.name}</h2><p>{titleOf(n.course)}{n.line.summary && `. ${n.line.summary}`}</p></div><ArrowRight size={20} /></a>}</div>
      <div className="stack"><Week /><div className="duo"><QuickPlay /><DailyCard done={s.daily[today()]} /></div>
        {(late || unsaved) && <div className="rows-card">{late && <Row icon={RotateCcw} title={`${due} fällig zur Wiederholung`} text="Seit deinem Plan dazugekommen" href="wiederholen" />}{unsaved && <Row icon={ShieldCheck} title="Sicherung speichern" text={s.backup ? 'Die letzte ist über einen Monat alt' : 'Du hast noch keine Sicherungsdatei'} href="einstellungen" />}</div>}</div></div>
    <Numbers />
    {tips.length > 0 && <Section title="Das fällt auf"><div className="tips">{tips.map((x) => { const I = T[x.tone]; return <a key={x.id} className={'tip ' + x.tone} href={'#/' + x.href}><I size={22} /><b>{x.title}</b><p>{x.text}</p><span>{x.cta}<ArrowRight size={15} /></span></a> })}</div></Section>}
    <Section title="Eröffnungen" more={<a href="#/eroeffnungen">Alle Kurse</a>}><Shelf label="Eröffnungen">{list.map(({ c }) => <a className={'tile op ' + standOf(s, c).tone} key={c.id} href={`#/eroeffnungen/kurs/${c.id}`}><Mini fen={c.lines[0].fens[Math.min(c.lines[0].fens.length - 1, 8)]} flip={c.side === 'b'} /><b>{titleOf(c)}</b><StandBar x={standOf(s, c)} /></a>)}</Shelf></Section>
    <GameList games={s.games.slice(0, 4)} />
  </div>
}
