import { pieceUrl } from '../web.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, validateFen } from 'chess.js'
import { ArrowUpToLine, Check, Copy, Eraser, FlipVertical2, FolderOpen, GraduationCap, LayoutGrid, Library, MessageSquareText, Save, ScanEye, ScrollText, ShieldAlert, Swords, Trash2, Upload } from '../components/icons.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { Dialog, EvalBar, Head, Nav, San, Seg, TreeView, useAnalysis } from '../components/common.tsx'
import { ask } from '../components/Ask.tsx'
import { control, factsOf } from '../chess/facts.ts'
import { fmtScore } from '../chess/classify.ts'
import { pvToSan } from '../chess/uci.ts'
import { EngineLines } from '../components/EngineLines.tsx'
import { foeOf } from '../content/bots.ts'
import { finalScore, GameTree, passFen, START_FEN, type Node } from '../chess/tree.ts'
import { NAG_TEXT, parsePgn, toPgn, type PgnGame } from '../chess/pgn.ts'
import type { GameReview } from '../chess/review.ts'
import { reviewMoves } from '../chess/rate.ts'
import { badgeOf, Graph, JobBar, MoveCard, MoveDialog, Summary, verdictSound } from '../components/Verdict.tsx'
import { analyseGame, reviewOf, useJob } from '../state/analysis.ts'
import { courseTree } from '../chess/praxis.ts'
import { courses, openingAt, useData, type Eco } from '../data.ts'
import { germanName } from '../chess/names.ts'
import { keyOf, MASTERS, resultOf } from '../content/masters.ts'
import { saveStudy, update, useStore, running } from '../state/store.ts'
import { go, moveSound, toTop, useKeys, useTraining } from '../ui.ts'

interface Start { tree: GameTree; headers: Record<string, string>; result: string; gameId?: string; study?: { id: string; name: string }; flip?: boolean; course?: string; error?: string }
function open(route: string[], { games, studies }: ReturnType<typeof useStore>): Start {
  const base: Start = { tree: new GameTree(), headers: {}, result: '*' }, [, kind, a] = route
  try {
    if (kind === 'zuege' && a) return { ...base, tree: GameTree.fromMoves(a.split(',')) }
    if (kind === 'fen' && a) return { ...base, tree: new GameTree(new Chess(route.slice(2).join('/')).fen()) }
    const st = kind === 'studie' && studies.find((x) => x.id === a)
    if (st) { const g = parsePgn(st.pgn)[0]; return { tree: g.tree, headers: g.headers, result: g.result, study: { id: st.id, name: st.name } } }
    const co = kind === 'kurs' && courses().find((x) => x.id === a)
    if (co) return { ...base, tree: courseTree(co), headers: { Event: co.title }, flip: co.side === 'b', course: co.title }
    const m = kind === 'meister' && MASTERS.find((x) => x.id === a)
    if (m) { const c = new Chess(), tree = GameTree.fromMoves(m.moves.split(' ').map((x) => { const v = c.move(x); return v.from + v.to + (v.promotion ?? '') })); let n = tree.root; while (n.children[0]) { n = n.children[0]; const t = m.notes[keyOf(n.ply - 1)]; if (t) n.comment = t } return { tree, headers: { White: m.white, Black: m.black, Site: m.place, Date: `${m.year}.??.??` }, result: resultOf(m), flip: m.hero === 'b' } }
    if (kind === 'partie') { const g = games.find((x) => x.id === a); if (g) return { tree: GameTree.fromMoves(g.moves, g.fen), headers: { White: g.mode === 'zwei' ? 'Weiß' : g.color === 'w' ? 'Du' : foeOf(g).name, Black: g.mode === 'zwei' ? 'Schwarz' : g.color === 'b' ? 'Du' : foeOf(g).name, Date: new Date(g.date).toISOString().slice(0, 10).replace(/-/g, '.') }, result: g.result, gameId: g.id, flip: g.color === 'b' } }
  } catch { return { ...base, error: 'Diese Stellung lässt sich nicht öffnen.' } }
  return base
}

