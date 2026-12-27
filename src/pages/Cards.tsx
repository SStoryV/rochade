import { titleOf } from '../chess/course.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Layers, Lightbulb, Play, RotateCcw, Timer, X } from '../components/icons.tsx'
import { Chess } from 'chess.js'
import { Board, type BoardMove } from '../components/Board.tsx'
import { Bar, Head, San, Seg, Txt } from '../components/common.tsx'
import { Finish, Podium, Section, Stat } from '../components/ui.tsx'
import { lineKey } from '../components/Trainer.tsx'
import { deal, deckOf, deckStats, type Depth, type OpeningCard } from '../chess/cards.ts'
import { moveNo } from '../chess/san.ts'
import { courses } from '../data.ts'
import { helped, review } from '../state/srs.ts'
import { beginLine, count, get, noteRun, update, useStore } from '../state/store.ts'
import { moveSound, plural, sound, toTop, useKeys, playClock } from '../ui.ts'

type Mode = 'runde' | 'lang' | 'zeit'
const MODES = { runde: { title: '10 Karten', size: 10, key: 'karten' }, lang: { title: '25 Karten', size: 25, key: 'karten-25' }, zeit: { title: 'Auf Zeit', size: 999, key: 'karten-zeit' } }, SECONDS = 120
/** Die letzte Auswahl gilt, solange die App offen ist. */
const memo: { src?: string; depth: Depth; mode: Mode } = { depth: 'alles', mode: 'runde' }

/** Eröffnungskarten: einzelne Stellungen aus den eigenen Kursen, ohne den Weg dorthin zu sehen. */
export default function Cards({ from = '' }: { from?: string }) {
  const s = useStore(), all = courses(), mine = all.filter((c) => s.repertoire.includes(c.id)), begun = all.filter((c) => c.lines.some((l) => s.srs[lineKey(l)]))
  const [src, setSrc] = useState(() => (all.some((c) => c.id === from) ? from : memo.src ?? (mine.length ? 'repertoire' : begun.length ? 'begonnen' : 'alle'))), [depth, setDepth] = useState<Depth>(memo.depth), [mode, setMode] = useState<Mode>(memo.mode), [n, setN] = useState(0)
  memo.depth = depth; memo.mode = mode; if (!from) memo.src = src
  const list = src === 'repertoire' ? mine : src === 'begonnen' ? begun : src === 'w' || src === 'b' ? all.filter((c) => c.side === src) : src === 'alle' ? all : all.filter((c) => c.id === src), ids = list.map((c) => c.id).join()
  const deck = useMemo(() => deckOf(list, depth), [ids, depth]), st = deckStats(deck, s.cards), per = useMemo(() => all.map((c) => ({ c, deck: deckOf([c]) })), [all]), best = s.runs[MODES[mode].key]?.best
  const start = () => { setN(n + 1); toTop() }
  if (n) return <Round key={n} deck={deck} mode={mode} again={start} leave={() => setN(0)} />
  const known = per.map((x) => ({ ...x, st: deckStats(x.deck, s.cards) })).filter((x) => x.st.fresh < x.st.all || mine.includes(x.c)).sort((a, b) => b.st.due - a.st.due || b.st.safe / b.st.all - a.st.safe / a.st.all)
  return <><Head title="Eröffnungskarten" text="Eine Stellung, ein Zug: Was sagt dein Kurs?" /><div className="with-side cards-s">
    <Podium hue="eroeffnungen" art="karten" title={st.due ? plural(st.due, 'Karte ist fällig', 'Karten sind fällig') : st.all - st.fresh ? 'Nichts ist fällig' : 'Einzelne Stellungen aus dem Kopf'} text={st.all - st.fresh ? 'Zuerst kommt, was fällig ist, danach neue Stellungen aus deiner Auswahl.' : 'Im Kurs siehst du die ganze Variante, hier nur eine Stellung. Du spielst den Kurszug aus dem Kopf.'} value={st.all ? st.safe / st.all : 0} note={`${st.safe} von ${st.all} sicher`} stats={<><Stat label="Jetzt fällig" value={st.due} /><Stat label="Sicher" value={st.safe} /><Stat label="Im Aufbau" value={st.open} /><Stat label="Noch neu" value={st.fresh} /></>} />
    <div className="stack">
      {known.length > 0 ? <Section title="Stand je Eröffnung" text="Antippen wählt den Kurs aus"><div className="rows pick-l">{known.map(({ c, st: x }) => <button key={c.id} aria-pressed={src === c.id} onClick={() => setSrc(c.id)}><span>{titleOf(c)}</span><Bar value={x.safe / x.all} /><small>{x.due ? `${x.due} fällig` : `${x.safe} von ${x.all}`}</small></button>)}</div></Section>
        : <ol className="howto"><li><b>Eine Stellung, ein Zug</b>Du siehst nicht, wie es dazu kam. So wie später in der Partie.</li><li><b>Gewusst kommt seltener</b>Nach 1, 3, 7 und mehr Tagen. Vergessenes schon nach zehn Minuten.</li><li><b>Beides kann stimmen</b>Führen zwei Kurse in dieselbe Stellung, gelten beide Züge.</li></ol>}
    </div>
    <section className="panel" aria-label="Runde einrichten">
      <label className="field"><span>Karten aus</span><select aria-label="Karten aus" value={src} onChange={(e) => setSrc(e.target.value)}>{mine.length > 0 && <option value="repertoire">Mein Repertoire</option>}{begun.length > 0 && <option value="begonnen">Begonnene Kurse</option>}<option value="alle">Alle Kurse</option><option value="w">Alle Kurse mit Weiß</option><option value="b">Alle Kurse mit Schwarz</option>{all.map((c) => <option key={c.id} value={c.id}>{titleOf(c)}</option>)}</select></label>
      <div className="field"><span>Wie tief</span><Seg label="Tiefe" value={depth} onChange={setDepth} items={[{ id: 'kurz', title: 'Bis Zug 5' }, { id: 'mittel', title: 'Bis Zug 8' }, { id: 'alles', title: 'Alles' }]} /></div>
      <div className="field"><span>Umfang</span><Seg label="Umfang" value={mode} onChange={setMode} items={(Object.keys(MODES) as Mode[]).map((id) => ({ id, title: MODES[id].title }))} /></div>
      <p className="muted small">{mode === 'zeit' ? 'Zwei Minuten, so viele richtige Karten wie möglich. Ohne Tipps.' : 'Zuerst kommt, was fällig ist, dann Neues. Was danebengeht, kommt am Ende noch einmal.'}</p>
      <button className="btn main cta" disabled={!deck.length} onClick={start}>{mode === 'zeit' ? <Timer size={18} /> : <Play size={18} />}{mode === 'zeit' ? 'Zeitlauf starten' : 'Runde starten'}</button>
      <p className="muted small">{deck.length ? best !== undefined ? `Bestwert: ${best}${mode === 'zeit' ? '' : ` von ${MODES[mode].size}`}` : 'Noch kein Bestwert' : 'Bis zu diesem Zug enthält die Auswahl keine Karten.'}</p>
    </section></div></>
}

