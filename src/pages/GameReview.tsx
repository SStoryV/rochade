import { titleOf } from '../chess/course.ts'
import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { BookOpen, ChevronRight, Crosshair, Eye, FlipVertical2, GraduationCap, Lightbulb, ListChecks, Microscope, Pause, Play as PlayIcon, Puzzle, RotateCcw, ShieldAlert, Star, Target, Trophy, Undo2 } from '../components/icons.tsx'
import { Mascot, Wait } from '../components/Art.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { EngineLines } from '../components/EngineLines.tsx'
import { EvalBar, Head, MoveList, Nav, San, Seg, Txt, useAnalysis } from '../components/common.tsx'
import { badgeOf, gradeOf, Graph, JobBar, Tally, verdictSound } from '../components/Verdict.tsx'
import { VIcon } from '../components/VerdictIcon.tsx'
import { fmtScore, isError, VERDICT, type Score } from '../chess/classify.ts'
import { hasInsight, insight, type Insight, type Missed, type Moment } from '../chess/insight.ts'
import { openingReview } from '../chess/opening.ts'
import { parts } from '../chess/exchange.ts'
import { moveNo } from '../chess/san.ts'
import { isKey, levelFor, phaseName, PLAN, type Lesson, type Level } from '../chess/tutor.ts'
import type { GameReview as Rev, MoveReview } from '../chess/review.ts'
import { foeOf } from '../content/bots.ts'
import { courses, useData, type Eco } from '../data.ts'
import { germanName } from '../chess/names.ts'
import { analyseGame, pathOf, reviewOf, useJob } from '../state/analysis.ts'
import { queue } from '../state/fehler.ts'
import { categoryOf } from '../state/rank.ts'
import { useStore, type SavedGame } from '../state/store.ts'
import { go, moveSound, plural, toTop, useKeys, useTraining } from '../ui.ts'
import { Empty, Stat } from '../components/ui.tsx'
import { REASON } from '../components/GameList.tsx'
import { timeOf } from './Play.tsx'
import { deviation } from '../chess/repertoire.ts'

type Tab = 'uebersicht' | 'zuege' | 'chancen' | 'eroeffnung' | 'training'
const TABS: { id: Tab; title: string }[] = [{ id: 'uebersicht', title: 'Übersicht' }, { id: 'zuege', title: 'Züge' }, { id: 'chancen', title: 'Chancen' }, { id: 'eroeffnung', title: 'Eröffnung' }, { id: 'training', title: 'Training' }]
const pct = (n: number | null) => (n === null ? '–' : n.toFixed(1).replace('.', ',') + ' %')

export default function GameReview({ route }: { route: string[] }) {
  useTraining('analyse')
  const s = useStore(), g = s.games.find((x) => x.id === route[1]), rev = reviewOf(g), job = useJob(), mine = job?.id === g?.id ? job : null
  useEffect(() => { if (g) void analyseGame(g.id) }, [g?.id])
  if (!g) return <><Head title="Game Review" /><Empty art="analyse" title="Diese Partie ist nicht mehr da" text="Sie wurde gelöscht oder liegt auf einem anderen Gerät."><a className="btn main" href="#/partien">Zum Archiv</a></Empty></>
  if (!g.moves.length) return <><Head title="Game Review" /><Empty art="analyse" title="Nichts auszuwerten" text="In dieser Partie wurde kein Zug gespielt."><a className="btn main" href="#/partien">Zum Archiv</a></Empty></>
  if (!rev?.rich) return <Waiting g={g} job={mine} />
  return <Ready key={g.id + (g.reviewed ?? '')} g={g} rev={rev} tab={(TABS.find((t) => t.id === route[2])?.id ?? 'uebersicht')} ply={route[3] !== undefined && /^\d+$/.test(route[3]) ? +route[3] : null} job={mine} />
}

function Waiting({ g, job }: { g: SavedGame; job: ReturnType<typeof useJob> }) {
  const fens = useMemo(() => pathOf(g), [g]), at = Math.max(1, Math.min(g.moves.length, Math.round((1 - (job?.part ?? 0)) * g.moves.length)))
  return <><Head title="Game Review" /><div className="play-grid"><div className="board-col"><Board fen={fens[at]} flip={g.color === 'b' && g.mode !== 'zwei'} last={g.moves[at - 1]} /></div>
    <section className="panel" aria-label="Analyse"><div className="talk"><Mascot size={84} mood={job?.error ? 'oh' : 'denkt'} /><div className="bubble"><p className="lead">Ich sehe mir jeden Zug an.</p><p>Stockfish rechnet {plural(g.moves.length, 'Stellung', 'Stellungen')} von hinten nach vorn durch. Du kannst die Seite wechseln, die Analyse läuft weiter.</p></div></div>
      <JobBar job={job ?? { id: g.id, part: 0 }} onRetry={() => void analyseGame(g.id, true)} /></section></div></>
}

