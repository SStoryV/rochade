import { useEffect, useRef, useState } from 'react'
import { Crosshair, Play, RotateCcw } from '../components/icons.tsx'
import { Head, Seg } from '../components/common.tsx'
import { Stat } from '../components/ui.tsx'
import { START_FEN } from '../chess/tree.ts'
import { count, noteRun, update, useStore } from '../state/store.ts'
import { boardStyle, plural, sound, toTop, useTraining, playClock } from '../ui.ts'

const SECONDS = 30, FILES = 'abcdefgh', pickSquare = (not?: string) => { let s; do s = FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8)); while (s === not); return s }
/** 30 Sekunden: genanntes Feld auf dem leeren Brett antippen. */
export default function Coords() {
  useTraining('lernen')
  const s = useStore(), [side, setSide] = useState<'w' | 'b'>('w'), [run, setRun] = useState<{ end: number } | null>(null), [target, setTarget] = useState(''), [hits, setHits] = useState(0), [miss, setMiss] = useState(0), [flash, setFlash] = useState<{ sq: string; ok: boolean; n: number } | null>(null), [left, setLeft] = useState(SECONDS), [result, setResult] = useState<{ score: number; record: boolean } | null>(null)
  const now = useRef(0); now.current = hits
  const start = () => { setHits(0); setMiss(0); setResult(null); setFlash(null); setTarget(pickSquare()); setLeft(SECONDS); setRun({ end: playClock() + SECONDS * 1000 }); sound('start'); toTop(true) }
  useEffect(() => {
    if (!run) return
    const id = setInterval(() => { const l = Math.max(0, (run.end - playClock()) / 1000); setLeft(l); if (l > 0) return; clearInterval(id); let record = false; const score = now.current; update((x) => { record = noteRun(x, 'felder-' + side, score); count(x, 'felder') }); setResult({ score, record: record && score > 0 }); setRun(null); sound('end') }, 100)
    return () => clearInterval(id)
  }, [run])
  const tap = (e: React.PointerEvent) => {
    if (!run) return
    const b = e.currentTarget.getBoundingClientRect(), x = Math.floor(((e.clientX - b.left) / b.width) * 8), y = Math.floor(((e.clientY - b.top) / b.height) * 8), sq = FILES[side === 'w' ? x : 7 - x] + (side === 'w' ? 8 - y : y + 1), ok = sq === target
    setFlash({ sq, ok, n: Date.now() }); sound(ok ? 'move' : 'bad'); if (ok) { setHits(hits + 1); setTarget(pickSquare(target)) } else setMiss(miss + 1)
  }
  const pos = (sq: string) => { const f = FILES.indexOf(sq[0]), r = 8 - +sq[1]; return { left: `${(side === 'w' ? f : 7 - f) * 12.5}%`, top: `${(side === 'w' ? r : 7 - r) * 12.5}%` } }, best = s.runs['felder-' + side]
  return <><Head title="Koordinaten" text="Felder ohne Nachdenken finden" /><div className="play-grid">
    <div className="board-col"><div className={'board coords' + (run ? ' live' : '')} data-target={target} data-side={side} style={boardStyle(s.settings.board)} role="group" aria-label={`Leeres Brett aus Sicht von ${side === 'w' ? 'Weiß' : 'Schwarz'}`} onPointerDown={tap} data-fen={START_FEN}>{flash && <i key={flash.n} className={'sq flash ' + (flash.ok ? 'ok' : 'no')} style={pos(flash.sq)} />}{run && <b className="target" aria-live="assertive">{target}</b>}</div></div>
    <section className="panel" aria-label="Lauf"><div className="statgrid two-up"><Stat label="Treffer" value={hits} note={miss ? `${miss} daneben` : 'Noch keiner daneben'} /><Stat label="Zeit" value={run ? Math.ceil(left) + ' s' : SECONDS + ' s'} note={best?.best ? `Rekord ${best.best}` : 'Noch kein Rekord'} /></div>
      {result && <p className="lead" role="status">{result.record ? 'Neuer Rekord: ' : ''}{plural(result.score, 'Feld', 'Felder')} in {SECONDS} Sekunden.</p>}
      <p className="muted">Auf dem Brett erscheint ein Feldname. Tippe das passende Feld an. Wer Felder sofort erkennt, liest Notation und Varianten viel leichter.</p>
      {!run && <div className="field"><span>Brett aus Sicht von</span><Seg label="Sicht" value={side} onChange={setSide} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} /></div>}
      <div className="actions">{run ? <button className="btn" onClick={() => setRun(null)}>Abbrechen</button> : <button className="btn main cta" onClick={start}>{result ? <RotateCcw size={18} /> : <Play size={18} />}{result ? 'Noch einmal' : 'Lauf starten'}</button>}</div>
      {best?.last.length ? <div><h3>Letzte Läufe</h3><p className="tags">{best.last.slice(0, 8).map((r) => <span className="tag" key={r.at}><Crosshair size={12} />{r.score}</span>)}</p></div> : null}</section></div></>
}