interface Answer { card: OpeningCard; san: string; ok: boolean; tip: boolean; again: boolean }
function Round({ deck, mode, again, leave }: { deck: OpeningCard[]; mode: Mode; again: () => void; leave: () => void }) {
  const quick = mode === 'zeit', [cards, setCards] = useState(() => deal(deck, get().cards, MODES[mode].size).map((card) => ({ card, again: false }))), total = useRef(cards.length).current
  const [i, setI] = useState(0), [log, setLog] = useState<Answer[]>([]), [tip, setTip] = useState(0), [record, setRecord] = useState(false), [stop, setStop] = useState(false), noted = useRef(false), [end] = useState(() => playClock() + SECONDS * 1000), [left, setLeft] = useState(SECONDS)
  const c = cards[i]?.card, a = log[i], over = stop || i >= cards.length, firsts = log.filter((x) => !x.again), hits = firsts.filter((x) => x.ok).length, bad = firsts.filter((x) => !x.ok || x.tip)
  const next = () => { setI((x) => x + 1); setTip(0) }
  const play = (m: BoardMove) => {
    if (a || over) return
    const mv = new Chess(c.fen).move(m), uci = mv.from + mv.to + (mv.promotion ?? ''), ok = c.answers.some((x) => x.uci === uci), rep = cards[i].again
    moveSound(mv.san); setTimeout(() => sound(ok ? 'good' : 'bad'), 140); setLog([...log, { card: c, san: mv.san, ok, tip: tip > 0, again: rep }])
    beginLine(`line:${c.course.id}/${c.lineId}`); if (!rep) update((x) => { x.cards[c.key] = ok && tip ? helped(x.cards[c.key]) : review(x.cards[c.key], ok); count(x, 'karten') })
    if (!ok && !quick) setCards((x) => [...x, { card: c, again: true }])
  }
  useEffect(() => { if (!quick || over) return; const id = setInterval(() => { const l = Math.max(0, (end - playClock()) / 1000); setLeft(l); if (!l) setStop(true) }, 200); return () => clearInterval(id) }, [over])
  useEffect(() => { if (!over || noted.current) return; noted.current = true; toTop(); if (!firsts.length || (!quick && firsts.length < total)) return; sound(!quick && hits === total ? 'win' : 'end'); update((x) => { setRecord(noteRun(x, MODES[mode].key, hits)) }) }, [over])
  useEffect(() => { if (!a || over || (!a.ok && !quick)) return; const text = !quick && c.answers.find((x) => x.san === a.san)?.text, t = setTimeout(next, quick ? (a.ok ? 450 : 1600) : text ? 2600 : 900); return () => clearTimeout(t) }, [a])
  useKeys({ Enter: () => (over ? again() : a && next()), t: () => { if (!quick && !a && !over) setTip(Math.min(2, tip + 1)) } })
  if (over) return <><Head title="Eröffnungskarten" /><Finish art={record && hits > 0 ? 'sieg' : 'karten'} title={<>{record && hits > 0 ? 'Neuer Bestwert: ' : ''}{quick ? `${plural(hits, 'Karte', 'Karten')} in zwei Minuten` : `${hits} von ${firsts.length} richtig`}</>} text={hits < firsts.length ? 'Was daneben ging, kommt in den nächsten Runden früher wieder.' : 'Alles richtig. Diese Karten kommen jetzt seltener.'} stats={<>
    <Stat label="Aus dem Kopf" value={firsts.filter((x) => x.ok && !x.tip).length} /><Stat label="Mit Tipp" value={firsts.filter((x) => x.ok && x.tip).length} /><Stat label="Daneben" value={firsts.length - hits} /></>}>
    <button className="btn main" onClick={again}><RotateCcw size={16} />{quick ? 'Noch ein Lauf' : 'Nächste Runde'}</button><button className="btn" onClick={leave}>Zur Übersicht</button></Finish>
    {bad.length > 0 && <Section title="Das schaust du dir noch an" text="Antippen öffnet die Variante im Kurs"><div className="rows-card grid">{bad.map((x) => <a key={x.card.key} className="rowx" href={`#/eroeffnungen/kurs/${x.card.course.id}/${x.card.lineId}`}><span className="row-t"><b>{moveNo(x.card.way.length)} <San san={x.card.answers[0].san} />{!x.ok && <em>statt <San san={x.san} /></em>}</b><small>{titleOf(x.card.course)}, {x.card.line}</small></span></a>)}</div></Section>}</>
  const good = c.answers[0], shown = a?.ok ? c.answers.find((x) => x.san === a.san)! : good, why = a && !a.ok ? c.wrong.find((w) => w.san === a.san)?.text : undefined, fen = a ? (() => { const x = new Chess(c.fen); x.move(shown.san); return x.fen() })() : c.fen, rest = cards.length - total
  return <><Head title="Eröffnungskarten" /><div className="play-grid"><div className="board-col"><Board key={c.key + i} fen={fen} flip={c.side === 'b'} movable={a ? null : c.side} onMove={play} last={a ? shown.uci : c.last} hint={!a && tip ? good.uci.slice(0, 2) : undefined} arrows={!a && tip > 1 ? [{ from: good.uci.slice(0, 2), to: good.uci.slice(2, 4), tone: 'hint' }] : []} />
    <div className="under"><span className="turn"><i className={c.side} />{a ? (a.ok ? 'Richtig' : 'Nicht der Kurszug') : 'Du bist am Zug'}</span><span className="muted small">{quick ? `${Math.ceil(left)} s` : cards[i].again ? `Noch einmal, ${i - total + 1} von ${rest}` : `Karte ${i + 1} von ${total}`}</span></div></div>
    <section className={'panel' + (a ? '' : ' act-first')} aria-label="Karte"><Bar value={quick ? left / SECONDS : (i + (a ? 1 : 0)) / cards.length} />
      <div className="note" aria-live="polite">{a ? <><p className="lead">{a.ok ? <><Check size={20} className="c-good" /><San san={a.san} /></> : <><X size={20} className="c-bad" />Im Kurs steht <San san={good.san} /></>}</p>{why && <p><Txt>{why}</Txt></p>}{shown.text && <p><Txt>{shown.text}</Txt></p>}{a.ok && c.answers.length > 1 && <p className="muted small">Ebenfalls im Kurs: {c.answers.filter((x) => x !== shown).map((x) => <San key={x.san} san={x.san + ' '} />)}</p>}</>
        : <><p className="lead"><Layers size={18} />Wie geht es weiter?</p><p>{tip ? 'Diese Figur zieht. ' : 'Spiele den Zug, den dein Kurs hier vorsieht.'}</p></>}</div>
      {a && !quick && <p className="muted small way">{titleOf(c.course)}, {c.line}<br />{c.way.map((m, k) => <span key={k}>{k % 2 ? '' : moveNo(k) + ' '}<San san={m} /> </span>)}</p>}
      <div className="actions">{a && !a.ok && !quick ? <button className="btn main" autoFocus onClick={next}>Weiter<ArrowRight size={16} /></button> : !quick && <button className="btn" disabled={!!a || tip > 1} onClick={() => setTip(tip + 1)}><Lightbulb size={16} />{tip ? 'Zug zeigen' : 'Tipp'}</button>}{a && !a.ok && !quick && <a className="btn quiet" href={'#/analyse/fen/' + encodeURIComponent(c.fen)}>Analysieren</a>}<button className="btn quiet" onClick={() => (firsts.length ? setStop(true) : leave())}>Beenden</button></div>
      <p className="muted small">{hits} richtig, {firsts.length - hits} daneben</p></section></div></>
}
