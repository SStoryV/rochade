import { titleOf } from '../chess/course.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Eye, EyeOff, Flag, FlipVertical2, GraduationCap, Handshake, House, Keyboard, Lightbulb, Maximize2, Menu, Minimize2, Paintbrush, RotateCcw, Speech, Undo2, Volume2 } from '../components/icons.tsx'
import { Chess, validateFen } from 'chess.js'
import { Mini } from '../components/Mini.tsx'
import { Board, type Arrow, type BoardMove } from '../components/Board.tsx'
import { Dialog, Head, MoveList, Nav, San, Seg, Txt } from '../components/common.tsx'
import { Bubble, Mascot, Portrait, Scene } from '../components/Art.tsx'
import { Ic } from '../components/Tiles.tsx'
import { ask } from '../components/Ask.tsx'
import { BOTS, botOf, levelOf, line, recommend } from '../content/bots.ts'
import { engine } from '../chess/engine.ts'
import { advise } from '../chess/coach.ts'
import { materialOf } from '../chess/material.ts'
import { pieceUrl } from '../web.ts'
import { moveNo } from '../chess/san.ts'
import { canMate, endOf, replay, START_FEN, type EndReason } from '../chess/tree.ts'
import { BLIND, PEEKS, readMove, spoken } from '../chess/blind.ts'
import { speak, unlockSpeech } from '../sound/speech.ts'
import { categoryOf, eloAfter } from '../state/rank.ts'
import { count, get, noteRating, update, updateNow, blindOf, useStore, type Blind, type LiveGame, type Mode } from '../state/store.ts'
import { courses, openingAt, useData, type Eco } from '../data.ts'
import { germanName } from '../chess/names.ts'
import { GameList, outcome, REASON } from '../components/GameList.tsx'
import { useFull } from '../fullscreen.ts'
import { go, moveSound, plural, sound, useTraining } from '../ui.ts'
import type { MoveReview } from '../chess/review.ts'
import { isError, type Verdict } from '../chess/classify.ts'
import { badgeOf, JobBar, MoveDialog, Summary, verdictSound } from '../components/Verdict.tsx'
import { analyseGame, reviewOf, stopAnalysis, useJob } from '../state/analysis.ts'

