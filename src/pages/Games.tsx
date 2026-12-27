import { useMemo, useRef, useState } from 'react'
import { Check, ListChecks, Download, FolderOpen, Microscope, Search, Trash2, Upload, X } from '../components/icons.tsx'
import { ask } from '../components/Ask.tsx'
import { Dialog, Head } from '../components/common.tsx'
import { GameRow, outcome } from '../components/GameList.tsx'
import { Empty, Stat } from '../components/ui.tsx'
import { namesIn, readMany, toArchive } from '../chess/importer.ts'
import { toPgn, type PgnGame } from '../chess/pgn.ts'
import { GameTree } from '../chess/tree.ts'
import { foeOf } from '../content/bots.ts'
import { fold, openingAt, useData, type Eco } from '../data.ts'
import { germanName } from '../chess/names.ts'
import { analyseAll, pathOf, stopAll, useBatch } from '../state/analysis.ts'
import { scoreOf } from '../state/insights.ts'
import { today, update, useStore, type SavedGame } from '../state/store.ts'
import { plural } from '../ui.ts'
import { saveFile } from '../web.ts'

/** Eröffnungsname je Partie. Stellungen werden nur einmal nachgespielt. */
const memo = new WeakMap<string[], string>()
export function openingName(eco: Eco | null | undefined, g: SavedGame) {
  if (!eco || g.fen) return ''
  let n = memo.get(g.moves); if (n === undefined) { const o = openingAt(eco, pathOf({ moves: g.moves.slice(0, 24) })); n = o ? germanName(o.name.split(':')[0]) : ''; memo.set(g.moves, n) }
  return n
}
const pgnOf = (g: SavedGame) => { const foe = foeOf(g), me = g.mode === 'zwei' ? 'Weiß' : 'Du', two = g.mode === 'zwei' ? 'Schwarz' : foe.name; return toPgn(GameTree.fromMoves(g.moves, g.fen), { White: g.color === 'w' ? me : two, Black: g.color === 'w' ? two : me, Date: new Date(g.date).toISOString().slice(0, 10).replace(/-/g, '.'), ...(g.event ? { Event: g.event } : {}) }, g.result) }

