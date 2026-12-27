import { useEffect, useState } from 'react'
import { ArrowRight, Brain, Eye, Play, RotateCcw } from 'lucide-react'
import { Board } from '../components/Board.tsx'
import { Head, Seg } from '../components/common.tsx'
import { Portrait } from '../components/Art.tsx'
import { Section, Stat, Switch } from '../components/ui.tsx'
import { BLIND, boardFen, memoryBoard, pieceName, type Spot } from '../chess/blind.ts'
import { BOTS, botOf, levelOf } from '../content/bots.ts'
import { startGame, TimeButton } from './Play.tsx'
import { unlockSpeech } from '../sound/speech.ts'
import { count, noteRun, update, useStore, type Blind as Level } from '../state/store.ts'
import { pieceUrl } from '../web.ts'
import { plural, sound, toTop, useKeys, useTraining, playClock } from '../ui.ts'

export default function Blind({ route }: { route: string[] }) {
  useTraining('spielen')
  return route[1] === 'merken' ? <Memory /> : <Overview />
}

function Overview() {
  const s = useStore(), games = [1, 2, 3].map((k) => s.blind[k as Level]), next = ([1, 2, 3] as Level[]).find((k) => !s.blind[k]?.wins) ?? 3, [lv, setLv] = useState<Level>(next), [bot, setBot] = useState('l1'), [col, setCol] = useState<'w' | 'b' | 'r'>('w'), b = botOf(bot), mem = s.runs.merken
  const start = () => { if (s.settings.speak) unlockSpeech(); startGame({ level: bot, color: col, time: s.time_control, blind: lv }) }
  return <><Head title="Blindschach" text="Die Stellung im Kopf behalten" /><div className="setup blind-s">
    <div className="stack"><div className="blinds">{([1, 2, 3] as Level[]).map((k) => { const g = games[k - 1]; return <button key={k} aria-pressed={lv === k} className={'mode' + (lv === k ? ' on' : '')} onClick={() => setLv(k)}><b>{k}. {BLIND[k].title}</b><small>{BLIND[k].text}</small><span className="tag">{g ? `${plural(g.games, 'Partie', 'Partien')}, ${plural(g.wins, 'Sieg', 'Siege')}, ${(g.peeks / g.games).toFixed(1).replace('.', ',')} Blicke je Partie` : 'Noch nicht gespielt'}</span></button> })}</div>
      <Section title="Vorübungen" text="Kurz und ohne Gegner"><div className="rows-card grid"><a className="rowx" href="#/blind/merken"><span className="glyph"><Eye size={20} /></span><span className="row-t"><b>Stellung merken</b><small>Kurz ansehen, dann aus dem Kopf aufbauen</small></span><span className="tag">{mem?.best ? `Rekord ${mem.best} Figuren` : 'Noch kein Lauf'}</span></a><a className="rowx" href="#/taktik/voraus"><span className="glyph"><Brain size={20} /></span><span className="row-t"><b>Vorausdenken</b><small>Züge im Kopf spielen und den besten finden</small></span><span className="tag">{s.runs.voraus?.best ? `Rekord ${s.runs.voraus.best}` : 'Noch kein Lauf'}</span></a></div></Section></div>
    <section className="panel" aria-label="Blindpartie einrichten"><div className="foe"><Portrait look={b.look} size={64} /><div><b>{b.name}<em>{levelOf(bot).kind === 'soft' ? 'ca. ' : ''}{levelOf(bot).elo}</em></b><small>{b.text}</small></div></div>
      <label className="field"><span>Gegner</span><select aria-label="Gegner" value={bot} onChange={(e) => setBot(e.target.value)}>{BOTS.map((x) => <option key={x.level} value={x.level}>{x.name}, {levelOf(x.level).elo}</option>)}</select></label>
      <div className="field"><span>Deine Farbe</span><Seg label="Farbe" value={col} onChange={setCol} items={[{ id: 'w', title: 'Weiß' }, { id: 'r', title: 'Zufall' }, { id: 'b', title: 'Schwarz' }]} /></div>
      <div className="field"><span>Bedenkzeit</span><TimeButton /></div>
      <Switch title="Züge vorlesen" text="Eine Stimme sagt die Züge des Gegners an" on={s.settings.speak} onChange={(v) => { if (v) unlockSpeech(); update((x) => { x.settings.speak = v }) }} />
      <button className="btn main cta" onClick={start}><Play size={18} />Blindpartie starten</button>
      <p className="muted small">Du ziehst durch Antippen von Start- und Zielfeld oder tippst den Zug ein. Fünf kurze Blicke auf das Brett sind je Partie frei.</p></section></div></>
}