export default function Analyse({ route }: { route: string[] }) {
  useTraining('analyse')
  const s = useStore(), key = route.join('/'), start = useMemo(() => open(route, s), [key]), [doc, setDoc] = useState<{ n: number; s: Start } | null>(null)
  useEffect(() => setDoc(null), [key])
  const cur = doc?.s ?? start
  return <Desk key={key + (doc?.n ?? '')} start={cur} load={(x) => setDoc((d) => ({ n: (d?.n ?? 0) + 1, s: x }))} />
}

/** Ungespeicherte Analyse, damit ein beendetes Programm nichts verwirft. */
const DRAFT = 'rochade-analyse'
const readDraft = (): Start | null => { try { const g = parsePgn(localStorage.getItem(DRAFT) ?? '')[0]; return g?.tree.root.children.length ? { tree: g.tree, headers: g.headers, result: g.result } : null } catch { return null } }

function Desk({ start, load }: { start: Start; load: (s: Start) => void }) {
  const s = useStore(), eco = useData<Eco>('eco'), tree = start.tree
  const [node, setNode] = useState<Node>(() => (start.gameId || start.course ? tree.root : tree.mainline().at(-1) ?? tree.root)), [flip, setFlip] = useState(!!start.flip), [eng, setEng] = useState(true), [setup, setSetup] = useState(false), [imp, setImp] = useState(false)
  const [own, setOwn] = useState<GameReview | null>(null), [own100, setProg] = useState<number | null>(null), [cut, setCut] = useState(false), [win, setWin] = useState(false), stepped = useRef(false), job = useJob(), [err, setErr] = useState(start.error ?? ''), [copied, setCopied] = useState(''), ac = useRef<AbortController | null>(null), [, bump] = useState(0), [threat, setThreat] = useState(false), [read, setRead] = useState(false), [note, setNote] = useState(false), [keep, setKeep] = useState(false), [shelf, setShelf] = useState(false), [study, setStudy] = useState(start.study)
  const saved = start.gameId && !cut ? s.games.find((x) => x.id === start.gameId) : undefined, mine = job && job.id === saved?.id ? job : null, prog = mine && !mine.error ? mine.part : own100
  const pass = threat ? passFen(node.fen) : null, danger = useAnalysis(pass ?? node.fen, !!pass && prog === null, { depth: 18 }), an = useAnalysis(node.fen, eng && prog === null && !pass, { multipv: s.settings.lines, depth: 26 }), main = tree.mainline(), mainFens = [tree.root.fen, ...main.map((n) => n.fen)], path = tree.path(node), name = openingAt(eco, [tree.root.fen, ...path.map((n) => n.fen)])
  const rev = prog !== null ? null : saved ? reviewOf(saved) : own, mi = main.indexOf(node), r = rev && mi >= 0 ? rev.moves[mi] : null
  const add = (m: string | { from: string; to: string; promotion?: string }) => { const n = tree.add(node, m); if (n) { moveSound(n.san); setNode(n) } }
  const analyse = async () => {
    if (!main.length) return
    if (saved) return void analyseGame(saved.id, true)
    ac.current?.abort(); const c = (ac.current = new AbortController()); setErr(''); setProg(0); setOwn(null)
    try { const out = await reviewMoves(mainFens, main.map((n) => n.uci), setProg, c.signal); if (out) setOwn(out) } catch (e) { if (!c.signal.aborted) setErr((e as Error).message) } finally { if (ac.current === c) setProg(null) }
  }
  useEffect(() => { if (saved) void analyseGame(saved.id); return () => ac.current?.abort() }, [])
  // Beim Blättern in einer bewerteten Partie klingen nur die auffälligen Züge.
  useEffect(() => { if (stepped.current) verdictSound(r) }, [node])
  // Eigene Analysen laufend zwischenspeichern. Partien, Kurse und unveränderte Stellungen stehen schon anderswo.
  const [draft, setDraft] = useState(() => (!main.length && !start.gameId ? readDraft() : null))
  useEffect(() => { if (start.gameId || start.course || start.study || !main.length) return; try { localStorage.setItem(DRAFT, toPgn(tree, start.headers, start.result)) } catch { /* Seitenspeicher voll */ } setDraft(null) })
  const pick = (n: Node) => { stepped.current = true; setNode(n) }
  const open = (n: Node) => { pick(n); if (rev && main.includes(n) && matchMedia('(max-width: 820px)').matches) setWin(true) }
  const copy = (what: string, text: string) => { void navigator.clipboard.writeText(text).then(() => { setCopied(what); setTimeout(() => setCopied(''), 1500) }).catch(() => setErr('Die Zwischenablage ist nicht verfügbar.')) }
  const playOn = async () => { if (running(s) && !(await ask('Es läuft noch eine Partie. Soll sie verworfen werden?', 'Verwerfen'))) return; update((x) => { x.live = null }); go('spielen/stellung/' + node.fen) }
  const tint = useMemo(() => (read ? control(node.fen) : undefined), [read, node.fen]), facts = useMemo(() => (read ? factsOf(node.fen) : []), [read, node.fen])
  useKeys({ x: () => setThreat(!threat), k: () => setRead(!read), f: () => setFlip(!flip) })
  if (setup) return <SetupBoard fen={node.fen} onCancel={() => setSetup(false)} onDone={(fen) => load({ tree: new GameTree(fen), headers: {}, result: '*', flip })} />
  const best = an.lines[0]?.pv[0], names = { w: start.headers.White && start.headers.White !== '?' ? start.headers.White : 'Weiß', b: start.headers.Black && start.headers.Black !== '?' ? start.headers.Black : 'Schwarz' }
  const arrows: Arrow[] = [...(pass && danger.lines[0] ? [{ from: danger.lines[0].pv[0].slice(0, 2), to: danger.lines[0].pv[0].slice(2, 4), tone: 'bad' as const }] : []), ...(eng && best && !pass ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'best' as const }] : [])]
  const marks = rev ? Object.fromEntries(rev.moves.map((m, i) => [main[i].id, m.verdict])) : {}
  const summary = rev && <Summary rev={rev} names={names} me={saved && saved.mode !== 'zwei' ? saved.color : undefined} onPick={(i) => pick(main[i])} />
  return <>
    <Head title="Analyse" text={study ? study.name : start.course ? start.course : start.headers.White && start.headers.White !== '?' ? `${start.headers.White} gegen ${start.headers.Black}` : 'Stockfish rechnet auf deinem Gerät'} deck><button className="btn" onClick={() => { setSetup(true); toTop() }}><LayoutGrid size={18} /><span className="wide-n">Stellung aufbauen</span><span className="only-n">Aufbauen</span></button><button className="btn" onClick={() => setImp(true)}><Upload size={18} /><span className="wide-n">Importieren</span><span className="only-n">Import</span></button><a className="btn" href="#/partien"><ScrollText size={18} /><span className="wide-n">Aus dem Archiv</span><span className="only-n">Archiv</span></a><button className="btn" onClick={() => setShelf(true)}><Library size={18} /><span className="wide-n">Gespeichert</span><span className="only-n">Ablage</span></button><button className="btn quiet" onClick={() => load({ tree: new GameTree(), headers: {}, result: '*' })}><Eraser size={18} /><span className="wide-n">Leeres Brett</span><span className="only-n">Leeren</span></button></Head>
    <div className="play-grid">
      <div className="board-col with-eval"><EvalBar score={prog === null && !pass ? finalScore(node.fen) ?? an.lines[0] ?? r?.after : undefined} flip={flip} /><Board fen={node.fen} flip={flip} movable="both" onMove={add} last={node.uci || undefined} arrows={arrows} tint={tint} badge={r ? badgeOf(r) : undefined} />
        <div className="under"><span className="turn"><i className={node.fen.split(' ')[1]} /><span className="wide-n">{node.fen.split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz'} am Zug</span></span><Nav onFirst={() => pick(tree.root)} onPrev={() => node.parent && pick(node.parent)} onNext={() => node.children[0] && pick(node.children[0])} onLast={() => { let n = node; while (n.children[0]) n = n.children[0]; pick(n) }} /><button className={'icon' + (threat ? ' on' : '')} aria-pressed={threat} aria-label="Drohung zeigen" title="Was droht der Gegner? (X)" onClick={() => setThreat(!threat)}><ShieldAlert size={18} /></button><button className={'icon' + (read ? ' on' : '')} aria-pressed={read} aria-label="Stellung lesen" title="Stellung lesen: Feldkontrolle und Merkmale (K)" onClick={() => setRead(!read)}><ScanEye size={18} /></button><button className="icon" aria-label="Brett drehen" title="Brett drehen (F)" onClick={() => setFlip(!flip)}><FlipVertical2 size={18} /></button></div></div>
      <section className="panel" aria-label="Analyse">
        <div className="line-title"><h2>{name ? germanName(name.name) : tree.root.fen === START_FEN ? 'Grundstellung' : 'Eigene Stellung'}</h2>{name && <span className="tag">{name.eco}</span>}{name && germanName(name.name) !== name.name && <small className="en">{name.name}</small>}</div>
        {draft && !main.length && <div className="banner"><p>Deine letzte Analyse ist noch da.</p><button className="btn" onClick={() => load(draft)}>Fortsetzen</button></div>}
        {err && <p className="error" role="alert">{err}</p>}
        {threat && <p className="threat" aria-live="polite"><ShieldAlert size={18} />{!pass ? 'Im Schach oder nach dem Ende der Partie gibt es keine Drohung.' : danger.lines[0] ? <span>Ohne Antwort käme <San san={pvToSan(pass, danger.lines[0].pv, 1)[0]} />, Bewertung dann {fmtScore(danger.lines[0])}.</span> : 'Die Drohung wird gesucht.'}</p>}
        {read && <div className="reading"><h3>Stellung lesen</h3><p className="legend"><span><i className="w" />Weiß wirkt stärker</span><span><i className="b" />Schwarz wirkt stärker</span><span><i className="n" />Umkämpft</span></p><ul className="clues">{facts.map((f) => <li key={f.text} className={f.side ?? ''}>{f.text}</li>)}</ul></div>}
        <EngineLines paused={!!pass} fen={node.fen} an={an} on={eng} onToggle={() => setEng(!eng)} onMove={(u) => add({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })} />
        {(prog !== null || mine?.error) && <JobBar job={mine ?? { id: '', part: prog ?? 0 }} onRetry={analyse} />}
        {rev && <Graph rev={rev} at={mi} onPick={(i) => pick(main[i])} />}
        {r && <MoveCard fen={mainFens[mi]} r={r} onBest={() => { const n = tree.add(node.parent!, r.bestSan!); if (n) setNode(n) }} />}
        {node === tree.root && summary}
        <TreeView tree={tree} at={node} onPick={open} marks={marks} />
        {node.parent && <div className="tools-row"><button className={'btn small' + (note ? ' on' : '')} aria-expanded={note} onClick={() => setNote(!note)}><MessageSquareText size={15} />{node.comment ? 'Kommentar ändern' : 'Kommentar'}</button><div className="nags" role="group" aria-label="Zeichen für diesen Zug">{[1, 2, 3, 4, 5, 6].map((k) => <button key={k} aria-pressed={node.nag === k} className={node.nag === k ? 'on' : ''} title={NAG_NAME[k]} onClick={() => { tree.mark(node, k); bump((x) => x + 1) }}>{NAG_TEXT[k]}</button>)}</div>{!main.includes(node) && <button className="btn small" onClick={() => { tree.promote(node); setOwn(null); setCut(true); bump((x) => x + 1) }}><ArrowUpToLine size={15} />Zur Hauptvariante</button>}</div>}
        {note && node.parent && <textarea key={node.id} className="comment" rows={3} autoFocus maxLength={600} aria-label="Kommentar zu diesem Zug" placeholder="Was war deine Idee?" defaultValue={node.comment ?? ''} onChange={(e) => { node.comment = e.target.value.replace(/[{}]/g, '').trim() || undefined; bump((x) => x + 1) }} />}
        <div className="actions">{saved && <a className="btn main" href={`#/review/${saved.id}`}><GraduationCap size={16} />Game Review</a>}<button className={saved ? 'btn' : 'btn main'} disabled={!main.length || prog !== null} onClick={analyse}>{rev || saved ? 'Erneut analysieren' : 'Ganze Partie analysieren'}</button>
          <button className="btn" onClick={() => setKeep(true)}><Save size={16} />{study ? 'Sichern' : 'Speichern'}</button><button className="btn" onClick={() => void playOn()}><Swords size={16} />Ab hier spielen</button>
          <button className="btn quiet" onClick={() => copy('pgn', toPgn(tree, start.headers, start.result))}>{copied === 'pgn' ? <Check size={16} /> : <Copy size={16} />}PGN</button><button className="btn quiet" onClick={() => copy('fen', node.fen)}>{copied === 'fen' ? <Check size={16} /> : <Copy size={16} />}FEN</button>
          {node.parent && <button className="btn quiet" onClick={() => { const p = node.parent!; tree.remove(node); setOwn(null); setCut(true); setNode(p); bump((x) => x + 1) }}><Trash2 size={16} />Ab hier löschen</button>}</div>
        {node !== tree.root && summary}
      </section>
    </div>
    {win && rev && mi >= 0 && <MoveDialog review={rev} fens={mainFens} ply={mi} flip={flip} onPly={(i) => setNode(main[i])} onClose={() => setWin(false)} />}
    {shelf && <Studies onClose={() => setShelf(false)} />}
    {keep && <SaveStudy name={study?.name ?? start.course ?? (start.headers.White && start.headers.White !== '?' ? `${start.headers.White} – ${start.headers.Black}` : name ? germanName(name.name) : 'Meine Analyse')} known={!!study} onClose={() => setKeep(false)} onSave={(n, fresh) => { let id: string | null = null; update((x) => { id = saveStudy(x, { id: fresh ? undefined : study?.id, name: n, pgn: toPgn(tree, start.headers, start.result) }) }); if (id) { setStudy({ id, name: n }); setKeep(false) } return !!id }} />}
    {imp && <Import onClose={() => setImp(false)} onLoad={(x) => { setImp(false); load(x) }} />}
  </>
}