type Out = 'alle' | 'sieg' | 'remis' | 'verlust'
export default function Games() {
  const [open, setOpen] = useState(false)
  return <><Archive onImport={() => setOpen(true)} />{open && <Import onClose={() => setOpen(false)} />}</>
}
function Archive({ onImport }: { onImport: () => void }) {
  const s = useStore(), eco = useData<Eco>('eco'), batch = useBatch(), [q, setQ] = useState(''), [out, setOut] = useState<Out>('alle'), [col, setCol] = useState(''), [mode, setMode] = useState(''), [sort, setSort] = useState('neu'), [max, setMax] = useState(40), [pick, setPick] = useState<Set<string> | null>(null)
  const list = useMemo(() => {
    const w = fold(q).split(/\s+/).filter(Boolean)
    const l = s.games.filter((g) => (out === 'alle' || outcome(g) === out) && (!col || (g.color === col && g.mode !== 'zwei')) && (!mode || (g.mode ?? 'bot') === mode) && w.every((x) => fold(`${foeOf(g).name} ${openingName(eco, g)} ${g.event ?? ''}`).includes(x)))
    const acc = (g: SavedGame) => g.accuracy?.[g.color] ?? -1
    return sort === 'neu' ? [...l].sort((a, b) => b.date - a.date) : sort === 'genau' ? [...l].sort((a, b) => acc(b) - acc(a)) : [...l].sort((a, b) => b.moves.length - a.moves.length)
  }, [s.games, s.games.length, q, out, col, mode, sort, eco])
  const own = list.filter((g) => g.mode !== 'zwei'), rated = own.filter((g) => g.accuracy?.[g.color] != null), open = s.games.filter((g) => g.moves.length > 1 && !g.accuracy), chosen = pick ? list.filter((g) => pick.has(g.id)) : []
  const del = async () => { if (await ask(`${plural(chosen.length, 'Partie', 'Partien')} endgültig löschen? Gespeicherte Fehler daraus bleiben im Training.`, 'Löschen')) { update((x) => { x.games = x.games.filter((g) => !pick!.has(g.id)) }); setPick(null) } }
  const save = (g: SavedGame[]) => void saveFile(`rochade-partien-${today()}.pgn`, g.map(pgnOf).join('\n'), 'application/x-chess-pgn')
  if (!s.games.length) return <><Head title="Partien" /><Empty art="partie" title="Noch keine Partien" text="Hier landet jede Partie, die du spielst. Partien von anderen Seiten kannst du als PGN importieren und genauso auswerten."><a className="btn main" href="#/spielen">Partie spielen</a><button className="btn" onClick={onImport}><Upload size={16} />PGN importieren</button></Empty></>
  return <><Head title="Partien" text={`${s.games.length} gespeichert`} deck><button className="btn" onClick={onImport}><Upload size={18} />Importieren</button><button className="btn" onClick={() => save(s.games)}><Download size={18} />Alle als PGN</button><button className={'btn quiet' + (pick ? ' on' : '')} aria-pressed={!!pick} onClick={() => setPick(pick ? null : new Set())}>{pick ? <Check size={18} /> : <ListChecks size={18} />}{pick ? 'Fertig' : 'Auswählen'}</button></Head>
    <div className="finder games-f"><label className="search"><Search size={18} /><input type="search" value={q} aria-label="Partien durchsuchen" placeholder="Gegner oder Eröffnung" onChange={(e) => { setQ(e.target.value); setMax(40) }} /></label>
      <div className="filters">{([['alle', 'Alle'], ['sieg', 'Siege'], ['remis', 'Remis'], ['verlust', 'Niederlagen']] as [Out, string][]).map(([id, t]) => <button key={id} className={'chip' + (out === id ? ' on' : '')} aria-pressed={out === id} onClick={() => setOut(id)}>{t}</button>)}</div>
      <div className="picks">      <select aria-label="Farbe" value={col} onChange={(e) => setCol(e.target.value)}><option value="">Farbe</option><option value="w">Weiß</option><option value="b">Schwarz</option></select>
      <select aria-label="Spielart" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Spielart</option><option value="bot">Gegen Bots</option><option value="trainer">Mit Trainer</option><option value="zwei">Zu zweit</option><option value="import">Importiert</option></select>
      <select aria-label="Sortierung" value={sort} onChange={(e) => setSort(e.target.value)}><option value="neu">Neueste</option><option value="genau">Genaueste</option><option value="lang">Längste</option></select></div></div>
    <div className="statgrid three-up"><Stat label="Treffer" value={list.length} /><Stat label="Punkte" value={own.length ? Math.round((own.reduce((a, g) => a + scoreOf(g), 0) / own.length) * 100) + ' %' : '–'} note={`${own.filter((g) => outcome(g) === 'sieg').length} Siege, ${own.filter((g) => outcome(g) === 'remis').length} Remis`} /><Stat label="Genauigkeit" value={rated.length ? Math.round(rated.reduce((a, g) => a + g.accuracy![g.color]!, 0) / rated.length) + ' %' : '–'} note={`aus ${plural(rated.length, 'Partie', 'Partien')}`} /></div>
    {(open.length > 0 || batch) && <div className="banner"><Microscope size={20} /><p>{batch ? `Partie ${batch.done + 1} von ${batch.total} wird ausgewertet.` : `${plural(open.length, 'Partie ist', 'Partien sind')} noch nicht ausgewertet. Erst dann entstehen Aufgaben daraus.`}</p>{batch ? <button className="btn" onClick={stopAll}>Anhalten</button> : <button className="btn main" onClick={() => void analyseAll()}>Alle auswerten</button>}</div>}
    {pick && <div className="banner"><p>{chosen.length ? `${plural(chosen.length, 'Partie', 'Partien')} ausgewählt` : 'Tippe Partien an, um sie auszuwählen.'}</p><button className="btn" disabled={!chosen.length} onClick={() => save(chosen)}><Download size={16} />Als PGN</button><button className="btn quiet danger" disabled={!chosen.length} onClick={() => void del()}><Trash2 size={16} />Löschen</button></div>}
    {list.length ? <div className={'glist' + (pick ? ' picking' : '')} onClickCapture={(e) => { if (!pick) return; const id = (e.target as Element).closest<HTMLElement>('[data-game]')?.dataset.game; if (!id) return; e.preventDefault(); e.stopPropagation(); const n = new Set(pick); if (n.has(id)) n.delete(id); else n.add(id); setPick(n) }}>{list.slice(0, max).map((g) => <div key={g.id} data-game={g.id} className={pick?.has(g.id) ? 'sel' : ''}><GameRow g={g} opening={openingName(eco, g)} /></div>)}</div>
      : <p className="muted pad">Keine Partie passt zu diesen Filtern. <button className="link" onClick={() => { setQ(''); setOut('alle'); setCol(''); setMode('') }}>Filter zurücksetzen</button></p>}
    {list.length > max && <button className="btn center" onClick={() => setMax(max + 60)}>Mehr anzeigen</button>}
    </>
}

