import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ChevronRight, Compass, FlipVertical2, GitBranch, Layers, Plus, RotateCcw, Search, Shuffle, Star, Swords, Trash2, Users, X } from 'lucide-react'
import { Dialog, EvalBar, Head, Nav, San, Seg, TreeView, Txt, useAnalysis } from '../components/common.tsx'
import { ask } from '../components/Ask.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { EngineLines } from '../components/EngineLines.tsx'
import { lineKey, MixedTrainer, Trainer, type Mode } from '../components/Trainer.tsx'
import { courseFromEco, courses, fold, germanOf, openingAt, readCustom, searchOpenings, useData, type Eco, type Explorer } from '../data.ts'
import { epd, type Course } from '../chess/course.ts'
import { endText, fmtPawns, type Judged } from '../chess/urteil.ts'
import { finalScore, GameTree } from '../chess/tree.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { standOf, stepOf, TONES, type Stand } from '../state/stand.ts'
import { Done, StandBar, StandDot } from '../components/Stand.tsx'
import { Mini } from '../components/Mini.tsx'
import { Empty, Section } from '../components/ui.tsx'
import Cards from './Cards.tsx'
import Praxis from './Praxis.tsx'
import { update, useStore } from '../state/store.ts'
import { go, moveSound, plural, toTop, useTraining } from '../ui.ts'

export default function Openings({ route }: { route: string[] }) {
  useTraining('eroeffnungen')
  const [, tab = '', a = '', b = ''] = route
  if (tab === 'kurs') return <CoursePage key={a} id={a} start={b} />
  if (tab === 'praxis') { const c = courses().find((x) => x.id === a); if (c) return <Praxis key={a} course={c} />; return <CoursePage id={a} start="" /> }
  if (tab === 'karten') return <Cards key={a} from={a} />
  if (tab === 'eco') return <EcoPage key={a + b} idx={+a} side={b === 'w' || b === 'b' ? b : undefined} />
  const cur = tab === 'alle' || tab === 'explorer' || tab === 'repertoire' ? tab : 'kurse'
  return <>
    <Head title="Eröffnungen" text={SUB[cur]}><Seg label="Bereich" value={cur} onChange={(v) => go('eroeffnungen' + (v === 'kurse' ? '' : '/' + v))} items={[{ id: 'kurse', title: 'Kurse' }, { id: 'repertoire', title: 'Repertoire' }, { id: 'alle', title: 'Alle' }, { id: 'explorer', title: 'Explorer' }]} /></Head>
    {cur === 'kurse' ? <CourseList /> : cur === 'repertoire' ? <Repertoire /> : cur === 'alle' ? <AllOpenings /> : <ExplorerView key={a} start={a} />}
  </>
}

const SUB = { kurse: 'Komplette Varianten mit Erklärung', repertoire: 'Was du mit Weiß und Schwarz spielst', alle: 'Jede benannte Eröffnung zum Üben', explorer: 'Fortsetzungen mit Zahlen aus echten Partien' }

