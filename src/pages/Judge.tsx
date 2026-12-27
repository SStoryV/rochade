import { useMemo, useState } from 'react'
import { ArrowRight, Microscope, Play, RotateCcw } from '../components/icons.tsx'
import { Board } from '../components/Board.tsx'
import { Wait } from '../components/Art.tsx'
import { EvalBar, Head, San } from '../components/common.tsx'
import { Empty, Finish, Podium, Stat } from '../components/ui.tsx'
import { factsOf } from '../chess/facts.ts'
import { fmtPawns, JUDGE, pickJudged, pointsFor, ROUND, verdictOf, type Judged } from '../chess/urteil.ts'
import { pvToSan } from '../chess/uci.ts'
import { useData } from '../data.ts'
import { count, noteRun, update, useStore } from '../state/store.ts'
import { plural, sound, useKeys, useTraining } from '../ui.ts'

const KEY = 'urteil', CHOICES = ['2', '1', '0', '-1', '-2']
/** Stellung einschätzen: zehn Stellungen, fünf Urteile, danach die Bewertung von Stockfish. */
export default function Judge() {
  useTraining('analyse')
  const d = useData<Judged>('urteile'), s = useStore(), [n, setN] = useState(0), best = s.runs[KEY]
  if (d === undefined) return <Wait />
  if (!d) return <><Head title="Stellung einschätzen" /><Empty icon={Microscope} title="Die Stellungen konnten nicht geladen werden" text="Öffne die Seite noch einmal, sobald die App vollständig geladen ist." /></>
  if (!n) return <><Head title="Stellung einschätzen" text="Wer steht besser und warum?" /><Podium hue="auswerten" art="analyse" title="Dein Urteil gegen Stockfish" text="Du siehst eine Stellung aus einem Kurs oder einer Meisterpartie und entscheidest, wer besser steht." stats={<><Stat label="Bestwert" value={best ? `${best.best} von ${ROUND * 2}` : '–'} /><Stat label="Runden" value={best?.last.length ?? 0} /></>}><button className="btn main" onClick={() => setN(1)}><Play size={17} />Runde starten</button></Podium>
    <ol className="howto"><li><b>Schau in Ruhe</b>Material, Königssicherheit, aktive Figuren, Bauern. Es läuft keine Uhr.</li><li><b>Urteile in fünf Stufen</b>Zwei Punkte für das genaue Urteil, einer, wenn du nur eine Stufe daneben liegst.</li><li><b>Lies die Begründung</b>Danach siehst du das Urteil der Engine und woran man die Stellung erkennt.</li></ol>
    <p className="muted small">{ROUND} Stellungen je Runde aus {d.positions.length.toLocaleString('de-DE')}, gerechnet mit {d.source}.</p></>
  return <Round key={n} d={d} again={() => setN(n + 1)} />
}

function Round({ d, again }: { d: Judged; again: () => void }) {
  const list = useMemo(() => pickJudged(d.positions, ROUND), []), s = useStore(), [i, setI] = useState(0), [pick, setPick] = useState<number | null>(null), [pts, setPts] = useState<number[]>([]), [over, setOver] = useState<{ record: boolean } | null>(null)
  const [fen, v, source, uci] = list[i], real = verdictOf(v), black = fen.split(' ')[1] === 'b', facts = useMemo(() => factsOf(fen), [fen]), total = pts.reduce((a, b) => a + b, 0)
  const say = (k: number) => { if (pick !== null) return; const p = pointsFor(k, real); setPick(k); setPts([...pts, p]); sound(p === 2 ? 'good' : p ? 'tap' : 'bad') }
  const on = () => { if (pick === null) return; if (i + 1 < list.length) { setI(i + 1); setPick(null); return } let record = false; update((x) => { record = noteRun(x, KEY, total); count(x, 'sprint') }); setOver({ record: record && total > 0 }); sound('end') }
  useKeys(over ? {} : { Enter: on, ...Object.fromEntries(CHOICES.map((c, k) => [String(k + 1), () => say(+c)])) })
  if (over) return <><Head title="Stellung einschätzen" /><Finish art={over.record ? 'sieg' : 'analyse'} title={over.record ? 'Neuer Bestwert' : 'Runde beendet'} text={total >= ROUND * 1.5 ? 'Du liest Stellungen sehr sicher.' : total >= ROUND ? 'Meist richtig. Achte bei den übrigen auf Könige und aktive Figuren.' : 'Vergleiche zuerst Material, dann Königssicherheit, dann Aktivität.'} stats={<><Stat label="Punkte" value={`${total} von ${ROUND * 2}`} /><Stat label="Genau richtig" value={pts.filter((x) => x === 2).length} /><Stat label="Bestwert" value={s.runs[KEY]?.best ?? total} /></>}><button className="btn main" onClick={again}><RotateCcw size={16} />Noch eine Runde</button><a className="btn" href="#/training">Andere Übung</a></Finish></>
  const san = pvToSan(fen, [uci], 1)[0]
  return <><Head title="Stellung einschätzen" text={`Stellung ${i + 1} von ${list.length}`} /><div className="play-grid"><div className={'board-col' + (pick !== null ? ' with-eval' : '')}>{pick !== null && <EvalBar score={{ cp: Math.round(v * 100) }} flip={false} />}<Board fen={fen} arrows={pick !== null ? [{ from: uci.slice(0, 2), to: uci.slice(2, 4), tone: 'best' }] : []} />
    <div className="under"><span className="turn"><i className={black ? 'b' : 'w'} />{black ? 'Schwarz' : 'Weiß'} am Zug</span><span className="muted">{plural(total, 'Punkt', 'Punkte')}</span></div></div>
    <section className="panel" aria-label="Urteil"><h2>Wer steht besser?</h2>
      <div className="judge">{CHOICES.map((c, k) => <button key={c} disabled={pick !== null} data-ok={pick !== null && +c === real || undefined} className={pick === null ? '' : +c === real ? 'ok' : +c === pick ? 'no' : ''} onClick={() => say(+c)}><kbd>{k + 1}</kbd>{JUDGE[c]}</button>)}</div>
      <div aria-live="polite" className="stack">{pick === null ? <p className="muted">Zähle erst das Material, dann schau auf Könige, Entwicklung und Bauern.</p> : <><p className="lead">{pick === real ? 'Genau richtig.' : Math.abs(pick - real) === 1 ? 'Knapp daneben.' : 'Das täuscht.'} Stockfish: {fmtPawns(v)}, bester Zug <San san={san} />.</p>
        <div><h3>Was auf dem Brett zu sehen ist</h3><ul className="clues">{facts.map((f) => <li key={f.text} className={f.side ?? ''}>{f.text}</li>)}</ul></div><p className="muted small">Aus: {source}</p></>}</div>
      {pick !== null && <div className="actions"><button className="btn main" onClick={on}>{i + 1 < list.length ? 'Weiter' : 'Zum Ergebnis'}<ArrowRight size={16} /></button><a className="btn" href={`#/analyse/fen/${fen}`}><Microscope size={16} />Analysieren</a></div>}
    </section></div></>
}
