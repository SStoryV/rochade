import { useEffect, useMemo } from 'react'
import { ArrowRight, BookOpen, Check, Flag, Flame, GraduationCap, Layers, Microscope, Puzzle, RotateCcw, Search, Swords, Trophy, TrendingUp, TriangleAlert, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Head } from '../components/common.tsx'
import { Portrait } from '../components/Art.tsx'
import { GameList } from '../components/GameList.tsx'
import { Mini } from '../components/Mini.tsx'
import { Ring, Row, Section, Shelf } from '../components/ui.tsx'
import { foeOf, levelOf, recommend } from '../content/bots.ts'
import { courses, useData, type PuzzleSet } from '../data.ts'
import { Chess } from 'chess.js'
import { dailyIndex, itemAt } from '../chess/puzzle.ts'
import { insights } from '../state/insights.ts'
import { backupDue, doneOf, GOALS, makePlan, nextLine, secondsToday, stale } from '../state/plan.ts'
import { categoryOf, streakOf } from '../state/rank.ts'
import { dueKeys } from '../state/srs.ts'
import { standOf } from '../state/stand.ts'
import { StandBar } from '../components/Stand.tsx'
import { today, update, useStore, type Kind, running } from '../state/store.ts'
import { lineKey } from '../components/Trainer.tsx'
import { go } from '../ui.ts'
import { startGame, TimeButton, timeOf } from './Play.tsx'

export const KIND_ICON: Record<Kind, LucideIcon> = { wiederholt: RotateCcw, aufgaben: Puzzle, varianten: BookOpen, partien: Swords, lektionen: GraduationCap, endspiele: Flag, sprint: Puzzle, felder: Puzzle, meister: Trophy, karten: Layers }

function Plan() {
  const s = useStore(), items = s.plan?.items ?? [], state = items.map((x) => ({ x, n: doneOf(s, x) })), open = state.find(({ x, n }) => n < x.need), done = state.filter(({ x, n }) => n >= x.need).length, min = Math.floor(secondsToday(s) / 60), goal = s.settings.goal
  useEffect(() => { if (stale(s)) update((x) => { x.plan = { day: today(), goal: x.settings.goal, items: makePlan(x) } }) }, [s.settings.goal, s.plan?.day])
  return <section className="panel plan" aria-label="Trainingsplan">
    <div className="plan-head"><Ring value={min / goal} size={72}>{min}</Ring><div><h2>{!open && items.length ? 'Plan für heute geschafft' : 'Dein Plan für heute'}</h2><p className="muted">{min} von {goal} Minuten, {done} von {items.length} Aufgaben erledigt</p></div>
      <label className="pick"><span className="sr">Tagesziel</span><select value={goal} onChange={(e) => update((x) => { x.settings.goal = +e.target.value })}>{[...new Set([...GOALS, goal])].sort((a, b) => a - b).map((g) => <option key={g} value={g}>{g} Min.</option>)}</select></label></div>
    <div className="plan-list">{state.map(({ x, n }) => { const I = KIND_ICON[x.kind], ok = n >= x.need; return <a key={x.kind + x.href} href={'#/' + x.href} className={ok ? 'ok' : x === open?.x ? 'now' : ''}><span className="glyph">{ok ? <Check size={20} /> : <I size={20} />}</span><span className="row-t"><b>{x.title}</b><small>{x.why}</small></span><span className="amount">{x.need > 1 ? `${n}/${x.need}` : `${x.min} Min.`}</span></a> })}</div>
    {open ? <button className="btn main cta" onClick={() => go(open.x.href)}>{done ? 'Weiter' : 'Loslegen'}: {open.x.title}<ArrowRight size={18} /></button> : items.length > 0 && <a className="btn cta" href="#/training">Freies Training wählen</a>}
  </section>
}

function QuickPlay() {
  const s = useStore(), t = timeOf(s.time_control), bot = recommend(s.ratings[categoryOf(t.base, t.inc)].value)
  const live = running(s); if (live) { const foe = foeOf(live); return <section className="panel quick"><h2>Laufende Partie</h2><div className="foe"><Portrait look={recommend(foe.elo ?? 800).look} size={56} /><div><b>{live.mode === 'zwei' ? 'Zu zweit' : foe.name}</b><small>Zug {Math.floor(live.moves.length / 2) + 1}</small></div></div><button className="btn main cta" onClick={() => go('spielen')}>Weiterspielen</button></section> }
  return <section className="panel quick"><div className="sec"><h2>Schnelle Partie</h2><a href="#/spielen">Anderer Gegner</a></div>
    <div className="foe"><Portrait look={bot.look} size={56} /><div><b>{bot.name}<em>{levelOf(bot.level).elo}</em></b><small>{bot.text}</small></div></div>
    <TimeButton /><button className="btn cta" onClick={() => startGame({ level: bot.level, color: 'r', time: s.time_control })}><Swords size={18} />Partie starten</button></section>
}