type ReadyProps = { g: SavedGame; rev: Rev; tab: Tab; ply: number | null; job: ReturnType<typeof useJob> }
/** Die Erklärungen zu einer langen Partie brauchen einen Moment. Beim ersten Öffnen erscheint deshalb zuerst die Seite und dann der Inhalt. */
function Ready(p: ReadyProps) {
  const s = useStore(), two = p.g.mode === 'zwei', t = timeOf(p.g.time)
  const level = !s.settings.coach || s.settings.coach === 'auto' ? levelFor(two ? 800 : s.ratings[categoryOf(t.base, t.inc)].value) : s.settings.coach
  const [go, setGo] = useState(() => hasInsight(p.rev, two ? undefined : p.g.color, level))
  useEffect(() => { if (go) return; const id = setTimeout(() => setGo(true), 40); return () => clearTimeout(id) }, [go])
  return go ? <Loaded {...p} level={level} /> : <div className="gr"><Head title="Game Review" /><Wait /></div>
}

function Loaded({ g, rev, tab: first, ply, job, level }: ReadyProps & { level: Level }) {
  const two = g.mode === 'zwei', me = two ? undefined : g.color, fens = useMemo(() => pathOf(g), [g])
  const ins = useMemo(() => insight(rev, me, level), [rev, me, level])
  const names = { w: two ? 'Weiß' : me === 'w' ? 'Du' : foeOf(g).name, b: two ? 'Schwarz' : me === 'b' ? 'Du' : foeOf(g).name }
  const start = ply ?? ins.bad[0]?.r.ply ?? rev.moves.find(isKey)?.ply ?? 0
  const [tab, setTab] = useState<Tab>(first), [at, setAt] = useState(Math.min(start, rev.moves.length - 1)), [open, setOpen] = useState<View>('gespielt'), [flip, setFlip] = useState(me === 'b')
  const show = (p: number, v: View = 'gespielt') => { setAt(p); setOpen(v); setTab('zuege'); toTop() }
  const won = !two && g.result === (g.color === 'w' ? '1-0' : '0-1'), draw = g.result === '1/2-1/2'
  const sub = two ? `Zu zweit, ${g.result.replace('1/2-1/2', '½ : ½')} ${REASON[g.reason] ?? ''}` : `${won ? 'Sieg' : draw ? 'Remis' : 'Niederlage'} gegen ${foeOf(g).name} ${REASON[g.reason] ?? ''}`
  return <div className="gr">
    <Head title="Game Review" text={sub}><Seg label="Bereich" value={tab} onChange={(v) => { setTab(v); toTop() }} items={TABS} /></Head>
    {job && <JobBar job={job} onRetry={() => void analyseGame(g.id, true)} />}
    {tab === 'uebersicht' && <Overview g={g} rev={rev} ins={ins} me={me} names={names} won={won} draw={draw} onShow={show} onTab={(v) => { setTab(v); toTop() }} />}
    {tab === 'zuege' && <Moves g={g} rev={rev} fens={fens} ins={ins} at={at} setAt={(p) => { setAt(p); setOpen('gespielt') }} view={open} setView={setOpen} flip={flip} onFlip={() => setFlip(!flip)} />}
    {tab === 'chancen' && <Chances list={ins.missed} me={me} flip={flip} onShow={show} />}
    {tab === 'eroeffnung' && <Opening g={g} rev={rev} fens={fens} me={me} flip={flip} onShow={show} />}
    {tab === 'training' && <Training g={g} ins={ins} two={two} />}
  </div>
}