function Import({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(''), [read, setRead] = useState<{ games: PgnGame[]; broken: number } | null>(null), [me, setMe] = useState(''), [err, setErr] = useState(''), [msg, setMsg] = useState(''), file = useRef<HTMLInputElement>(null)
  const names = read ? namesIn(read.games) : [], fit = read && me ? toArchive(read.games, me) : null
  const open = (t: string) => { const r = readMany(t); if (!r.games.length) { setErr('Darin steht keine lesbare Partie.'); setRead(null); return } setErr(''); setRead(r); setMe(namesIn(r.games)[0] ?? '') }
  const save = () => { let n = 0; update((s) => { const have = new Set(s.games.map((g) => g.id)), add = fit!.games.filter((g) => !have.has(g.id) && have.add(g.id)); s.games = [...s.games, ...add].sort((a, b) => b.date - a.date); n = add.length }); setMsg(n ? `${plural(n, 'Partie', 'Partien')} übernommen.` : 'Diese Partien sind schon im Archiv.') }
  return <Dialog title="Partien importieren" onClose={onClose}>
    {msg ? <><p role="status">{msg}</p><div className="actions"><button className="btn main" onClick={onClose}>Fertig</button></div></> : !read ? <>
      <p>Die meisten Schachseiten bieten deine Partien als PGN-Datei zum Herunterladen an. Alles bleibt auf deinem Gerät.</p>
      <label className="field"><span>PGN einfügen</span><textarea data-first rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'[White "Dein Name"]\n[Black "Gegner"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 …'} /></label>
      <input ref={file} type="file" accept=".pgn,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) open(await f.text()) }} />{err && <p className="error" role="alert">{err}</p>}
      <div className="actions"><button className="btn main" disabled={!text.trim()} onClick={() => open(text)}>Weiter</button><button className="btn" onClick={() => file.current?.click()}><FolderOpen size={16} />Datei auswählen</button></div></> : <>
      <p>{plural(read.games.length, 'Partie', 'Partien')} gefunden{read.broken ? `, ${read.broken} unlesbar` : ''}.</p>
      <label className="field"><span>Welcher Name bist du?</span><select value={me} onChange={(e) => setMe(e.target.value)}>{names.slice(0, 60).map((n) => <option key={n}>{n}</option>)}</select></label>
      <p className="muted small">{fit ? `${plural(fit.games.length, 'Partie wird', 'Partien werden')} übernommen${fit.skipped ? `, ${fit.skipped} ohne dich, ohne Ergebnis oder zu kurz` : ''}.` : ''}</p>
      <div className="actions"><button className="btn main" disabled={!fit?.games.length} onClick={save}>Übernehmen</button><button className="btn" onClick={() => setRead(null)}><X size={16} />Zurück</button></div></>}
  </Dialog>
}