const NAG_NAME: Record<number, string> = { 1: 'Guter Zug', 2: 'Fehler', 3: 'Glänzender Zug', 4: 'Grober Fehler', 5: 'Interessant', 6: 'Zweifelhaft' }
function SaveStudy({ name, known, onSave, onClose }: { name: string; known: boolean; onSave: (name: string, fresh: boolean) => boolean; onClose: () => void }) {
  const [n, setN] = useState(name), [full, setFull] = useState(false), put = (fresh: boolean) => setFull(!onSave(n, fresh))
  return <Dialog title="Analyse speichern" onClose={onClose}><form className="stack" onSubmit={(e) => { e.preventDefault(); put(false) }}><label className="field"><span>Name</span><input data-first value={n} maxLength={80} onChange={(e) => setN(e.target.value)} /></label><p className="muted small">Gespeichert werden alle Züge mit Varianten, Zeichen und Kommentaren.</p>{full && <p className="error" role="alert">Der Platz für Analysen ist voll. Lösche unter „Gespeichert“ eine ältere.</p>}
    <div className="actions"><button className="btn main" type="submit"><Save size={16} />{known ? 'Überschreiben' : 'Speichern'}</button>{known && <button className="btn" type="button" onClick={() => put(true)}>Als neue Analyse</button>}</div></form></Dialog>
}
function Studies({ onClose }: { onClose: () => void }) {
  const s = useStore()
  return <Dialog title="Gespeicherte Analysen" onClose={onClose}>{s.studies.length ? <div className="stack studies">{s.studies.map((x) => <div key={x.id}><button className="rowx" onClick={() => { onClose(); go('analyse/studie/' + x.id) }}><span className="row-t"><b>{x.name}</b><small>{new Date(x.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}</small></span></button><button className="icon" aria-label={`${x.name} löschen`} onClick={() => void ask(`„${x.name}“ endgültig löschen?`, 'Löschen').then((y) => { if (y) update((z) => { z.studies = z.studies.filter((q) => q.id !== x.id) }) })}><Trash2 size={17} /></button></div>)}</div> : <p className="muted">Noch nichts gespeichert. Spiele Züge auf dem Brett und tippe auf „Speichern“.</p>}</Dialog>
}

function Import({ onClose, onLoad }: { onClose: () => void; onLoad: (s: Start) => void }) {
  const [text, setText] = useState(''), [err, setErr] = useState(''), [list, setList] = useState<PgnGame[]>([]), file = useRef<HTMLInputElement>(null)
  const use = (g: PgnGame) => onLoad({ tree: g.tree, headers: g.headers, result: g.result })
  const read = (t: string) => {
    setErr(''); setList([])
    if (validateFen(t.trim()).ok) return onLoad({ tree: new GameTree(t.trim()), headers: {}, result: '*' })
    try { const g = parsePgn(t).filter((x) => x.tree.root.children.length || x.headers.FEN); if (!g.length) throw new Error('Kein gültiges PGN oder FEN erkannt'); if (g.length === 1) use(g[0]); else setList(g) } catch (e) { setErr((e as Error).message + '.') }
  }
  return <Dialog title="Partie oder Stellung importieren" onClose={onClose}>
    <label className="field"><span>PGN oder FEN</span><textarea data-first rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 …" /></label>
    <input ref={file} type="file" accept=".pgn,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const t = await f.text(); setText(t.slice(0, 200000)); read(t) } }} />
    {err && <p className="error" role="alert">{err}</p>}
    {list.length > 0 && <div className="eco-list pick">{list.slice(0, 200).map((g, i) => <button key={i} onClick={() => use(g)}><span className="eco">{g.result}</span><span><b>{g.headers.White ?? '?'} – {g.headers.Black ?? '?'}</b><small>{[g.headers.Event, g.headers.Date].filter(Boolean).join(', ')}</small></span></button>)}</div>}
    <div className="actions"><button className="btn main" disabled={!text.trim()} onClick={() => read(text)}>Öffnen</button><button className="btn" onClick={() => file.current?.click()}><FolderOpen size={16} />Datei auswählen</button></div>
  </Dialog>
}

const PIECES = ['K', 'Q', 'R', 'B', 'N', 'P']
function SetupBoard({ fen, onDone, onCancel }: { fen: string; onDone: (fen: string) => void; onCancel: () => void }) {
  const { settings: st } = useStore()
  const parse = (f: string) => { const m: Record<string, string> = {}; f.split(' ')[0].split('/').forEach((row, r) => { let x = 0; for (const ch of row) if (/\d/.test(ch)) x += +ch; else m['abcdefgh'[x++] + (8 - r)] = ch }); return m }
  const [map, setMap] = useState(() => parse(fen)), [tool, setTool] = useState<string>('P'), [turn, setTurn] = useState<'w' | 'b'>(fen.split(' ')[1] as 'w' | 'b'), [cas, setCas] = useState(fen.split(' ')[2]), [flip, setFlip] = useState(false)
  const rows = [8, 7, 6, 5, 4, 3, 2, 1].map((r) => { let o = '', e = 0; for (const f of 'abcdefgh') { const p = map[f + r]; if (p) { o += (e || '') + p; e = 0 } else e++ } return o + (e || '') }).join('/')
  const can: Record<string, boolean> = { K: map.e1 === 'K' && map.h1 === 'R', Q: map.e1 === 'K' && map.a1 === 'R', k: map.e8 === 'k' && map.h8 === 'r', q: map.e8 === 'k' && map.a8 === 'r' }
  const rights = 'KQkq'.split('').filter((c) => can[c] && cas.includes(c)).join('') || '-', out = `${rows} ${turn} ${rights} - 0 1`
  const problem = useMemo(() => {
    const v = validateFen(out); if (!v.ok) return /king/i.test(v.error ?? '') ? 'Jede Seite braucht genau einen König.' : /pawn/i.test(v.error ?? '') ? 'Bauern dürfen nicht auf der ersten oder achten Reihe stehen.' : 'Die Stellung ist nicht gültig.'
    const c = new Chess(out), opp = turn === 'w' ? 'b' : 'w', k = c.findPiece({ type: 'k', color: opp })[0]
    return k && c.isAttacked(k, turn) ? 'Die Seite, die nicht am Zug ist, steht im Schach.' : ''
  }, [out])
  const place = (sq: string) => setMap((m) => { const n = { ...m }; if (!tool || n[sq] === tool) delete n[sq]; else n[sq] = tool; return n })
  const drag = (from: string, to: string | null) => setMap((m) => { const n = { ...m }, p = n[from]; delete n[from]; if (to) n[to] = p; return n })
  const pal = (c: 'w' | 'b') => <div className="palette" role="group" aria-label={c === 'w' ? 'Weiße Figuren' : 'Schwarze Figuren'}>{PIECES.map((p) => { const v = c === 'w' ? p : p.toLowerCase(); return <button key={v} aria-pressed={tool === v} aria-label={`${c === 'w' ? 'Weiß' : 'Schwarz'} ${p}`} className={tool === v ? 'on' : ''} style={{ backgroundImage: pieceUrl(st.pieces, `${c}${p}`) }} onClick={() => setTool(v)} /> })}</div>
  return <><Head title="Stellung aufbauen" text="Figur wählen und auf ein Feld klicken, oder Figuren verschieben und vom Brett ziehen" />
    <div className="play-grid"><div className="board-col">{pal('b')}<Board fen={out} flip={flip} setup={{ onPlace: place, onDrag: drag }} />{pal('w')}</div>
      <section className="panel"><div className="field"><span>Am Zug</span><Seg label="Am Zug" value={turn} onChange={setTurn} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} /></div>
        <fieldset className="field"><legend>Rochaderechte</legend>{([['K', 'Weiß kurz'], ['Q', 'Weiß lang'], ['k', 'Schwarz kurz'], ['q', 'Schwarz lang']] as const).map(([k, t]) => <label className="cb" key={k}><input type="checkbox" disabled={!can[k]} checked={can[k] && cas.includes(k)} onChange={(e) => setCas(e.target.checked ? cas + k : cas.replace(k, ''))} />{t}</label>)}</fieldset>
        <div className="actions"><button className={'btn' + (tool === '' ? ' on' : '')} aria-pressed={tool === ''} onClick={() => setTool('')}><Eraser size={16} />Radierer</button><button className="btn" onClick={() => setMap({})}>Leeren</button><button className="btn" onClick={() => { setMap(parse(START_FEN)); setCas('KQkq'); setTurn('w') }}>Grundstellung</button><button className="btn quiet" onClick={() => setFlip(!flip)}><FlipVertical2 size={16} />Drehen</button></div>
        <label className="field"><span>FEN</span><input readOnly value={out} onFocus={(e) => e.target.select()} /></label>
        {problem && <p className="error" role="alert">{problem}</p>}
        <div className="actions"><button className="btn main" disabled={!!problem} onClick={() => onDone(out)}>Analysieren</button><button className="btn" onClick={onCancel}>Abbrechen</button></div></section></div></>
}