const FROM = 3, LOOK = (n: number) => 3 + n
/** Merkübung: Die Stellung verschwindet, danach wird jede Figur auf ihr Feld gesetzt. Jede richtige Stellung bringt eine Figur mehr. */
function Memory() {
  const s = useStore(), run = s.runs.merken, [n, setN] = useState(FROM), [spots, setSpots] = useState<Spot[]>([]), [phase, setPhase] = useState<'bereit' | 'sehen' | 'setzen' | 'fertig'>('bereit'), [left, setLeft] = useState(0), [set, setSet] = useState<Spot[]>([]), [cur, setCur] = useState(0), [lives, setLives] = useState(2), [record, setRecord] = useState(false), [solved, setSolved] = useState(0)
  const show = (k: number) => { setN(k); setSpots(memoryBoard(k)); setSet([]); setCur(0); setLeft(LOOK(k)); setPhase('sehen'); toTop(true) }
  const begin = () => { setLives(2); setSolved(0); setRecord(false); sound('start'); show(FROM) }
  useEffect(() => { if (phase !== 'sehen') return; const end = playClock() + LOOK(n) * 1000, id = setInterval(() => { const l = Math.max(0, (end - playClock()) / 1000); setLeft(l); if (!l) setPhase('setzen') }, 100); return () => clearInterval(id) }, [phase, spots])
  const codes = spots.map((x) => x.code), open = codes.filter((c) => !set.some((x) => x.code === c)), code = codes[cur]
  const tap = (sq: string) => {
    if (phase !== 'setzen') return
    const there = set.find((x) => x.sq === sq)
    if (there) { setSet(set.filter((x) => x !== there)); setCur(codes.indexOf(there.code)); sound('tap'); return }
    if (set.some((x) => x.code === code)) return
    const now = [...set, { sq, code }]; setSet(now); sound('move'); const next = codes.findIndex((c) => !now.some((x) => x.code === c)); if (next >= 0) setCur(next)
  }
  const wrong = spots.filter((x) => !set.some((y) => y.code === x.code && y.sq === x.sq)), good = phase === 'fertig' && !wrong.length, over = phase === 'fertig' && lives < 1
  const judge = () => {
    setPhase('fertig'); const miss = spots.some((x) => !set.some((y) => y.code === x.code && y.sq === x.sq)); sound(miss ? 'bad' : 'good')
    if (!miss) { setSolved(n); return }
    const l = lives - 1; setLives(l); if (l < 1) { let r = false; update((x) => { r = noteRun(x, 'merken', solved); count(x, 'felder') }); setRecord(r && solved > 0) }
  }
  const on = () => { if (over) begin(); else show(good ? Math.min(12, n + 1) : n) }
  useKeys({ Enter: () => { if (phase === 'bereit') begin(); else if (phase === 'setzen' && !open.length) judge(); else if (phase === 'fertig') on() } })
  return <><Head title="Stellung merken" /><div className="play-grid"><div className="board-col"><Board fen={boardFen(phase === 'setzen' ? set : phase === 'bereit' ? [] : spots)} onTap={phase === 'setzen' ? tap : undefined} marks={phase === 'fertig' ? wrong.map((x) => x.sq) : []} />
    <div className="under"><span className="turn" role="status">{phase === 'sehen' ? `Einprägen, noch ${Math.ceil(left)} s` : phase === 'setzen' ? (open.length ? `Setze: ${pieceName(code)}` : 'Alles gesetzt') : phase === 'fertig' ? (good ? 'Alles richtig' : `${plural(wrong.length, 'Figur', 'Figuren')} falsch`) : 'Bereit'}</span></div></div>
    <section className="panel" aria-label="Merkübung"><div className="statgrid two-up"><Stat label="Figuren" value={n} note={run?.best ? `Rekord ${run.best}` : 'Noch kein Rekord'} /><Stat label="Versuche übrig" value={lives} /></div>
      {phase === 'bereit' && <p className="muted">Präge dir die Stellung ein. Danach verschwindet sie, und du setzt jede Figur auf ihr Feld. Nach jeder richtigen Stellung kommt eine Figur dazu, zwei Fehlversuche beenden den Lauf.</p>}
      {phase === 'sehen' && <button className="btn" onClick={() => setPhase('setzen')}>Ich habe sie</button>}
      {phase === 'setzen' && <><div className="tray">{codes.map((c, i) => <button key={c} aria-label={pieceName(c)} aria-pressed={i === cur && open.includes(c)} disabled={!open.includes(c)} onClick={() => setCur(i)} style={{ backgroundImage: pieceUrl(s.settings.pieces, c) }} />)}</div><p className="muted small">Tippe eine gesetzte Figur an, um sie wieder wegzunehmen.</p></>}
      {phase === 'fertig' && <div className="note" aria-live="polite"><p className="lead">{over ? `${record ? 'Neuer Rekord: ' : 'Lauf beendet: '}${plural(solved, 'Figur', 'Figuren')}` : good ? 'Alles sitzt.' : 'Noch nicht ganz.'}</p>{!good && <p>{wrong.slice(0, 4).map((x) => { const y = set.find((z) => z.code === x.code); return `${pieceName(x.code)} stand auf ${x.sq}${y ? `, nicht auf ${y.sq}` : ''}.` }).join(' ')}</p>}</div>}
      <div className="actions">{phase === 'bereit' ? <button className="btn main cta" onClick={begin}><Play size={18} />Lauf starten</button> : phase === 'setzen' ? <button className="btn main" disabled={open.length > 0} onClick={judge}>Prüfen</button> : phase === 'fertig' && <button className="btn main" autoFocus onClick={on}>{over ? <RotateCcw size={16} /> : null}{over ? 'Neuer Lauf' : good ? 'Weiter' : 'Neue Stellung'}{!over && <ArrowRight size={16} />}</button>}</div>
      <p className="muted small">Tipp: Merke dir zuerst die Könige, dann die übrigen Figuren als Gruppen und nicht einzeln.</p></section></div></>
}