const G = (title: string, icon: string, items: [number, number, string][], more = false) => ({ title, icon, more, items: items.map(([m, inc, t]) => ({ id: m ? `${m}+${inc}` : 'frei', title: t, base: m * 60, inc })) })
const TIMES = [
  G('Bullet', 'bullet', [[1, 0, '1 min'], [1, 1, '1 + 1'], [2, 1, '2 + 1']]), G('Blitz', 'blitz', [[3, 0, '3 min'], [3, 2, '3 + 2'], [5, 0, '5 min']]), G('Schnellschach', 'schnell', [[10, 0, '10 min'], [10, 5, '10 + 5'], [15, 10, '15 + 10']]),
  G('Unbegrenzt', 'frei', [[0, 0, 'Ohne Uhr']]), G('Klassisch', 'clock', [[30, 0, '30 min'], [45, 15, '45 + 15'], [60, 0, '60 min']], true),
]
const parseTime = (id: string) => { const m = id.match(/^(\d+(?:\.\d+)?)\+(\d+)$/); return m && { id, title: +m[2] ? `${m[1].replace('.', ',')} + ${m[2]}` : `${m[1].replace('.', ',')} min`, base: +m[1] * 60, inc: +m[2], icon: categoryOf(+m[1] * 60, +m[2]) as string } }
export const timeOf = (id: string) => TIMES.flatMap((g) => g.items.map((i) => ({ ...i, icon: g.icon }))).find((i) => i.id === id) ?? parseTime(id) ?? { id: '5+0', title: '5 min', base: 300, inc: 0, icon: 'blitz' }
const clock = (s: number) => { const t = Math.max(0, s); return t < 20 ? t.toFixed(1).replace('.', ',') : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` }

/** moves: vorgegebene Eröffnungszüge. Solche Partien zählen nicht für die Wertung. */
export function startGame(o: { level: string; color: 'w' | 'b' | 'r'; time: string; mode?: Mode; moves?: string[]; fen?: string; blind?: Blind | 0 }) {
  const t = timeOf(o.time), color = o.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : o.color
  updateNow((s) => { s.live = { id: String(Date.now()), moves: o.moves ?? [], color, level: o.level, base: t.base, inc: t.inc, clock: { w: t.base, b: t.base }, mode: o.mode ?? 'bot', ...(o.fen ? { fen: o.fen } : {}), ...(o.blind ? { blind: o.blind } : {}), ...(o.moves?.length || o.fen ? { helped: true } : {}) } }); sound('start'); go('spielen')
}

export default function Play({ route }: { route: string[] }) {
  useTraining('spielen')
  const s = useStore()
  // Eine beendete Partie bleibt nur sichtbar, bis man die Seite verlässt.
  useEffect(() => () => { const x = get(); if (x.live && x.games.some((g) => g.id === x.live!.id)) updateNow((y) => { y.live = null }) }, [])
  return s.live ? <Game key={s.live.id} live={s.live} /> : <Setup first={route[1]} opening={route[1] === 'eroeffnung' ? route[2] : undefined} lineId={route[3]} fen={route[1] === 'stellung' ? route.slice(2).join('/') : undefined} />
}

export function TimeButton() {
  const s = useStore(), [open, setOpen] = useState(false), [more, setMore] = useState(false), t = timeOf(s.time_control)
  return <><button className="btn time" aria-label={`Bedenkzeit ${t.title}`} onClick={() => setOpen(true)}><Ic id={t.icon} size={18} />{t.title}<ChevronDown size={18} /></button>
    {open && <Dialog title="Bedenkzeit" onClose={() => setOpen(false)}>{TIMES.filter((g) => !g.more || more).map((g) => <section className="tgroup" key={g.title}><h3><Ic id={g.icon} size={18} />{g.title}</h3><div>{g.items.map((i) => <button key={i.id} aria-pressed={t.id === i.id} className={t.id === i.id ? 'on' : ''} onClick={() => { update((x) => { x.time_control = i.id }); setOpen(false) }}>{i.title}</button>)}</div></section>)}
      {!more && <button className="more" onClick={() => setMore(true)}>Mehr Bedenkzeiten<ChevronDown size={18} /></button>}</Dialog>}</>
}

const MODES = [{ id: 'gegner', title: 'Gegen Bots' }, { id: 'trainer', title: 'Mit Trainer' }, { id: 'zwei', title: 'Zu zweit' }] as const
const MODE_TEXT = { gegner: 'Gewertete Partie. Hinweise und Rücknahmen nehmen sie aus der Wertung.', trainer: 'Turmi bewertet jeden deiner Züge sofort und zeigt dir bessere. Ohne Wertung.', zwei: 'Ihr spielt abwechselnd an diesem Gerät. Ohne Wertung.' }
/** Eine Seite für alles: Art, Gegner, Startstellung, Farbe und Bedenkzeit. */
function Setup({ first, opening, lineId, fen: given }: { first?: string; opening?: string; lineId?: string; fen?: string }) {
  const [fen, setFen] = useState(() => given && validateFen(given).ok && !new Chess(given).isGameOver() ? given : undefined), s = useStore(), t = timeOf(s.time_control), [mode, setMode] = useState<(typeof MODES)[number]['id']>(first === 'trainer' || first === 'zwei' ? first : 'gegner'), rec = recommend(s.ratings[categoryOf(t.base, t.inc)].value)
  const [lv, setLv] = useState(() => s.games.find((g) => g.mode === 'bot' || g.mode === 'trainer')?.level ?? rec.level), [col, setCol] = useState<'w' | 'b' | 'r'>(fen ? fen.split(' ')[1] as 'w' | 'b' : 'r'), all = useMemo(() => courses(), []), [cid, setCid] = useState(opening ?? ''), course = all.find((c) => c.id === cid), [lid, setLid] = useState(lineId ?? '')
  const [blind, setBlind] = useState<Blind | 0>(0), ln = course?.lines.find((l) => l.id === lid) ?? course?.lines[0], bot = botOf(lv), l = levelOf(lv), two = mode === 'zwei', plies = ln ? Math.min(ln.sans.length, 12) : 0
  const start = () => startGame({ level: lv, color: two ? 'w' : course ? course.side : col, time: s.time_control, mode: mode === 'gegner' ? 'bot' : mode, moves: fen ? undefined : ln?.ucis.slice(0, plies), fen, blind: two ? 0 : blind })
  const shown = fen ?? (course && ln ? ln.fens[plies] : START_FEN), flip = !two && (course ? course.side : col) === 'b', lastUci = !fen && course && ln ? ln.ucis[plies - 1] : undefined
  const met = s.games.filter((g) => g.level === lv && (g.mode === 'bot' || g.mode === 'trainer')), won = met.filter((g) => outcome(g) === 'sieg').length, drawn = met.filter((g) => outcome(g) === 'remis').length, elo = (x: typeof l) => (x.kind === 'full' ? 'Maximum' : `${x.kind === 'soft' ? 'ca. ' : ''}${x.elo}`)
  return <><Head title="Spielen" text={mode === 'gegner' && (fen || course) ? 'Partie ab einer festgelegten Stellung, ohne Wertung.' : MODE_TEXT[mode]}><Seg label="Spielart" value={mode} onChange={setMode} items={MODES.map((x) => ({ ...x }))} /></Head><div className="play-grid setup">
    <div className="board-col wide-n" aria-hidden="true"><Board fen={shown} flip={flip} last={lastUci} /><div className="under"><span className="turn"><i className={shown.split(' ')[1]} />{fen ? 'Eigene Stellung' : course && ln ? `${titleOf(course)}: ${ln.name}` : 'Grundstellung'}</span></div></div>
    <section className="panel table" aria-label="Partie einrichten">
      {two ? <div className="foe-stage"><Scene name="partie" /><div><h2>Zu zweit</h2><p>Weiß beginnt. Das Brett dreht sich nicht von selbst, du kannst es unter Optionen drehen.</p></div></div> : <>
        <div className="foe-stage"><Portrait look={bot.look} size={132} key={lv} /><div><h2>{bot.name}</h2><p className="elo"><b>{elo(l)}</b>{rec.level === lv && <span>passt zu dir</span>}</p><p>{bot.text}</p><p className="met">{met.length ? `Bisher ${plural(won, 'Sieg', 'Siege')}, ${drawn} Remis, ${plural(met.length - won - drawn, 'Niederlage', 'Niederlagen')}` : 'Ihr habt noch nicht gespielt'}</p></div></div>
        <div className="botgrid" role="group" aria-label="Gegner">{BOTS.map((b) => <button key={b.level} aria-pressed={lv === b.level} className={lv === b.level ? 'on' : ''} title={b.text} onClick={() => setLv(b.level)}><Portrait look={b.look} size={56} /><b>{b.name}</b><small>{elo(levelOf(b.level))}</small></button>)}</div></>}
      <div className="pair"><div className="field"><span>Bedenkzeit</span><TimeButton /></div>
        {!two && !course && <div className="field"><span>Deine Farbe</span><Seg label="Farbe" value={col} onChange={setCol} items={[{ id: 'w', title: <Side c="w" t="Weiß" /> }, { id: 'r', title: <Side c="r" t="Zufall" /> }, { id: 'b', title: <Side c="b" t="Schwarz" /> }]} /></div>}</div>
      {fen && <div className="from-fen"><Mini fen={fen} flip={col === 'b'} /><div><b>Eigene Stellung</b><small>{fen.split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz'} ist am Zug. Die Partie zählt nicht für die Wertung.</small><button className="link" onClick={() => setFen(undefined)}>Von vorn beginnen</button></div></div>}
      <div className="pair">{!fen && <label className="field"><span>Startstellung</span><select value={cid} onChange={(e) => { setCid(e.target.value); setLid('') }}><option value="">Grundstellung</option>{all.map((c) => <option key={c.id} value={c.id}>{titleOf(c)}, {c.side === 'w' ? 'Weiß' : 'Schwarz'}</option>)}</select></label>}
        {!two && <label className="field"><span>Blindschach</span><select aria-label="Blindschach" value={blind} onChange={(e) => setBlind(+e.target.value as Blind | 0)}><option value={0}>Aus</option>{([1, 2, 3] as Blind[]).map((k) => <option key={k} value={k}>{BLIND[k].title}</option>)}</select></label>}</div>
      {!fen && course && ln && <><label className="field"><span>Variante</span><select value={ln.id} onChange={(e) => setLid(e.target.value)}>{course.lines.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><p className="muted small">Die Partie beginnt nach {plural(Math.ceil(plies / 2), 'Zug', 'Zügen')} dieser Variante, du spielst {course.side === 'w' ? 'Weiß' : 'Schwarz'}. Sie zählt nicht für die Wertung.</p></>}
      {l.kind === 'soft' && !two && <p className="muted small">Bei „ca.“ ist die Elo-Zahl geschätzt, nicht gemessen.</p>}
      <div className="dock"><button className="btn main cta" onClick={start}>Partie starten</button></div>
    </section></div><GameList games={s.games.slice(0, 4)} /></>
}
/** Farbwahl mit den Figuren des gewählten Satzes. */
const Side = ({ c, t }: { c: 'w' | 'b' | 'r'; t: string }) => { const set = useStore().settings.pieces; return <span className={'side-c ' + c}>{(c === 'r' ? ['w', 'b'] : [c]).map((k) => <i key={k} style={{ backgroundImage: pieceUrl(set, k + 'K') }} />)}<em>{t}</em></span> }
/** Geschlagene Figuren neben dem Namen, wie sie am Brettrand stehen würden. */
function Taken({ fen, side }: { fen: string; side: 'w' | 'b' }) {
  const set = useStore().settings.pieces, { taken, lead } = materialOf(fen, side)
  return taken.length || lead > 0 ? <span className="taken" role="img" aria-label={`Geschlagen: ${plural(taken.length, 'Figur', 'Figuren')}${lead > 0 ? `, ${lead} im Vorteil` : ''}`}>{taken.map((k, i) => <i key={i} className={k[0] + (taken[i - 1] === k ? ' same' : '')} style={{ backgroundImage: pieceUrl(set, k) }} />)}{lead > 0 && <em>+{lead}</em>}</span> : null
}

function Game({ live }: { live: LiveGame }) {
  const eco = useData<Eco>('eco'), all = useStore(), st = all.settings, job = useJob(), [rated, setRated] = useState<Record<number, MoveReview>>({}), [win, setWin] = useState<number | null>(null), mode = live.mode ?? 'bot', two = mode === 'zwei', coach = mode === 'trainer', lv = levelOf(live.level), bot = botOf(live.level), me = live.color, foe = me === 'w' ? 'b' : 'w'
  const [moves, setMoves] = useState(live.moves), [at, setAt] = useState(live.moves.length), [flip, setFlip] = useState(me === 'b')
  const [over, setOver] = useState<{ result: string; reason: EndReason | 'zeit' | 'aufgabe' | 'einigung'; delta?: number } | null>(null), [err, setErr] = useState(''), [again, setAgain] = useState(0), [card, setCard] = useState(false)
  const [say, setSay] = useState(() => (coach ? 'Spiel deinen ersten Zug. Ich schaue mit.' : line(bot, 'start'))), [mood, setMood] = useState<'froh' | 'denkt' | 'oh'>('froh'), [tip, setTip] = useState<string | null>(null), [menu, setMenu] = useState(false)
  const [time, setTime] = useState(live.clock), since = useRef(Date.now()), away = useRef(0), think = useRef<AbortController | null>(null), asked = useRef(live.moves.length)
  const c = useMemo(() => replay(moves, live.fen), [moves]), turn = c.turn(), sans = useMemo(() => c.history(), [c]), shown = useMemo(() => (at === moves.length ? c : replay(moves.slice(0, at), live.fen)), [at, c])
  const fens = useMemo(() => { const v = c.history({ verbose: true }); return v.length ? [v[0].before, ...v.map((m) => m.after)] : [c.fen()] }, [c]), name = openingAt(eco, fens)
  const save = (ms: string[], ck = time) => updateNow((s) => { if (s.live?.id === live.id) { s.live.moves = ms; s.live.clock = ck } }), help = () => update((s) => { if (s.live?.id === live.id) s.live.helped = true })

  // Rückfragen und Suchen dauern. Was danach geschieht, gilt immer für den neuesten Stand der Partie, nicht für den beim Fragen.
  const cur = useRef({ moves, over: false })
  const finish = (result: string, reason: NonNullable<typeof over>['reason']) => {
    if (cur.current.over) return
    cur.current.over = true; const moves = cur.current.moves, turn = replay(moves, live.fen).turn()
    think.current?.abort(); setTip(null); setMenu(false)
    if (live.base && moves.length) setTime({ ...time, [turn]: Math.max(0, left(turn)) })
    const score = result === '1/2-1/2' ? 0.5 : result === (me === 'w' ? '1-0' : '0-1') ? 1 : 0, cat = categoryOf(live.base, live.inc), rated = mode === 'bot' && !get().live?.helped && moves.length > 1, had = get().ratings[cat].value, now = eloAfter(had, lv.elo, score)
    sound(two || score === 0.5 ? 'end' : score ? 'win' : 'lose'); setOver({ result, reason, delta: rated ? now - had : undefined }); if (!two && !coach) setSay(line(bot, score === 1 ? 'niederlage' : score ? 'remis' : 'sieg'))
    if (moves.length) updateNow((s) => { if (s.games.some((g) => g.id === live.id)) return; if (rated) { s.ratings[cat] = { value: now, games: s.ratings[cat].games + 1 }; noteRating(s, cat, now) } count(s, 'partien'); const bl = blindOf(s.live?.blind); if (bl) { const b = (s.blind[bl] ??= { games: 0, wins: 0, peeks: 0 }); b.games++; b.wins += score === 1 ? 1 : 0; b.peeks += s.live?.peeks ?? 0 } s.games = [{ ...(bl ? { blind: bl } : {}), id: live.id, date: Date.now(), moves, result, reason, color: me, level: live.level, time: live.base ? `${live.base / 60}+${live.inc}` : 'frei', fen: live.fen, mode }, ...s.games] })
    if (moves.length) void analyseGame(live.id)
  }
  const spend = (t: 'w' | 'b') => { if (!live.base || !moves.length) return time; const used = ((away.current || Date.now()) - since.current) / 1000, n = { ...time, [t]: Math.max(0, time[t] - used + live.inc) }; setTime(n); return n }
  const push = (uci: string) => {
    if (cur.current.over || cur.current.moves !== moves) return
    const n = [...moves, uci], x = replay(n, live.fen), ck = spend(turn), m = x.history({ verbose: true }).at(-1)!
    cur.current.moves = n; since.current = Date.now(); if (away.current) away.current = since.current; moveSound(m.san); setMiss(''); if (st.speak && !two && turn === foe) speak(spoken(c.fen(), m.san), st.volume / 100); setMoves(n); setAt(n.length); save(n, ck); setTip(null)
    if (mode === 'bot' && !x.isGameOver()) { const k = turn === foe ? (x.inCheck() ? 'schach' : m.captured ? 'nimmt' : null) : x.inCheck() ? 'imSchach' : m.captured && m.captured !== 'p' ? 'verliert' : null; if (k) setSay(line(bot, k)) }
  }
  // Die Partie bekommt die ganze Rechenzeit. Eine laufende Auswertung setzt beim Öffnen der Partie neu an.
  useEffect(() => { stopAnalysis() }, [])
  useEffect(() => { if (over) return; const e = endOf(c); if (e) finish(e.result, e.reason) }, [c])
  useEffect(() => {
    if (two || over || turn !== foe || endOf(c)) return
    const ac = (think.current = new AbortController()), low = live.base > 0 && time[foe] < 20
    const level = low && lv.movetime ? { ...lv, movetime: 150 } : lv
    let pause = 0, t0 = Date.now()
    void (async () => {
      if (coach && moves.length > asked.current) {
        setMood('denkt'); const n = moves.length - 1, a = await advise(fens[n], moves[n], fens[n + 1], n, n ? { fen: fens[n - 1], uci: moves[n - 1] } : undefined, ac.signal); if (ac.signal.aborted) return
        asked.current = moves.length; if (a) { setSay(a.text); setMood(isError(a.review.verdict) ? 'oh' : 'froh'); setRated((x) => ({ ...x, [n]: a.review })); verdictSound(a.review); pause = 1100 }
        since.current = t0 = Date.now()
      }
      const u = await engine.play(live.fen ?? replay([]).fen(), moves, level, ac.signal); if (ac.signal.aborted) return; if (!u) throw new Error('Stockfish hat keinen Zug geliefert.')
      setTimeout(() => { if (!ac.signal.aborted) push(u) }, Math.max(0, Math.max(pause, low ? 100 : 500) - (Date.now() - t0)))
    })().catch((e: Error) => { if (!ac.signal.aborted) setErr(e.message) })
    return () => ac.abort()
  }, [moves, over, again])
  const [, tick] = useState(0), warned = useRef(live.clock[me] < 20)
  const left = (k: 'w' | 'b') => time[k] - (!over && turn === k && moves.length > 0 && mood !== 'denkt' ? ((away.current || Date.now()) - since.current) / 1000 : 0)
  // Anruf, Sperrbildschirm oder andere App: Die Uhr hält an, und der Stand mit verbrauchter Zeit ist gesichert.
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === 'hidden') { if (!away.current) { away.current = Date.now(); if (live.base && moves.length && !over) save(moves, { ...time, [turn]: Math.max(0.1, left(turn)) }) } } else if (away.current) { since.current += Date.now() - away.current; away.current = 0 }
    }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  })
  useEffect(() => {
    if (!live.base || over || !moves.length) return
    const id = setInterval(() => { tick((n) => n + 1); if (!warned.current && turn === me && !two && live.base > 60 && left(me) < 20 && left(me) > 0) { warned.current = true; sound('low') } if (left(turn) <= 0) { clearInterval(id); const opp = turn === 'w' ? 'b' : 'w'; finish(canMate(c.fen(), opp) ? (opp === 'w' ? '1-0' : '0-1') : '1/2-1/2', 'zeit') } }, 100)
    return () => clearInterval(id)
  }, [moves, over, mood])
  // Das Ergebnis erscheint kurz nach dem letzten Zug, damit die Schlussstellung zu sehen ist.
  useEffect(() => { if (!over) return; setWin(null); setMenu(false); const t = setTimeout(() => setCard(true), over.reason === 'aufgabe' || over.reason === 'einigung' ? 250 : 1100); return () => clearTimeout(t) }, [over])
  // „Spielen“ in der Leiste führt auf dieselbe Adresse. Nach dem Ende soll dort trotzdem die Auswahl erscheinen.
  useEffect(() => { if (!over) return; const f = (e: MouseEvent) => { if ((e.target as Element).closest?.('a[href="#/spielen"]')) update((s) => { s.live = null }) }; document.addEventListener('click', f); return () => document.removeEventListener('click', f) }, [over])
  const undo = () => { think.current?.abort(); const n = moves.slice(0, two || turn !== me ? -1 : -2); if (!two && !n.length && me === 'b' && moves.length < 2) return; cur.current.moves = n; since.current = Date.now(); asked.current = Math.min(asked.current, n.length); setErr(''); setTip(null); setMood('froh'); help(); setMoves(n); setAt(n.length); save(n); setRated((x) => Object.fromEntries(Object.entries(x).filter(([k]) => +k < n.length))) }
  // Im Vollbild ist die Sprechblase weg. Eine Antwort auf eine Frage erscheint dort trotzdem kurz.
  const [reply, setReply] = useState(''), answer = (t: string) => { setSay(t); setReply(t) }
  useEffect(() => { if (!reply) return; const t = setTimeout(() => setReply(''), 4000); return () => clearTimeout(t) }, [reply])
  const draw = async () => {
    setMenu(false); if (two) { if (await ask('Seid ihr euch über das Remis einig?', 'Remis')) finish('1/2-1/2', 'einigung'); return }
    if (moves.length < 20) return answer('Remis? Lass uns erst noch etwas spielen.')
    answer('Remis? Ich denke darüber nach …'); const v = (await engine.search(c.fen(), { movetime: 500 }).catch(() => null))?.lines[0]
    if (cur.current.over) return; if (cur.current.moves !== moves) return answer('Du hast schon gezogen, damit ist das Angebot vom Tisch.')
    if (v && v.mate === undefined && (v.cp ?? 0) * (me === 'w' ? 1 : -1) > -25) finish('1/2-1/2', 'einigung'); else answer('Nein danke, ich spiele weiter.')
  }
  const hint = async () => { help(); const f = c.fen(), a = await engine.search(f, { movetime: 600 }).catch(() => null); if (a?.best) setTip(f + '|' + a.best) }
  const resign = async () => { if (!moves.length) { update((s) => { s.live = null }); return } if (await ask('Partie wirklich aufgeben?', 'Partie aufgeben')) { const w = two ? turn : me; finish(w === 'w' ? '0-1' : '1-0', 'aufgabe') } }
  const level = blindOf(live.blind), [peek, setPeek] = useState(false), [miss, setMiss] = useState(''), blind: Blind | 0 = over || peek ? 0 : level, peeks = PEEKS - (live.peeks ?? 0)
  useEffect(() => { if (!peek) return; const t = setTimeout(() => setPeek(false), 3000); return () => clearTimeout(t) }, [peek])
  const look = () => { if (peek || peeks < 1) return; setPeek(true); update((s) => { if (s.live) s.live.peeks = (s.live.peeks ?? 0) + 1 }) }
  const typed = (text: string) => { const m = readMove(c.fen(), text); if (!m) { setMiss(`„${text}“ ist hier kein eindeutiger, möglicher Zug.`); sound('bad'); return false } push(m.from + m.to + (m.promotion ?? '')); return true }
  const [full, toggleFull] = useFull('spiel', !over)
  const who = (k: 'w' | 'b') => two ? (k === 'w' ? 'Weiß' : 'Schwarz') : k === me ? 'Du' : bot.name
  const [typing, reads] = useTyped(!level && !over && at === moves.length && (two || turn === me), c.fen(), typed)
  const talk = !two && (!full || coach || level > 0 || !!reply)
  const player = (k: 'w' | 'b') => { const bots = !two && k !== me; return <div className={'player' + (turn === k && !over ? ' on' : '')}>{bots && !talk ? <Portrait look={bot.look} size={44} /> : <i className={'av ' + k} style={{ backgroundImage: pieceUrl(st.pieces, k + 'K') }} />}
    <span className="who-p"><span><b>{who(k)}</b>{bots && <small>{lv.elo}</small>}{bots && !over && turn === foe && <span className="dots" aria-label="denkt nach"><i /><i /><i /></span>}</span>{!blind && <Taken fen={shown.fen()} side={k} />}</span>
    {live.base > 0 && <time className={(left(k) < 20 ? 'low ' : '') + (turn === k && !over ? 'run' : '')}>{clock(left(k))}</time>}</div> }
  const won = over && over.result === (me === 'w' ? '1-0' : '0-1'), best = tip?.startsWith(c.fen() + '|') ? tip.split('|')[1] : null, arrows: Arrow[] = best && at === moves.length ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'hint' }] : [], canMove = !over && at === moves.length
  const rev = over ? reviewOf(all.games.find((g) => g.id === live.id)) : null, seen = rev ? rev.moves[at - 1] : rated[at - 1], marks: Record<number, Verdict> = rev ? Object.fromEntries(rev.moves.map((m) => [m.ply, m.verdict])) : Object.fromEntries(Object.entries(rated).map(([k, m]) => [k, m.verdict]))
  const quit = (to: string) => { updateNow((s) => { s.live = null }); go(to) }
  const replayGame = () => { if (two) quit('spielen'); else startGame({ level: live.level, color: foe, time: live.base ? `${live.base / 60}+${live.inc}` : 'frei', mode, fen: live.fen, blind: level }) }
  const facts = over && { tone: over.result === '1/2-1/2' ? '' : two || won ? 'good' : 'bad', reason: REASON[over.reason], delta: over.delta, title: two ? (over.result === '1/2-1/2' ? 'Remis' : over.result === '1-0' ? 'Weiß gewinnt' : 'Schwarz gewinnt') : over.result === '1/2-1/2' ? 'Remis' : won ? 'Du hast gewonnen' : 'Du hast verloren' }
  const exits = (view: boolean) => <div className="exits">{moves.length > 0 && <button className="btn main cta" onClick={() => quit(`review/${live.id}`)}><GraduationCap size={18} />Partie analysieren</button>}<button className="btn big" onClick={replayGame}><RotateCcw size={18} />{two ? 'Neue Partie' : 'Nochmal spielen'}</button>{view && <button className="btn big" onClick={() => setCard(false)}><Eye size={18} />Partie ansehen</button>}<button className="btn big" onClick={() => quit('start')}><House size={18} />Zurück zum Hauptmenü</button></div>
  return <><Head title={two ? 'Zu zweit' : coach ? 'Mit Trainer' : bot.name}>{!over && <button className="icon" aria-label="Vollbild" title="Vollbild" onClick={toggleFull}><Maximize2 size={19} /></button>}</Head><div className={'play-grid game' + (full ? ' vollbild' : '')}>
    {full && <button className="icon shrink" aria-label="Vollbild verlassen" title="Vollbild verlassen" onClick={toggleFull}><Minimize2 size={19} /></button>}
    {talk && <Bubble who={coach ? <Mascot size={78} mood={mood} /> : <Portrait look={bot.look} size={76} />}>{level > 0 && !over && sans.length > 0 && <b>{moveNo(sans.length - 1)} <San san={sans.at(-1)!} /></b>}<Txt>{say}</Txt></Bubble>}
    <div className="board-col">
      {player(flip ? 'w' : 'b')}
      <Board fen={shown.fen()} flip={flip} movable={canMove ? (two ? turn : me) : null} onMove={(m: BoardMove) => push(m.from + m.to + (m.promotion ?? ''))} last={at ? moves[at - 1] : undefined} arrows={arrows} badge={seen ? badgeOf(seen) : undefined} blind={blind} seen={me} onMiss={blind ? (a, b) => { sound('bad'); setMiss(b ? `Von ${a} nach ${b} geht es nicht.` : `Auf ${a} steht keine deiner Figuren.`) } : undefined} />
      {typing && <output className="typed"><Keyboard size={16} /><b>{typing}</b><small>{reads ? 'Enter spielt den Zug' : 'noch kein eindeutiger Zug'}</small></output>}
      {level > 0 && !over && <Entry ready={canMove && turn === me} miss={miss} peeks={peeks} peek={peek} onLook={look} onMove={typed} />}
      {player(flip ? 'b' : 'w')}
    </div>
    <section className="panel" aria-label="Partie">
      {over ? <Outcome {...facts!} />
        : <div className="gamebar"><button onClick={() => setMenu(true)}><Menu size={26} />Optionen</button><button onClick={resign}><Flag size={26} />{moves.length ? 'Aufgeben' : 'Abbrechen'}</button><button disabled={!canMove || (!two && turn !== me)} onClick={hint}><Lightbulb size={26} />Hinweis</button><button disabled={moves.length < (two || me === 'w' ? 1 : 2)} onClick={undo}><Undo2 size={26} />Rückgängig</button></div>}
      {err && !over && <div className="stack"><p className="error" role="alert">{err}</p><button className="btn" onClick={() => { setErr(''); setAgain(again + 1) }}>Noch einmal</button></div>}
      {over && job?.id === live.id && <JobBar job={job} onRetry={() => void analyseGame(live.id, true)} />}
      {rev && <Summary rev={rev} names={{ w: who('w'), b: who('b') }} me={two ? undefined : me} onPick={(p) => { setAt(p + 1); setWin(p) }} />}
      {over && <>{exits(false)}<button className="btn quiet" onClick={() => quit('spielen')}>Andere Partie einrichten</button></>}
      {name && <p className="opening"><span className="tag">{name.eco}</span>{germanName(name.name)}</p>}
      {!sans.length && <p className="muted small wide-n">Ziehe eine Figur oder tippe den Zug, zum Beispiel e4 oder Sf3, und drücke Enter.</p>}
      <MoveList sans={sans} at={at} marks={marks} onPick={(p) => { setAt(p); if (rev) setWin(p - 1) }} />
      <Nav onFirst={() => setAt(0)} onPrev={() => setAt(Math.max(0, at - 1))} onNext={() => setAt(Math.min(moves.length, at + 1))} onLast={() => setAt(moves.length)} />
    </section>
    {over && card && <Dialog title="Partie beendet" calm onClose={() => setCard(false)}><div className="stack ending"><Outcome {...facts!} art /><p className="muted">{two ? '' : `Gegen ${bot.name}, `}{plural(Math.ceil(moves.length / 2), 'Zug', 'Züge')}{name ? `, ${germanName(name.name)}` : ''}. {moves.length ? 'Die Partie liegt im Archiv.' : ''}</p>{exits(true)}</div></Dialog>}
    {win !== null && rev && <MoveDialog review={rev} fens={fens} ply={win} flip={flip} onPly={(p) => { setWin(p); setAt(p + 1) }} onClose={() => setWin(null)} onBoard={() => quit(`review/${live.id}/zuege/${win}`)} />}
    {menu && <Dialog title="Optionen" onClose={() => setMenu(false)}><div className="menu"><button onClick={() => { setFlip(!flip); setMenu(false) }}><FlipVertical2 size={24} /><span>Brett drehen</span></button><button disabled={!two && turn !== me} onClick={draw}><Handshake size={24} /><span>Remis anbieten</span></button>{!over && <button onClick={() => { toggleFull(); setMenu(false) }}>{full ? <Minimize2 size={24} /> : <Maximize2 size={24} />}<span>{full ? 'Vollbild verlassen' : 'Vollbild'}</span></button>}<button onClick={() => update((s) => { s.settings.sound = !s.settings.sound })}><Volume2 size={24} /><span>{st.sound ? 'Ton ausschalten' : 'Ton einschalten'}</span></button>{!two && <button onClick={() => { if (!st.speak) unlockSpeech(); update((s) => { s.settings.speak = !s.settings.speak }) }}><Speech size={24} /><span>{st.speak ? 'Züge nicht mehr vorlesen' : 'Züge des Gegners vorlesen'}</span></button>}{!over && !two && <button onClick={() => { update((s) => { if (s.live) s.live.blind = level ? 0 : 3 }); setMenu(false) }}>{level ? <Eye size={24} /> : <EyeOff size={24} />}<span>{level ? 'Figuren zeigen' : 'Figuren verbergen'}</span></button>}<a href="#/design"><Paintbrush size={24} /><span>Design und Töne</span></a>{!over && <a href="#/start"><House size={24} /><span>Zum Hauptmenü, später weiterspielen</span></a>}</div>{mode === 'bot' && <p className="muted small">Hinweise und zurückgenommene Züge nehmen die Partie aus der Wertung.</p>}</Dialog>}
  </div></>
}

const Outcome = ({ tone, title, reason, delta, art }: { tone: string; title: string; reason: string; delta?: number; art?: boolean }) => <div className={'result ' + tone + (art ? ' stage-r' : '')} role="status">{art && <Scene name={tone === 'good' ? 'sieg' : tone === 'bad' ? 'niederlage' : 'remis'} />}<h2>{title}</h2><p>{reason}</p>{delta !== undefined && <b>{delta > 0 ? '+' : delta < 0 ? '−' : '±'}{Math.abs(delta)} Wertung</b>}</div>

/** Züge tippen: „Sf3“ oder „e2e4“ und Enter. Gilt nur, solange kein Eingabefeld und kein Fenster offen ist. */
function useTyped(on: boolean, fen: string, play: (t: string) => boolean): [string, boolean] {
  const [text, setText] = useState(''), ref = useRef({ text, play }); ref.current = { text, play }
  useEffect(() => { setText('') }, [on, fen])
  useEffect(() => {
    if (!on) return
    const f = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      const t = ref.current.text
      if (t && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!ref.current.play(t)) setText('') } else if (t && e.key === 'Escape') setText(''); else if (t && e.key === 'Backspace') { e.preventDefault(); setText(t.slice(0, -1)) } else if (/^[a-hA-H1-8KDTLSQRNklstdqrnxoO0=-]$/.test(e.key)) setText((t + e.key).slice(0, 8))
    }
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true)
  }, [on])
  return [text, !!text && !!readMove(fen, text)]
}

/** Eingabezeile im Blindschach: Zug eintippen oder kurz auf das Brett schauen. */
function Entry({ ready, miss, peeks, peek, onLook, onMove }: { ready: boolean; miss: string; peeks: number; peek: boolean; onLook: () => void; onMove: (t: string) => boolean }) {
  const [text, setText] = useState('')
  return <form className="entry" onSubmit={(e) => { e.preventDefault(); if (ready && text.trim() && onMove(text)) setText('') }}><input aria-label="Zug eingeben" placeholder="Zug, z. B. Sf3" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn" disabled={!ready || !text.trim()}>Ziehen</button><button type="button" className="btn" disabled={peek || peeks < 1} onClick={onLook}><Eye size={16} />Blick ({peeks})</button>
    {miss && <p role="status">{miss}</p>}</form>
}