function CourseCard({ c }: { c: Course }) {
  const s = useStore(), x = standOf(s, c), l = c.lines.find((x) => x.kind === 'haupt') ?? c.lines[0], mine = s.repertoire.includes(c.id)
  return <a className={'ccard ' + x.tone} href={`#/eroeffnungen/kurs/${c.id}`}><Mini fen={l.fens[Math.min(l.fens.length - 1, 8)]} flip={c.side === 'b'} />
    <div><h3>{c.title.replace(/ \([^)]*\)$/, '')}{mine && <Star size={15} className="star" aria-label="In deinem Repertoire" />}</h3><p>{c.short}</p><div className="meta"><i className={'dotc ' + c.side} />{c.side === 'w' ? 'Weiß' : 'Schwarz'}<span>{c.level}</span></div><StandBar x={x} /></div></a>
}
function CourseList() {
  const all = courses(), [g, setG] = useState('Alle'), [side, setSide] = useState<'' | 'w' | 'b'>(''), [q, setQ] = useState(''), [add, setAdd] = useState(false), w = fold(q).split(/\s+/).filter(Boolean)
  const groups = ['Alle', ...new Set(all.map((c) => c.group))], s = useStore(), last = (c: Course) => Math.max(0, ...c.lines.map((l) => s.srs[lineKey(l)]?.last ?? 0)), shown = all.filter((c) => (g === 'Alle' || c.group === g) && (!side || c.side === side) && w.every((x) => fold(`${c.title} ${c.name} ${c.eco} ${c.short}`).includes(x))).sort((a, b) => last(b) - last(a))
  return <>
    <div className="filters wrap find-bar"><label className="search"><Search size={18} /><input type="search" value={q} aria-label="Kurse durchsuchen" placeholder="Kurs suchen" onChange={(e) => setQ(e.target.value)} /></label><Seg label="Farbe" value={side} onChange={setSide} items={[{ id: '', title: 'Alle' }, { id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} /></div>
    <div className="filters">{groups.map((x) => <button key={x} className={'chip' + (g === x ? ' on' : '')} aria-pressed={g === x} onClick={() => setG(x)}>{x}</button>)}</div>
    <div className="cards">{shown.map((c) => <CourseCard key={c.id} c={c} />)}</div>{!shown.length && <p className="muted pad">Dazu gibt es keinen Kurs. Unter „Alle“ stehen weitere Eröffnungen zum Üben.</p>}
    <button className="btn center" onClick={() => setAdd(true)}><Plus size={16} />Eigenen Kurs hinzufügen</button>
    {add && <AddCourse onClose={() => setAdd(false)} />}
  </>
}
/** Eigenes Repertoire: ausgewählte Kurse je Farbe, mit Stand und den Partien, in denen es vorkam. */
function Repertoire() {
  const s = useStore(), all = courses(), mine = all.filter((c) => s.repertoire.includes(c.id)), dueN = mine.reduce((a, c) => a + c.lines.filter((l) => { const x = s.srs[lineKey(l)]; return x && x.due <= Date.now() }).length, 0), next = mine.flatMap((c) => c.lines.filter((l) => !s.srs[lineKey(l)]).map((l) => ({ c, l })))[0], toggle = (id: string) => update((x) => { x.repertoire = x.repertoire.includes(id) ? x.repertoire.filter((y) => y !== id) : [...x.repertoire, id] })
  if (!mine.length) return <><Empty icon={Star} title="Noch kein Repertoire" text="Wähle für jede Farbe ein paar Kurse. Der Tagesplan übt sie bevorzugt, und das Game Review zeigt dir, wo eine Partie davon abwich." /><Section title="Zum Anfangen geeignet"><div className="rows-card">{all.filter((c) => /Einsteiger|Einstieg|Leicht/i.test(c.level)).concat(all).filter((c, i, a) => a.indexOf(c) === i).slice(0, 6).map((c) => <div className="rowx" key={c.id}><i className={'dotc ' + c.side} /><span className="row-t"><b>{c.title}</b><small>{c.short}</small></span><button className="btn" onClick={() => toggle(c.id)}><Plus size={16} />Aufnehmen</button></div>)}</div></Section></>
  return <><div className="banner"><RotateCcw size={20} /><p>{dueN ? `${plural(dueN, 'Variante ist', 'Varianten sind')} zum Wiederholen fällig.` : next ? `Als Nächstes neu: ${next.l.name}.` : 'Alle Varianten sind im Training, nichts ist fällig.'}</p>{dueN ? <a className="btn main" href="#/wiederholen">Wiederholen</a> : !next ? <a className="btn main" href="#/eroeffnungen/karten">Karten üben</a> : next && <a className="btn main" href={`#/eroeffnungen/kurs/${next.c.id}/${next.l.id}`}>Weiterlernen</a>}</div>
    {(['w', 'b'] as const).map((k) => { const l = mine.filter((c) => c.side === k); return <Section key={k} title={k === 'w' ? 'Mit Weiß' : 'Mit Schwarz'}>{l.length ? <div className="rows-card">{l.map((c) => { return <div className="rowx" key={c.id}><a className="row-t" href={`#/eroeffnungen/kurs/${c.id}`}><b>{c.title}</b><StandBar x={standOf(s, c)} /></a><a className="btn" href={`#/eroeffnungen/kurs/${c.id}/gemischt`}><Shuffle size={16} />Üben</a><a className="icon" href={`#/eroeffnungen/praxis/${c.id}`} aria-label={`Praxistest ${c.title}`} title="Praxistest"><Users size={18} /></a><button className="icon" aria-label={`${c.title} aus dem Repertoire nehmen`} title="Aus dem Repertoire nehmen" onClick={() => toggle(c.id)}><X size={18} /></button></div> })}</div> : <p className="muted">Noch kein Kurs für {k === 'w' ? 'Weiß' : 'Schwarz'}. Öffne einen Kurs und tippe auf „Ins Repertoire“.</p>}</Section> })}</>
}

function AddCourse({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState(''), [side, setSide] = useState<'w' | 'b'>('w'), [text, setText] = useState(''), [err, setErr] = useState(''), file = useRef<HTMLInputElement>(null)
  const save = () => {
    const src = text.trimStart().startsWith('---') ? text : `pgn|${side}|${title.trim() || 'Eigener Kurs'}\n${text}`
    try { const c = readCustom(src); if (courses().some((x) => x.id === c.id)) throw new Error('Ein Kurs mit diesem Namen existiert schon'); update((s) => { s.custom.push(src) }); onClose(); go('eroeffnungen/kurs/' + c.id) } catch (e) { setErr((e as Error).message + '.') }
  }
  return <Dialog title="Eigenen Kurs hinzufügen" onClose={onClose}>
    <p>Füge eine PGN-Datei mit Varianten und Kommentaren ein. Jede Variante wird zu einer trainierbaren Linie. Kurse im Rochade-Format funktionieren auch.</p>
    <label className="field"><span>Name</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Zum Beispiel Trompowsky" /></label>
    <div className="field"><span>Du spielst</span><Seg label="Du spielst" value={side} onChange={setSide} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} /></div>
    <label className="field"><span>PGN</span><textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. d4 Nf6 2. Bg5 {Die Trompowsky-Eröffnung.} Ne4 (2... d5 3. Bxf6) 3. Bf4" /></label>
    <input ref={file} type="file" accept=".pgn,.md,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setText(await f.text()); setTitle((t) => t || f.name.replace(/\.\w+$/, '')) } }} />
    {err && <p className="error" role="alert">{err}</p>}
    <div className="actions"><button className="btn main" disabled={!text.trim()} onClick={save}>Kurs speichern</button><button className="btn" onClick={() => file.current?.click()}>Datei auswählen</button></div>
  </Dialog>
}

const STEPS = ['Neu', 'Angefangen', 'Geübt', 'Geschafft']
function CoursePage({ id, start }: { id: string; start: string }) {
  const c = courses().find((x) => x.id === id)
  if (!c) return <Head title="Kurs nicht gefunden"><a className="btn" href="#/eroeffnungen">Zu den Kursen</a></Head>
  return <CourseView course={c} start={start} />
}

function CourseView({ course: c, start = '', extra }: { course: Course; start?: string; extra?: React.ReactNode }) {
  const s = useStore(), [line, setLine] = useState(c.lines.find((l) => l.id === start) ?? c.lines[0]), [shown, setShown] = useState(line), [mode, setMode] = useState<Mode>('ansehen'), [mixed, setMixed] = useState(start === 'gemischt'), [open, setOpen] = useState(c.lines.some((l) => l.id === start) ? 1 : 0)
  const pick = (l: typeof line) => { setMixed(false); setLine(l); setShown(l); setOpen((n) => n + 1) }
  const [tab, setTab] = useState<'linien' | 'ideen'>('linien'), ends = useData<Judged>('urteile')?.lines, KINDS = [['haupt', 'Hauptvarianten'], ['neben', 'Nebenvarianten'], ['falle', 'Fallen']] as const, study = !!(c.overview || c.ideasWhite.length)
  const i = c.lines.findIndex((l) => l.id === shown.id), nx = c.lines[i + 1], mine = s.repertoire.includes(c.id)
  return <>
    <Head title={c.title} text={c.short}>{extra}{!extra && <button className={'btn snug' + (mine ? ' on' : '')} aria-label={mine ? 'Im Repertoire' : 'Ins Repertoire'} aria-pressed={mine} onClick={() => update((x) => { x.repertoire = mine ? x.repertoire.filter((y) => y !== c.id) : [...x.repertoire, c.id] })}><Star size={18} /><span className="wide-n">{mine ? 'Im Repertoire' : 'Ins Repertoire'}</span></button>}
      {c.custom && <button className="btn quiet" onClick={async () => { if (await ask(`Kurs „${c.title}“ löschen?`, 'Kurs löschen')) { update((st) => { st.repertoire = st.repertoire.filter((y) => y !== c.id); st.custom = st.custom.filter((x) => { try { return readCustom(x).id !== c.id } catch { return true } }) }); go('eroeffnungen') } }}><Trash2 size={16} />Löschen</button>}</Head>
    {mixed ? <MixedTrainer course={c} onExit={() => setMixed(false)} /> : <Trainer course={c} line={line} mode={mode} open={open} onMode={(m) => { setLine(shown); setMode(m); toTop() }} onLine={(l) => setShown(l)} next={mode !== 'ansehen' && nx ? { title: 'Nächste Variante', run: () => pick(nx) } : undefined} />}
    {!extra && !mixed && <div className="quad">{([
      [Shuffle, 'Gemischt trainieren', 'Der Gegner wechselt die Varianten', () => { setMixed(true); toTop() }], [Users, 'Praxistest', 'Gegenzüge aus echten Partien', () => go(`eroeffnungen/praxis/${c.id}`)],
      [Layers, 'Eröffnungskarten', 'Einzelne Stellungen, ein Zug', () => go(`eroeffnungen/karten/${c.id}`)], [Swords, 'Gegen Bot ausspielen', 'Ab dieser Eröffnung weiterspielen', () => go(`spielen/eroeffnung/${c.id}/${shown.id}`)], [GitBranch, 'Alles als Zugbaum', 'Mit Stockfish durchsehen', () => go(`analyse/kurs/${c.id}`)],
    ] as const).map(([I, t, x, f]) => <button className="ecard plain" key={t} onClick={f}><I size={20} /><span className="row-t"><b>{t}</b><small>{x}</small></span></button>)}</div>}
    {study && <Seg label="Kursinhalt" value={tab} onChange={setTab} items={[{ id: 'linien', title: plural(c.lines.length, 'Variante', 'Varianten') }, { id: 'ideen', title: 'Ideen und Pläne' }]} />}
    {tab === 'linien' && <div className="panel cstand"><StandBar x={standOf(s, c)} /><p className="muted small">Eine Variante ist geschafft, wenn du sie einmal fehlerfrei und ohne Tipp gespielt hast, beim Üben oder beim Prüfen.</p></div>}
    {tab === 'linien' && KINDS.map(([k, title]) => { const l = c.lines.filter((x) => x.kind === k); return l.length > 0 && <Section key={k} title={title}><div className="line-list">{l.map((l) => {
      const card = s.srs[lineKey(l)], step = stepOf(s, l), v = ends?.[`${c.id}/${l.id}`], level = card ? `, Wiederholung Stufe ${card.box} von 6` : ''
      return <button key={l.id} className={!mixed && shown.id === l.id ? 'on' : ''} onClick={() => { pick(l); toTop(true) }}>
        <b>{l.name}</b><small>{l.summary ? <Txt>{l.summary}</Txt> : plural(l.sans.length, 'Halbzug', 'Halbzüge')}</small>
        <span className="line-foot"><span className={'pips ' + TONES[step]} title={STEPS[step] + level}>{step === 3 ? <Done /> : [1, 2, 3].map((n) => <i key={n} className={step >= n ? 'on' : ''} />)}<small>{card && card.box >= MASTERED_BOX ? 'Beherrscht' : STEPS[step]}</small></span>{v !== undefined && <small className="end" title={`Stockfish am Ende der Variante: ${fmtPawns(v)}`}>{endText(v, c.side)}<b>{fmtPawns(v)}</b></small>}</span>
      </button>
    })}</div></Section> })}
    {study && tab === 'ideen' && <section className="ideas">
      {c.overview && <div className="panel"><h2>Worum es geht</h2><p><Txt>{c.overview}</Txt></p></div>}
      <div className="two">{([[c.side === 'w' ? c.ideasWhite : c.ideasBlack, 'Deine Ideen'], [c.side === 'w' ? c.ideasBlack : c.ideasWhite, 'Ideen des Gegners'], [c.plans, 'Nach der Eröffnung'], [c.mistakes, 'Typische Fehler']] as const).map(([list, title]) => list.length > 0 && <div className="panel" key={title}><h3>{title}</h3><ul>{list.map((x) => <li key={x}><Txt>{x}</Txt></li>)}</ul></div>)}</div>
    </section>}
  </>
}

function EcoPage({ idx, side }: { idx: number; side?: 'w' | 'b' }) {
  const eco = useData<Eco>('eco'), c = useMemo(() => (eco?.openings[idx] ? courseFromEco(eco, idx, side) : null), [eco, idx, side])
  if (eco === undefined) return <div className="loading">Lädt …</div>
  if (!c) return <Head title="Eröffnung nicht gefunden"><a className="btn" href="#/eroeffnungen/alle">Zur Liste</a></Head>
  return <CourseView course={{ ...c, short: [c.eco, germanOf(c.name)].filter(Boolean).join(', ') }} extra={<Seg label="Du spielst" value={c.side} onChange={(v) => go(`eroeffnungen/eco/${idx}/${v}`)} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} />} />
}

function AllOpenings() {
  const eco = useData<Eco>('eco'), [q, setQ] = useState(''), [code, setCode] = useState(''), [max, setMax] = useState(60), dq = useDeferredValue(q)
  const hits = useMemo(() => (eco ? searchOpenings(eco, dq, code) : []), [eco, dq, code]), full = courses(), s = useStore()
  // Nur begonnene Einträge bekommen einen Stand, je Farbe wird der weitere gezeigt.
  const begun = useMemo(() => { const m = new Map<number, Stand>(); if (eco) for (const id of new Set(Object.keys(s.lines).map((k) => /^line:eco-(\d+)-([wb])\//.exec(k)?.slice(1).join()))) { if (!id) continue; const [i, side] = id.split(','); if (!eco.openings[+i]) continue; const x = standOf(s, courseFromEco(eco, +i, side as 'w' | 'b')); if (x.value > (m.get(+i)?.value ?? 0)) m.set(+i, x) } return m }, [eco, s.savedAt, s.lines])
  if (eco === null) return <p className="error">Die Eröffnungsliste konnte nicht geladen werden.</p>
  return <>
    <div className="filters"><label className="search"><Search size={18} /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setMax(60) }} placeholder="Name oder ECO-Code, zum Beispiel Benko oder B12" aria-label="Eröffnung suchen" /></label>
      {['', 'A', 'B', 'C', 'D', 'E'].map((x) => <button key={x} className={'chip' + (code === x ? ' on' : '')} aria-pressed={code === x} onClick={() => { setCode(x); setMax(60) }}>{x || 'Alle'}</button>)}<span className="muted push" aria-live="polite">{plural(hits.length, 'Eröffnung', 'Eröffnungen')}</span></div>
    <div className="eco-list">{hits.slice(0, max).map((i) => {
      const [e, n, m] = eco!.openings[i], c = full.find((x) => x.name === n), st = c ? standOf(s, c) : begun.get(i)
      return <a key={i} href={c ? `#/eroeffnungen/kurs/${c.id}` : `#/eroeffnungen/eco/${i}`}><span className="eco">{e}</span><span><b>{n}</b><small>{m.split(' ').slice(0, 14).map((x, k) => <span key={k}>{k % 2 ? ' ' : ` ${k / 2 + 1}. `}<San san={x} /></span>)}{m.split(' ').length > 14 && ' …'}</small></span>{c && <em className="tag">Kurs</em>}{st && st.tone !== 'neu' && <StandDot x={st} />}<ChevronRight size={16} /></a>
    })}</div>
    {hits.length > max && <button className="btn center" onClick={() => setMax(max + 120)}>Mehr anzeigen</button>}
    {eco && !hits.length && <p className="muted pad">Dazu gibt es keinen Eintrag. Versuche den englischen Namen oder den ECO-Code.</p>}
  </>
}

function ExplorerView({ start }: { start: string }) {
  const eco = useData<Eco>('eco'), ex = useData<Explorer>('explorer'), s = useStore()
  const tree = useRef<GameTree>(null as unknown as GameTree)
  if (!tree.current) { try { tree.current = GameTree.fromMoves(start ? start.split(',') : []) } catch { tree.current = new GameTree() } }
  const [node, setNode] = useState(() => tree.current.mainline().at(-1) ?? tree.current.root), [flip, setFlip] = useState(false), [eng, setEng] = useState(true)
  const an = useAnalysis(node.fen, eng, { multipv: s.settings.lines }), path = tree.current.path(node), name = openingAt(eco, [tree.current.root.fen, ...path.map((n) => n.fen)])
  const here = epd(node.fen), stats = ex?.positions[here], total = stats?.reduce((a, x) => a + x[1] + x[2] + x[3], 0) ?? 0
  const named = useMemo(() => {
    if (!eco) return []
    const c = new Chess(node.fen)
    return c.moves({ verbose: true }).flatMap((m) => { const p = eco.positions[epd(m.after)]; return p ? [{ san: m.san, uci: m.from + m.to + (m.promotion ?? ''), lines: p[0], name: p[1] >= 0 ? eco.openings[p[1]][1] : '' }] : [] }).sort((a, b) => b.lines - a.lines)
  }, [eco, node.fen])
  const rows = [...(stats ?? []).map(([san, w, d, b]) => ({ san, n: w + d + b, w, d, b, book: named.find((x) => x.san === san) })), ...named.filter((x) => !stats?.some((y) => y[0] === x.san)).map((x) => ({ san: x.san, n: 0, w: 0, d: 0, b: 0, book: x }))].sort((a, b) => b.n - a.n || (b.book?.lines ?? 0) - (a.book?.lines ?? 0))
  const add = (m: string | { from: string; to: string; promotion?: string }) => { const n = tree.current.add(node, m); if (n) { moveSound(n.san); setNode(n) } }
  const best = an.lines[0]?.pv[0], arrows: Arrow[] = eng && best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'best' }] : []
  const main = node.children[0]
  return <div className="play-grid">
    <div className="board-col with-eval">
      {eng && <EvalBar score={finalScore(node.fen) ?? an.lines[0]} flip={flip} />}
      <Board fen={node.fen} flip={flip} movable="both" onMove={add} last={node.uci || undefined} arrows={arrows} />
      <div className="under"><span className="turn"><i className={node.fen.split(' ')[1]} />{node.fen.split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz'}<span className="wide-n">am Zug</span></span>
        <Nav onFirst={() => setNode(tree.current.root)} onPrev={() => node.parent && setNode(node.parent)} onNext={() => main && setNode(main)} onLast={() => { let n = node; while (n.children[0]) n = n.children[0]; setNode(n) }} />
        <button className="icon" aria-label="Brett drehen" title="Brett drehen" onClick={() => setFlip(!flip)}><FlipVertical2 size={18} /></button></div>
    </div>
    <section className="panel" aria-label="Eröffnungsexplorer">
      <div className="line-title"><h2>{name ? germanOf(name.name) ?? name.name : 'Grundstellung'}</h2>{name && <span className="tag">{name.eco}</span>}{name && germanOf(name.name) && <small className="en">{name.name}</small>}</div>
      {name && <a className="btn quiet left" href={`#/eroeffnungen/eco/${name.idx}`}>Diese Eröffnung trainieren</a>}
      <div className="xtable" role="table" aria-label="Fortsetzungen">
        <div role="row" className="xh"><span role="columnheader">Zug</span><span role="columnheader">{stats ? 'Partien' : 'Varianten'}</span><span role="columnheader">{stats ? 'Weiß · Remis · Schwarz' : 'Name'}</span></div>
        {rows.slice(0, 14).map((r) => <button role="row" key={r.san} onClick={() => add(r.san)}><b role="cell"><San san={r.san} /></b>
          <span role="cell">{r.n ? <>{Math.round((r.n / total) * 100)} %<small>{r.n.toLocaleString('de-DE')}</small></> : r.book?.lines}</span>
          <span role="cell">{r.n > 0 && <span className="wdl" aria-label={`Weiß ${Math.round((r.w / r.n) * 100)} %, Remis ${Math.round((r.d / r.n) * 100)} %, Schwarz ${Math.round((r.b / r.n) * 100)} %`}>{([['w', r.w], ['d', r.d], ['b', r.b]] as const).map(([k, v]) => <i key={k} className={k} style={{ flexGrow: v }}>{v / r.n > 0.14 && Math.round((v / r.n) * 100)}</i>)}</span>}{r.book?.name && <small className="nm">{r.book.name}</small>}</span></button>)}
        {eco && !rows.length && <p className="muted pad">Ab hier kennt die Datenbank keine Fortsetzung mehr. Die Engine rechnet weiter.</p>}
      </div>
      {ex && <p className="muted small">{stats ? `${total.toLocaleString('de-DE')} Partien in dieser Stellung. ` : ''}{ex.source}</p>}
      {ex === null && <p className="muted small">Gezählt werden benannte Varianten aus der Eröffnungsliste. Partiestatistiken sind nicht installiert.</p>}
      <EngineLines fen={node.fen} an={an} on={eng} onToggle={() => setEng(!eng)} onMove={(u) => add({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })} />
      <TreeView tree={tree.current} at={node} onPick={setNode} />
      <div className="actions"><button className="btn" onClick={() => go('analyse/zuege/' + path.map((n) => n.uci).join(','))}><Compass size={16} />In der Analyse öffnen</button></div>
    </section>
  </div>
}
