import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, ChevronRight, Eye, Lightbulb, Microscope, Pause, Play, RotateCcw, Target } from '../components/icons.tsx'
import { Board, type Arrow, type BoardMove } from '../components/Board.tsx'
import { Bar, Head, MoveList, Nav, San, Seg, Txt } from '../components/common.tsx'
import { Mini } from '../components/Mini.tsx'
import { Count, Podium, Section, Stat } from '../components/ui.tsx'
import { VIcon } from '../components/VerdictIcon.tsx'
import { describeMove } from '../chess/describe.ts'
import { VERDICT, type Verdict } from '../chess/classify.ts'
import { rateMove } from '../chess/rate.ts'
import { keyOf, MASTERS, MG_GROUPS, resultOf, type MasterGame } from '../content/masters.ts'
import { heroOf, nextMaster, percentOf, pointsFor, surname } from '../state/masters.ts'
import { count, get, update, useStore } from '../state/store.ts'
import { go, moveSound, plural, sound, toTop, useKeys, useTraining } from '../ui.ts'

interface Line { sans: string[]; ucis: string[]; fens: string[] }
const lineOf = (g: MasterGame): Line => { const c = new Chess(), out: Line = { sans: [], ucis: [], fens: [c.fen()] }; for (const m of g.moves.split(' ')) { const v = c.move(m); out.sans.push(v.san); out.ucis.push(v.from + v.to + (v.promotion ?? '')); out.fens.push(c.fen()) } return out }
const covers = new Map<string, string>()
/** Vorschaubild: die Stellung beim letzten erläuterten Zug. */
const cover = (g: MasterGame) => { if (!covers.has(g.id)) { const c = new Chess(), ks = Object.keys(g.notes); for (const [i, m] of g.moves.split(' ').entries()) { c.move(m); if (keyOf(i) === ks[Math.min(ks.length - 1, 3)]) break } covers.set(g.id, c.fen()) } return covers.get(g.id)! }

export default function Masters({ route }: { route: string[] }) {
  useTraining('lernen')
  const s = useStore(), g = MASTERS.find((x) => x.id === route[1])
  if (g) return <One key={g.id} g={g} view={route[2] === 'ansehen'} />
  const done = MASTERS.filter((x) => s.masters[x.id]).length, nx = nextMaster(s)
  return <><Head title="Meisterpartien" text="Berühmte Partien nachspielen und mitraten" />
    <Podium hue="meister" art="meister" kick={`${surname(nx.white)} – ${surname(nx.black)}, ${nx.place} ${nx.year}`} title={nx.title} text="Du übernimmst die Seite des Siegers und suchst jeden Zug selbst. Danach siehst du, was gespielt wurde und wie gut deine Idee war." value={done / MASTERS.length} note={`${done} von ${MASTERS.length} mitgeraten`}><a className="btn main" href={`#/meister/${nx.id}`}><Play size={17} />Mitraten</a><a className="btn" href={`#/meister/${nx.id}/ansehen`}><Eye size={17} />Nur ansehen</a></Podium>
    {MG_GROUPS.map((x) => <Section key={x.id} title={x.title} text={x.text}><div className="egrid">{MASTERS.filter((y) => y.group === x.id).map((y) => <a key={y.id} className="ecard" href={`#/meister/${y.id}`}><Mini fen={cover(y)} flip={y.hero === 'b'} /><span className="row-t"><b>{y.title}</b><small>{surname(y.white)} – {surname(y.black)}, {y.year}</small>{s.masters[y.id] && <span className="tag good">{s.masters[y.id].best} % getroffen</span>}</span><ChevronRight size={18} className="chev" /></a>)}</div></Section>)}</>
}

function One({ g, view }: { g: MasterGame; view: boolean }) {
  const s = useStore(), line = useMemo(() => lineOf(g), [g]), [n, setN] = useState(0), [busy, setBusy] = useState(false)
  return <><Head title={g.title} text={`${g.white} – ${g.black}, ${g.place} ${g.year}`}><Seg className={busy && !view ? 'hide-n' : ''} label="Ansicht" value={view ? 'ansehen' : 'raten'} onChange={(v) => go(`meister/${g.id}${v === 'ansehen' ? '/ansehen' : ''}`)} items={[{ id: 'raten', title: 'Mitraten' }, { id: 'ansehen', title: 'Ansehen' }]} /></Head>
    <Count n={MASTERS.filter((x) => s.masters[x.id]).length} of={MASTERS.length} what="Meisterpartien mitgeraten" />
    {view ? <Viewer g={g} line={line} /> : <Guess key={n} g={g} line={line} again={() => setN(n + 1)} onStart={() => setBusy(true)} />}</>
}