function Overview({ g, rev, ins, me, names, won, draw, onShow, onTab }: { g: SavedGame; rev: Rev; ins: Insight; me?: 'w' | 'b'; names: { w: string; b: string }; won: boolean; draw: boolean; onShow: (p: number, v?: View) => void; onTab: (t: Tab) => void }) {
  const acc = me && rev.accuracy[me], foe = me && rev.accuracy[me === 'w' ? 'b' : 'w'], tactical = ins.missed.filter((x) => x.kind === 'taktik').length, turn = ins.turning
  const lead = !me ? 'Hier ist eure Partie in Zahlen.' : won ? 'Glückwunsch zum Sieg!' : draw ? 'Ein Remis mit Lehrstoff.' : 'Verloren, aber lehrreich.'
  const line = !me || acc == null ? 'Geh die Partie Zug für Zug durch oder springe zu den wichtigsten Momenten.' : `Du hast mit ${pct(acc)} Genauigkeit gespielt${foe != null ? `, dein Gegner mit ${pct(foe)}` : ''}. ${turn ? `Am stärksten gedreht hat sich die Partie bei ${moveNo(turn.ply)} ${turn.san}.` : 'Einen klaren Wendepunkt gab es nicht.'}`
  const facts: { icon: typeof Star; title: string; value: string; text: string; run?: () => void }[] = [
    { icon: Target, title: 'Größter Wendepunkt', value: turn ? `${moveNo(turn.ply)} ${turn.san}` : 'Keiner', text: turn ? `${names[turn.mover]}: ${VERDICT[turn.verdict].label}, ${Math.round(turn.loss)} % Gewinnchance` : 'Kein Zug hat die Partie gekippt.', run: turn ? () => onShow(turn.ply) : undefined },
    ...(me ? [{ icon: Trophy, title: 'Stärkste Phase', value: ins.best ? phaseName[ins.best.phase] : 'Offen', text: ins.best ? `${pct(ins.best.acc)} Genauigkeit` : 'Zu wenige Züge für ein Urteil' }, { icon: ShieldAlert, title: 'Schwächste Phase', value: ins.worst ? phaseName[ins.worst.phase] : 'Offen', text: ins.worst ? `${pct(ins.worst.acc)} Genauigkeit` : 'Die Partie hatte nur eine längere Phase' }] : []),
    { icon: Crosshair, title: 'Verpasste Taktik', value: String(tactical), text: tactical ? 'Jede davon ist durch Stockfish belegt.' : 'Keine belegte Taktik ausgelassen.', run: tactical ? () => onTab('chancen') : undefined },
  ]
  return <div className="gr-over">
    <div className="gr-top">
      <div className="talk"><Mascot size={92} mood={won || !me ? 'froh' : draw ? 'denkt' : 'oh'} /><div className="bubble"><p className="lead">{lead}</p><p><Txt>{line}</Txt></p></div></div>
      <Graph rev={rev} at={-1} onPick={(i) => onShow(i)} names={names} />
      <button className="btn main cta" onClick={() => onShow(rev.moves.find(isKey)?.ply ?? 0)}><PlayIcon size={20} />Review Zug für Zug starten</button>
      <div className="facts">{facts.map((f) => { const I = f.icon, in1 = <><I size={24} /><span><small>{f.title}</small><b><Txt>{f.value}</Txt></b><em>{f.text}</em></span>{f.run && <ChevronRight size={18} />}</>; return f.run ? <button key={f.title} onClick={f.run}>{in1}</button> : <div key={f.title}>{in1}</div> })}</div>
    </div>
    <div className="panel sum"><div className="acc">{(['w', 'b'] as const).map((k) => <div key={k} className={me === k ? 'me' : ''}><span><i className={'dotc ' + k} />{names[k]}</span><b>{pct(rev.accuracy[k])}</b><small>{gradeOf(rev.accuracy[k])}</small></div>)}</div><Tally rev={rev} names={names} /></div>
    <div className="three">
      <section><h2><Star size={20} className="c-good" />{me ? 'Was habe ich gut gemacht?' : 'Was war gut?'}</h2>{ins.good.length ? ins.good.map((m) => <Point key={m.r.ply} m={m} onShow={onShow} />) : <p className="muted">{me && acc != null && acc >= 70 ? `Kein einzelner Glanzzug, aber eine solide Partie: ${sound(rev, me)} ohne Fehler.` : me ? `${sound(rev, me)} blieben ohne Fehler. Darauf lässt sich aufbauen.` : 'Kein einzelner Zug ragt heraus.'}</p>}</section>
      <section><h2><ShieldAlert size={20} className="c-bad" />{me ? 'Was habe ich falsch gemacht und warum?' : 'Was ging schief und warum?'}</h2>{ins.bad.length ? ins.bad.map((m) => <Point key={m.r.ply} m={m} onShow={onShow} />) : <p className="muted">Kein Fehler und keine Ungenauigkeit. Stark gespielt.</p>}</section>
      <section><h2><GraduationCap size={20} className="c-hint" />{me ? 'Was muss ich trainieren?' : 'Was hilft beim nächsten Mal?'}</h2>{ins.train.length ? <AdviceList g={g} list={ins.train} two={!me} /> : <p className="muted">Aus dieser Partie ergibt sich kein Schwerpunkt. Spiele die nächste oder löse ein paar gemischte Aufgaben.</p>}</section>
    </div>
  </div>
}
const sound = (rev: Rev, me: 'w' | 'b') => { const own = rev.moves.filter((m) => m.mover === me); return `${own.filter((m) => !isError(m.verdict) && m.verdict !== 'ungenau').length} von ${own.length} Zügen` }
function Point({ m, onShow }: { m: Moment; onShow: (p: number) => void }) {
  return <button className="point" onClick={() => onShow(m.r.ply)}><VIcon v={m.r.verdict} size={28} quiet /><span><b>{moveNo(m.r.ply)} <San san={m.r.san} /></b><small><Txt>{m.lesson.short}</Txt></small></span><ChevronRight size={18} /></button>
}
function AdviceList({ g, list, two }: { g: SavedGame; list: Insight['train']; two: boolean }) {
  return <>{list.filter((a) => !two || a.href !== 'fehler').map((a) => <a key={a.href} className="point" href={'#/' + (a.href === 'fehler' ? `fehler/partie/${g.id}` : a.href)}>{a.href.startsWith('taktik') ? <Puzzle size={24} /> : a.href === 'fehler' ? <RotateCcw size={24} /> : <BookOpen size={24} />}<span><b>{a.title}</b><small>{a.text}</small></span><ChevronRight size={18} /></a>)}</>
}