/** Das Tagesrätsel als Stellung. Der Platz bleibt gleich groß, solange die Aufgaben laden. */
function DailyCard({ done }: { done?: boolean }) {
  const d = useData<PuzzleSet>('puzzles'), fen = useMemo(() => { if (!d) return ''; const x = itemAt(d, dailyIndex(d, today())), c = new Chess(x.fen); c.move({ from: x.setup.slice(0, 2), to: x.setup.slice(2, 4), promotion: x.setup[4] }); return c.fen() }, [d]), white = fen.split(' ')[1] !== 'b'
  return <a className="panel daily" href="#/taktik/tag"><Mini fen={fen || '8/8/8/8/8/8/8/8 w - - 0 1'} flip={!white} /><div><h2>Tägliches Rätsel</h2><p>{done === undefined ? (fen ? `${white ? 'Weiß' : 'Schwarz'} zieht und gewinnt.` : 'Für heute noch offen') : done ? 'Heute auf Anhieb gelöst' : 'Heute mit Umweg gelöst'}</p><span className="link">{done === undefined ? 'Lösen' : 'Noch einmal ansehen'}</span></div></a>
}

export default function Home() {
  const s = useStore(), daily = s.daily[today()], tips = insights(s).slice(0, 3), n = nextLine(s), streak = streakOf(s.time), due = dueKeys(s.srs).length, planned = s.plan?.items.some((x) => x.kind === 'wiederholt' && doneOf(s, x) < x.need)
  const list = courses().map((c) => ({ c, last: Math.max(0, ...c.lines.map((l) => s.srs[lineKey(l)]?.last ?? 0)), mine: s.repertoire.includes(c.id) })).sort((a, b) => +b.mine - +a.mine || b.last - a.last).slice(0, 12)
  const late = due > 0 && !planned, unsaved = backupDue(s), T = { good: TrendingUp, warn: TriangleAlert, info: Microscope }
  return <div className="home">
    <Head title="Start" text={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}><a className="chip only-n" href="#/fortschritt" aria-label={`${streak} Tage in Folge`}><Flame size={17} />{streak}</a><button className="icon only-n" aria-label="Suche" onClick={() => dispatchEvent(new Event('suche'))}><Search size={21} /></button></Head>
    <div className="split"><Plan /><div className="stack"><QuickPlay /><DailyCard done={daily} />
      {(late || unsaved) && <div className="rows-card">{late && <Row icon={RotateCcw} title={`${due} fällig zur Wiederholung`} text="Seit deinem Plan dazugekommen" href="wiederholen" />}{unsaved && <Row icon={ShieldCheck} title="Sicherung speichern" text={s.backup ? 'Die letzte ist über einen Monat alt' : 'Du hast noch keine Sicherungsdatei'} href="einstellungen" />}</div>}</div></div>
    {n && <a className="panel onward" href={`#/eroeffnungen/kurs/${n.course.id}/${n.line.id}`}><Mini fen={n.line.fens[Math.min(n.line.fens.length - 1, 10)]} flip={n.course.side === 'b'} /><div><small>Deine nächste Variante</small><h2>{n.line.name}</h2><p>{n.course.title}{n.line.summary && `. ${n.line.summary}`}</p></div><span className="btn">Lernen<ArrowRight size={16} /></span></a>}
    {tips.length > 0 && <Section title="Das fällt in deinen Daten auf" more={<a href="#/fortschritt">Alle Auswertungen</a>}><div className="tips">{tips.map((x) => { const I = T[x.tone]; return <a key={x.id} className={'tip ' + x.tone} href={'#/' + x.href}><I size={20} /><b>{x.title}</b><p>{x.text}</p><span>{x.cta}<ArrowRight size={15} /></span></a> })}</div></Section>}
    <Section title="Eröffnungen" more={<a href="#/eroeffnungen">Alle Kurse</a>}><Shelf label="Eröffnungen">{list.map(({ c }) => <a className={'tile op ' + standOf(s, c).tone} key={c.id} href={`#/eroeffnungen/kurs/${c.id}`}><Mini fen={c.lines[0].fens[Math.min(c.lines[0].fens.length - 1, 8)]} flip={c.side === 'b'} /><b>{c.title.replace(/ \(.*/, '')}</b><StandBar x={standOf(s, c)} /></a>)}</Shelf></Section>
    <GameList games={s.games.slice(0, 4)} />
  </div>
}