function Viewer({ g, line }: { g: MasterGame; line: Line }) {
  const [at, setAt] = useState(0), [roll, setRoll] = useState(false), end = line.sans.length, note = at ? g.notes[keyOf(at - 1)] : g.about, auto = useMemo(() => (at && !note ? describeMove(line.fens[at - 1], line.sans[at - 1]) : ''), [at])
  const step = (d: number) => { const n = Math.max(0, Math.min(end, at + d)); if (d === 1 && n > at) moveSound(line.sans[at]); setAt(n) }
  useEffect(() => { if (!roll) return; if (at >= end) return setRoll(false); const t = setTimeout(() => step(1), at ? Math.min(9000, 1300 + 42 * (note || '').length) : 700); return () => clearTimeout(t) }, [roll, at])
  return <div className="play-grid"><div className="board-col"><Board fen={line.fens[at]} flip={g.hero === 'b'} last={line.ucis[at - 1]} />
    <Nav onFirst={() => setAt(0)} onPrev={() => step(-1)} onNext={() => step(1)} onLast={() => setAt(end)}><button aria-label={roll ? 'Anhalten' : 'Abspielen'} aria-pressed={roll} onClick={() => { if (!roll && at >= end) setAt(0); setRoll(!roll) }}>{roll ? <Pause size={17} /> : <Play size={17} />}</button></Nav></div>
    <section className="panel" aria-label="Partie"><div className="note" aria-live="polite">{at > 0 && <p className="lead"><San san={line.sans[at - 1]} /></p>}<p><Txt>{note || auto}</Txt></p>{at === end && <p><Txt>{g.end}</Txt></p>}</div>
      <MoveList sans={line.sans} at={at} onPick={setAt} /><div className="actions"><a className="btn main" href={`#/meister/${g.id}`}><Target size={16} />Mitraten</a><button className="btn" onClick={() => go('analyse/meister/' + g.id)}><Microscope size={16} />Analysieren</button></div></section></div>
}