/** vorher: Stellung vor dem Zug. besser, danach: Engine-Folge vor und nach dem Zug. frei: eigenes Ausprobieren. */
type View = 'vorher' | 'gespielt' | 'besser' | 'danach' | 'frei'
function Moves({ g, rev, fens, ins, at, setAt, view, setView, flip, onFlip }: { g: SavedGame; rev: Rev; fens: string[]; ins: Insight; at: number; setAt: (p: number) => void; view: View; setView: (v: View) => void; flip: boolean; onFlip: () => void }) {
  const r = rev.moves[at], l = ins.lessons[at], n = rev.moves.length, keys = useMemo(() => rev.moves.filter(isKey).map((m) => m.ply), [rev]), next = keys.find((k) => k > at)
  const [step, setStep] = useState(1), [run, setRun] = useState(false), [free, setFree] = useState<{ fen: string; ucis: string[] } | null>(null)
  const better = r.bestUci && r.bestUci !== r.uci && r.bestLine.length ? r.bestLine : null
  const base = view === 'besser' ? fens[at] : fens[at + 1], line = view === 'besser' ? r.bestLine : view === 'danach' ? r.afterLine : null
  const path = useMemo(() => { const from = view === 'frei' ? free?.fen : line ? base : null, us = view === 'frei' ? free?.ucis ?? [] : line ?? []; if (!from) return null; const c = new Chess(from), out = [{ fen: from, uci: '', san: '' }]; for (const u of us) { try { const m = c.move(parts(u)); out.push({ fen: c.fen(), uci: u, san: m.san }) } catch { break } } return out }, [view, free, base, line])
  const idx = path ? view === 'frei' ? path.length - 1 : Math.min(step, path.length - 1) : 0
  const fen = path ? path[idx].fen : view === 'vorher' ? fens[at] : fens[at + 1], last = path ? path[idx].uci || (view === 'danach' ? r.uci : undefined) : view === 'vorher' ? rev.moves[at - 1]?.uci : r.uci
  useEffect(() => { setStep(view === 'danach' ? 0 : 1); setRun(view === 'danach'); if (view !== 'frei') setFree(null) }, [at, view])
  useEffect(() => { if (view === 'gespielt') verdictSound(r) }, [at])
  useEffect(() => { if (!run || !path) return; if (idx >= path.length - 1) { setRun(false); return } const t = setTimeout(() => { moveSound(path[idx + 1].san); setStep(idx + 1) }, 850); return () => clearTimeout(t) }, [run, idx, path])
  const an = useAnalysis(fen, view === 'frei', { multipv: 2, depth: 22 })
  const jump = (p: number) => setAt(Math.max(0, Math.min(n - 1, p)))
  /** Jeder Zug auf dem Brett führt aus der gezeigten Stellung ins freie Ausprobieren. */
  const tryMove = (m: { from: string; to: string; promotion?: string }) => { const mv = new Chess(fen).move(m), u = mv.from + mv.to + (mv.promotion ?? ''); moveSound(mv.san); setRun(false); setFree(view === 'frei' && free ? { ...free, ucis: [...free.ucis, u] } : { fen, ucis: [u] }); setView('frei') }
  const arrow = (u: string, tone: Arrow['tone']): Arrow => ({ from: u.slice(0, 2), to: u.slice(2, 4), tone })
  const arrows = view === 'vorher' ? [arrow(r.uci, better && r.loss >= 2 ? 'bad' : 'best'), ...(better ? [arrow(better[0], 'best')] : [])] : view === 'gespielt' && l.punish && r.afterLine[0] ? [arrow(r.afterLine[0], 'hint')] : view === 'frei' && an.lines[0]?.pv[0] ? [arrow(an.lines[0].pv[0], 'best')] : path && idx < path.length - 1 ? [arrow(path[idx + 1].uci, view === 'besser' ? 'best' : 'hint')] : []
  const lead = l.missed ? 'missed' : l.punish ? 'punish' : 'own', marks = (lead === 'missed' ? view === 'vorher' : view === 'gespielt') ? l.squares : []
  const score: Score | undefined = view === 'frei' ? an.lines[0] : view === 'vorher' || view === 'besser' ? r.before : r.after
  useKeys(path && view !== 'frei' ? { ' ': () => setRun(!run) } : {})
  const views: [View, string, boolean][] = [['vorher', 'Davor', true], ['gespielt', 'Gespielt', true], ['besser', better ? 'Besser' : 'Beste Folge', !!better], ['danach', 'Wie weiter', r.afterLine.length > 0]]
  const extra = path && view !== 'frei' ? path.slice(1) : null, off = view === 'besser' ? r.ply : r.ply + 1
  return <div className="play-grid gr-moves">
    <div className="board-col with-eval"><EvalBar score={score} flip={flip} /><Board fen={fen} flip={flip} movable="both" onMove={tryMove} last={last} arrows={arrows} marks={marks} badge={view === 'gespielt' ? badgeOf(r) : undefined} />
      <div className="under scene"><Seg label="Ansicht" value={view as string} onChange={(v) => setView(v as View)} items={views.filter((v) => v[2]).map(([id, title]) => ({ id: id as string, title }))} /><button className="icon" aria-label="Brett drehen" title="Brett drehen" onClick={onFlip}><FlipVertical2 size={18} /></button></div>
      {extra && <div className="strip pvline" aria-label="Engine-Folge"><button className="icon" aria-label={run ? 'Anhalten' : 'Folge abspielen'} onClick={() => { if (!run && idx >= path!.length - 1) setStep(0); setRun(!run) }}>{run ? <Pause size={18} /> : <PlayIcon size={18} />}</button>{extra.map((x, i) => <button key={i} className={'mv' + (idx === i + 1 ? ' on' : '')} onClick={() => { setRun(false); setStep(i + 1) }}>{((off + i) % 2 === 0 || i === 0) && <i className="no">{moveNo(off + i)}</i>}<San san={x.san} /></button>)}</div>}
      {view === 'frei' && free && <div className="strip pvline"><button className="icon" aria-label="Zug zurücknehmen" onClick={() => setFree(free.ucis.length > 1 ? { ...free, ucis: free.ucis.slice(0, -1) } : free)} disabled={free.ucis.length < 2}><Undo2 size={18} /></button>{path!.slice(1).map((x, i) => <span key={i} className="mv"><San san={x.san} /></span>)}<button className="btn quiet" onClick={() => setView('gespielt')}>Zurück zur Partie</button></div>}
    </div>
    <section className="panel" aria-label="Zugbesprechung">
      <div className="gr-nav"><Nav onFirst={() => jump(0)} onPrev={() => jump(at - 1)} onNext={() => jump(at + 1)} onLast={() => jump(n - 1)} /><button className="btn main" disabled={next === undefined && at === n - 1} onClick={() => jump(next ?? n - 1)}>{next === undefined ? 'Zum Ende' : <><span className="wide-n">Nächster wichtiger Zug</span><span className="only-n">Nächster Moment</span></>}</button></div>
      {view === 'frei' ? <><p className="muted small">Du probierst selbst aus. Stockfish rechnet live mit, die Partie bleibt unverändert.</p><EngineLines fen={fen} an={an} on onToggle={() => setView('gespielt')} onMove={(u) => tryMove(parts(u))} /></> : null}
      <Talk r={r} l={l} onBest={better ? () => setView('besser') : undefined} />
      <Graph rev={rev} at={at} onPick={jump} />
      <MoveList black={fens[0].split(' ')[1] === 'b'} sans={rev.moves.map((m) => m.san)} at={at + 1} onPick={(p) => jump(p - 1)} marks={Object.fromEntries(rev.moves.map((m, i) => [i, m.verdict]))} />
      <div className="actions"><a className="btn quiet" href={`#/analyse/partie/${g.id}`}><Microscope size={16} />Analysebrett</a></div>
    </section>
  </div>
}
function Talk({ r, l, onBest }: { r: MoveReview; l: Lesson; onBest?: () => void }) {
  const key = isKey(r)
  return <div className={'mcard v-' + r.verdict} aria-live="polite" key={r.ply}>
    <div className="mhead"><VIcon v={r.verdict} size={38} quiet key={r.ply} /><div><b>{moveNo(r.ply)} <San san={r.san} /></b><small>{VERDICT[r.verdict].label}, {r.mover === 'w' ? 'Weiß' : 'Schwarz'}</small></div><span className="ev"><em>{fmtScore(r.before)}</em><span aria-label="zu">›</span><em>{fmtScore(r.after)}</em></span></div>
    {key && onBest && r.bestSan && r.loss >= 2 && <div className="versus"><span><small>Gespielt</small><b><San san={r.san} /></b></span><button onClick={onBest}><small>Besser wäre</small><b><San san={r.bestSan} /></b><Eye size={17} /></button></div>}
    {(!key || l.parts.length === 0 || onBest) && <p className="short"><Txt>{l.short}</Txt></p>}
    {l.parts.map((p, i) => <div className="part" key={i}><h3><Txt>{p.title}</Txt></h3><p><Txt>{p.text}</Txt></p></div>)}
    {l.concept && <div className="concept"><h3><Lightbulb size={17} />Merke: {l.concept.title}</h3><ol>{l.concept.steps.map((x, i) => <li key={i}>{x}</li>)}</ol><p className="links">{l.concept.theme && <a className="link" href={`#/taktik/${l.concept.theme}/auto`}>Aufgaben dazu</a>}{l.concept.lesson && <a className="link" href={`#/lernen/${l.concept.lesson}`}>Lektion dazu</a>}</p></div>}
    {!l.concept && key && l.plan && <p className="links"><a className="link" href={`#/lernen/${PLAN[l.plan].lesson}`}>Lektion zum Thema {PLAN[l.plan].title}</a></p>}
  </div>
}

function Chances({ list, me, flip, onShow }: { list: Missed[]; me?: 'w' | 'b'; flip: boolean; onShow: (p: number, v?: View) => void }) {
  const [kind, setKind] = useState<'alle' | Missed['kind']>('alle'), has = (k: Missed['kind']) => list.filter((x) => x.kind === k).length, shown = list.filter((x) => kind === 'alle' || x.kind === kind)
  if (!list.length) return <Empty art="sieg" title="Keine verpassten Chancen" text={`${me ? 'Du hast' : 'Ihr habt'} keinen Gewinnzug und keine nötige Verteidigung ausgelassen, die Stockfish belegen kann.`} />
  return <>
    <div className="filters">{([['alle', 'Alle', list.length], ['taktik', 'Taktik', has('taktik')], ['gewinnstellung', 'Gewinnstellungen', has('gewinnstellung')], ['verteidigung', 'Verteidigung', has('verteidigung')]] as const).filter((x) => x[2]).map(([id, t, n]) => <button key={id} className={'chip' + (kind === id ? ' on' : '')} aria-pressed={kind === id} onClick={() => setKind(id)}>{t} {n}</button>)}</div>
    <div className="chances">{shown.map(({ r, title, kind: k, lesson: l }) => <article key={r.ply} className="panel">
      <Board fen={r.fen} flip={flip} arrows={[{ from: r.bestUci!.slice(0, 2), to: r.bestUci!.slice(2, 4), tone: 'best' }]} marks={l.missed ? l.squares : []} />
      <div><h2>{title}</h2><p className="muted small">{moveNo(r.ply)} {r.mover === 'w' ? 'Weiß' : 'Schwarz'} am Zug</p>
        <div className="versus"><span><small>Gespielt</small><b><San san={r.san} /></b></span><span className="ok"><small>Bester Zug</small><b><San san={r.bestSan!} /></b></span></div>
        {k === 'verteidigung' && <p><b>Die Drohung:</b> <Txt>{l.parts[1].text}</Txt></p>}
        <p>{k === 'verteidigung' && <b>Die Abwehr: </b>}<Txt>{(l.parts.find((p) => p.title.startsWith('Warum')) ?? l.parts[0]).text.replace(' Du vermeidest damit die eben gezeigte Folge.', '')}</Txt></p>
        {l.concept && <p className="muted small"><b>So erkennst du es:</b> {l.concept.steps.at(-1)}</p>}
        <div className="actions"><button className="btn main" onClick={() => onShow(r.ply, 'besser')}><PlayIcon size={16} />Folge ansehen</button><button className="btn" onClick={() => onShow(r.ply, 'vorher')}>Selbst probieren</button></div></div>
    </article>)}</div>
  </>
}