interface Turn { ply: number; san: string; points: number; match: boolean; verdict?: Verdict; failed?: boolean }
/** Der Nutzer sucht die Züge des Siegers. Erzwungene Züge laufen von selbst. */
function Guess({ g, line, again, onStart }: { g: MasterGame; line: Line; again: () => void; onStart: () => void }) {
  const first = (g.from - 1) * 2 + (g.hero === 'b' ? 1 : 0), end = line.sans.length, s = useStore(), hero = surname(heroOf(g))
  const [at, setAt] = useState(first), [started, setStarted] = useState(false), [log, setLog] = useState<Turn[]>([]), [tip, setTip] = useState(0), [busy, setBusy] = useState(false), [card, setCard] = useState<Turn | null>(null), [record, setRecord] = useState(false), shown = useRef(0), ac = useRef<AbortController | null>(null)
  const over = at >= end && !card, fen = line.fens[at], mine = started && !card && !busy && at < end && at % 2 === first % 2, only = mine && new Chess(fen).moves().length === 1, points = log.reduce((a, t) => a + t.points, 0)
  useEffect(() => () => ac.current?.abort(), [])
  // Antwort des Gegners und erzwungene Züge.
  useEffect(() => { if (!started || card || busy || at >= end || (mine && !only)) return; const t = setTimeout(() => { moveSound(line.sans[at]); setAt(at + 1) }, 650); return () => clearTimeout(t) }, [started, card, busy, at, mine, only])
  useEffect(() => { if (!over || !log.length) return; const p = percentOf(log.map((t) => t.points)); setRecord(p > (get().masters[g.id]?.best ?? 0)); update((x) => { const m = (x.masters[g.id] ??= { runs: 0, best: 0 }); m.runs++; m.best = Math.max(m.best, p); count(x, 'meister') }); sound('end') }, [over])
  // Ohne Erläuterung geht es nach einem Treffer von selbst weiter.
  useEffect(() => { if (!card?.match || g.notes[keyOf(card.ply)]) return; const t = setTimeout(() => setCard(null), 1100); return () => clearTimeout(t) }, [card])
  const settle = (t: Turn) => { shown.current = Date.now(); setLog((l) => [...l, t]); setCard(t); setAt(t.ply + 1); setTip(0); setBusy(false) }
  const play = async (m: BoardMove) => {
    const mv = new Chess(fen).move(m), uci = mv.from + mv.to + (mv.promotion ?? ''), match = uci === line.ucis[at]
    moveSound(mv.san); if (match) { setTimeout(() => sound('good'), 160); return settle({ ply: at, san: mv.san, points: pointsFor(true, 0, tip > 0), match }) }
    setBusy(true); const c = (ac.current = new AbortController()), base = { ply: at, san: mv.san, match }
    try { const r = await rateMove(fen, uci, { book: false, signal: c.signal }); if (r) settle({ ...base, points: pointsFor(false, r.loss, tip > 0), verdict: r.verdict }) } catch { if (!c.signal.aborted) settle({ ...base, points: 0, failed: true }) }
  }
  const begin = () => { setStarted(true); onStart(); toTop() }
  const show = () => settle({ ply: at, san: '', points: 0, match: false })
  useKeys({ Enter: () => { if (card) setCard(null); else if (!started) begin() }, ArrowRight: () => { if (card) setCard(null) } })
  const own = card && !card.match && card.san ? new Chess(line.fens[card.ply]).move(card.san) : null, u = line.ucis[at] ?? '', arrows: Arrow[] = own ? [{ from: own.from, to: own.to, tone: 'user' }] : mine && tip > 1 ? [{ from: u.slice(0, 2), to: u.slice(2, 4), tone: 'hint' }] : []
  const hits = log.filter((t) => t.match).length, nx = nextMaster(s, g.id), total = line.sans.filter((_, i) => i >= first && i % 2 === first % 2 && new Chess(line.fens[i]).moves().length > 1).length
  return <div className="play-grid"><div className="board-col" onClick={() => { if (card && Date.now() - shown.current > 400) setCard(null) }}><Board fen={fen} flip={g.hero === 'b'} movable={mine && !only ? g.hero : null} onMove={(m) => void play(m)} last={line.ucis[at - 1]} arrows={arrows} hint={mine && tip === 1 ? u.slice(0, 2) : undefined} />
    <div className="under"><span className="turn"><i className={at % 2 ? 'b' : 'w'} />{over ? `Ende, ${resultOf(g)}` : busy ? 'Stockfish prüft deinen Zug' : `Zug ${(at >> 1) + 1}, ${at % 2 ? 'Schwarz' : 'Weiß'} am Zug`}</span><span className="muted small">{points} {points === 1 ? 'Punkt' : 'Punkte'}</span></div></div>
    <section className="panel" aria-label="Mitraten">
      {!started ? <><h2>Du bist {hero}</h2><p className="prose"><Txt>{g.about}</Txt></p><p className="muted">Los geht es bei Zug {g.from}. Drei Punkte gibt es für denselben Zug, zwei oder einen für eine fast so gute Idee.</p><div className="actions"><button className="btn main" onClick={begin}><Play size={16} />Anfangen</button><a className="btn" href={`#/meister/${g.id}/ansehen`}><Eye size={16} />Erst ansehen</a></div></>
        : over ? <><h2>{percentOf(log.map((t) => t.points))} % getroffen</h2>{record && <p className="tag good">Dein bestes Ergebnis</p>}<div className="statgrid three-up"><Stat label="Gleicher Zug" value={`${hits}/${log.length}`} /><Stat label="Punkte" value={points} /><Stat label="Bester Lauf" value={`${s.masters[g.id]?.best ?? 0} %`} /></div><p className="prose"><Txt>{g.end}</Txt></p>
          <div className="actions"><button className="btn main" onClick={() => go('meister/' + nx.id)}>Weiter: {nx.title}<ArrowRight size={16} /></button><button className="btn" onClick={again}><RotateCcw size={16} />Noch einmal</button><button className="btn" onClick={() => go('analyse/meister/' + g.id)}><Microscope size={16} />Analysieren</button></div></>
          : <><div className="note" aria-live="polite">{card ? <><p className="lead">{card.match ? <>Genau so. <San san={line.sans[card.ply]} /></> : <>{hero} spielte <San san={line.sans[card.ply]} /></>}<span className="tag">+{card.points}</span></p>
            {!card.match && card.san && <p>Dein Zug <San san={card.san} />{card.verdict ? <span className="vtag"><VIcon v={card.verdict} size={18} />{VERDICT[card.verdict].label}</span> : null}{card.failed ? ' ließ sich gerade nicht bewerten.' : ''}</p>}
            {card.match && !g.notes[keyOf(card.ply)] ? null : <p><Txt>{g.notes[keyOf(card.ply)] ?? describeMove(line.fens[card.ply], line.sans[card.ply])}</Txt></p>}</> : <p className="muted">{mine && !only ? `Was hätte ${hero} hier gespielt?` : busy ? 'Einen Moment.' : 'Der nächste Zug läuft.'}</p>}</div>
            <div className="actions">{card ? <button className="btn main" onClick={() => setCard(null)}>Weiter<ArrowRight size={16} /></button> : <><button className="btn" disabled={!mine || tip > 1} onClick={() => setTip(tip + 1)}><Lightbulb size={16} />{tip ? 'Zug zeigen' : 'Hinweis'}</button><button className="btn quiet" disabled={!mine} onClick={show}>Auflösen</button></>}</div>
            <Bar value={log.length / Math.max(1, total)} /><MoveList sans={line.sans.slice(0, at)} at={at} />
            <p className="muted small">{plural(log.length, 'Zug', 'Züge')} geraten, {hits} davon wie in der Partie</p></>}
    </section></div>
}