function Opening({ g, rev, fens, me, flip, onShow }: { g: SavedGame; rev: Rev; fens: string[]; me?: 'w' | 'b'; flip: boolean; onShow: (p: number, v?: View) => void }) {
  const s = useStore(), eco = useData<Eco>('eco'), o = useMemo(() => (eco ? openingReview(eco, fens, g.moves, rev.moves, me, courses()) : null), [eco])
  if (eco === undefined) return <Wait />
  if (!o) return <section className="panel solo"><p>{eco ? 'Diese Partie beginnt nicht mit einer Eröffnung aus der Datenbank.' : 'Die Eröffnungsdatenbank fehlt in dieser Installation.'}</p></section>
  const x = o.left, own = !!x && (!me || x.mover === me), better = x && x.bestSan && x.bestUci !== x.uci ? x.bestSan : null, de = germanName(o.name), href = o.course ? `eroeffnungen/kurs/${o.course.id}` : `eroeffnungen/eco/${o.idx}${me ? '/' + me : ''}`
  const mine = me ? deviation(courses().filter((c) => s.repertoire.includes(c.id)), me, fens, g.moves) : null
  const ideas = o.course?.ideas ?? [], who = !x ? '' : !me ? (x.mover === 'w' ? 'Weiß' : 'Schwarz') : own ? 'Du' : 'Dein Gegner'
  return <div className="play-grid">
    <div className="board-col"><Board fen={fens[o.theory]} flip={flip} last={g.moves[o.theory - 1]} arrows={x ? [{ from: x.uci.slice(0, 2), to: x.uci.slice(2, 4), tone: better && x.loss >= 2 ? 'bad' : 'user' }, ...(better ? [{ from: x.bestUci!.slice(0, 2), to: x.bestUci!.slice(2, 4), tone: 'best' as const }] : [])] : []} /><div className="under"><span className="muted small">Letzte Stellung in der Theorie, nach {Math.ceil(o.theory / 2)} Zügen</span></div></div>
    <section className="panel" aria-label="Eröffnung">
      <div className="line-title"><h2>{de.split(': ')[0]}</h2><span className="tag">{o.eco}</span></div>
      <p className="muted">{[de.split(': ')[1], de !== o.name && o.name].filter(Boolean).join(' · ') || 'Hauptvariante'}</p>
      <div className="statgrid two-up"><Stat label="Halbzüge Theorie" value={o.theory} /><Stat label={me ? 'Davon deine' : 'Gemeinsam'} value={o.own} /></div>
      <div className="part"><h3>Wo die Theorie endete</h3>{x ? <p><b>{who}</b> {who === 'Du' ? 'hast' : 'hat'} mit {moveNo(x.ply)} <San san={x.san} /> die Theorie verlassen. {better && x.loss >= 2 ? <>Stockfish hält <b><San san={better} /></b> für besser, der Unterschied beträgt {Math.max(1, Math.round(x.loss))} % Gewinnchance.</> : 'Der Zug ist trotzdem gut spielbar.'}</p> : <p>Die ganze Partie blieb in bekannten Stellungen.</p>}</div>
      {mine && <div className="note"><h3>Dein Repertoire</h3><p>{mine.own ? <>Du hast {moveNo(mine.ply)} <San san={rev.moves[mine.ply].san} /> gespielt. In deinem Kurs „{titleOf(mine.course)}“ folgt <b>{mine.expected.map((e, i) => <span key={e.san}>{i > 0 && ' oder '}<San san={e.san} /></span>)}</b>.</> : <>Dein Gegner hat {moveNo(mine.ply)} <San san={rev.moves[mine.ply].san} /> gespielt. Darauf ist dein Kurs „{titleOf(mine.course)}“ noch nicht vorbereitet.</>}</p>{mine.own && <a className="link" href={`#/eroeffnungen/kurs/${mine.course.id}/${mine.line.id}`}>Variante „{mine.line.name}“ üben</a>}</div>}
      {x && o.known.length > 0 && <div className="part"><h3>Bekannte Züge an dieser Stelle</h3><ul className="known">{o.known.map((k) => <li key={k.san}><b><San san={k.san} /></b>{k.name && <small>{germanName(k.name)}</small>}</li>)}</ul></div>}
      {me && <div className="part"><h3>Eröffnungsziele</h3>{o.open.length ? <ul className="bul">{o.open.map((t) => <li key={t}>{t}</li>)}</ul> : g.moves.length >= 16 ? <p>Figuren entwickelt und König gesichert. Genau so soll es sein.</p> : <p>Die Partie war zu kurz, um das zu beurteilen.</p>}</div>}
      {ideas.length > 0 && <div className="part"><h3>Typische Ideen für {me === 'b' ? 'Schwarz' : 'Weiß'}</h3><ul className="bul">{ideas.map((t) => <li key={t}><Txt>{t}</Txt></li>)}</ul></div>}
      <div className="actions"><a className="btn main" href={'#/' + href}><BookOpen size={16} />{o.course ? `${titleOf(o.course)} trainieren` : 'Diese Eröffnung trainieren'}</a>{x && <button className="btn" onClick={() => onShow(x.ply)}>Zug ansehen</button>}</div>
    </section>
  </div>
}

function Training({ g, ins, two }: { g: SavedGame; ins: Insight; two: boolean }) {
  const s = useStore(), tasks = queue(s, 'alle', Date.now(), g.id), due = tasks.filter((t) => t.due).length
  if (!two && !ins.train.length && !tasks.length) return <Empty art="lernen" title="Nichts nachzuholen" text="Diese Partie hatte keinen Fehler, der eine eigene Aufgabe wert wäre. Bleib mit der nächsten Partie oder ein paar gemischten Aufgaben im Rhythmus."><a className="btn main" href="#/spielen">Nächste Partie</a><a className="btn" href="#/taktik/zufall/auto">Gemischte Aufgaben</a></Empty>
  return <div className="three wide">
    <section><h2><GraduationCap size={20} className="c-hint" />Das bringt dich weiter</h2>{ins.train.length ? <AdviceList g={g} list={ins.train} two={two} /> : <p className="muted">Aus dieser Partie ergibt sich kein Schwerpunkt.</p>}</section>
    <section><h2><ListChecks size={20} className="c-good" />Aufgaben aus dieser Partie</h2>{two ? <p className="muted">Aus Partien zu zweit entstehen keine persönlichen Aufgaben.</p> : tasks.length ? <>
      <p className="muted">{plural(tasks.length, 'Stellung ist', 'Stellungen sind')} in deinem Fehlertraining gespeichert, {due} davon {due === 1 ? 'ist' : 'sind'} jetzt dran.</p>
      {tasks.map(({ m, due }) => <button key={m.fen + m.played} className="point" onClick={() => go(`fehler/partie/${g.id}`)}><VIcon v={m.task!.verdict} size={26} quiet /><span><b><San san={m.played} /></b><small>{due ? 'Jetzt dran' : 'Gelöst, kommt später wieder'}</small></span><ChevronRight size={18} /></button>)}
      <div className="actions"><a className="btn main" href={`#/fehler/partie/${g.id}`}>Fehler dieser Partie üben</a><a className="btn" href="#/fehler">Alle meine Fehler</a></div></> : <p className="muted">{ins.train.some((a) => a.href === 'fehler') ? 'Die Stellungen dieser Partie sind nicht mehr im Fehlertraining gespeichert. Eine erneute Analyse am Analysebrett legt sie wieder an.' : 'In dieser Partie gab es keinen Fehler, der eine Aufgabe wert wäre.'}</p>}</section>
  </div>
}
