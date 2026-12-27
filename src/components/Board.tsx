import { pieceUrl } from '../web.ts'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { useStore } from '../state/store.ts'
import { boardStyle, liftSound } from '../ui.ts'
import { VERDICT, type Verdict } from '../chess/classify.ts'
import { VIcon } from './VerdictIcon.tsx'
import { ArrowShape, type Tone } from './Arrows.tsx'

export interface BoardMove { from: string; to: string; promotion?: string }
export interface Arrow { from: string; to: string; tone?: Tone }
interface Props {
  fen: string; flip?: boolean; movable?: 'w' | 'b' | 'both' | null; onMove?: (m: BoardMove) => void
  last?: string; arrows?: Arrow[]; marks?: string[]; /** Feldkontrolle: wer auf ein Feld wirkt. */ tint?: Partial<Record<string, 'w' | 'b' | 'n'>>; hint?: string; badge?: { square: string; verdict: Verdict }
  /** Übungen mit eigenen Regeln: meldet nur das angetippte Feld. */
  onTap?: (sq: string) => void
  /** Blindschach: 1 verdeckt den Gegner, 2 zeigt nur Steine, 3 verbirgt alles. seen ist die eigene Farbe. */
  blind?: 0 | 1 | 2 | 3; seen?: 'w' | 'b'
  /** Meldet einen Zugversuch, der nicht geht. to fehlt, wenn auf dem Feld keine eigene Figur steht. */
  onMiss?: (from: string, to?: string) => void
  /** Aufbaumodus: Figuren frei setzen, ohne Regelprüfung. */
  setup?: { onPlace: (sq: string) => void; onDrag: (from: string, to: string | null) => void }
}
interface Piece { id: number; sq: string; code: string }
const FILES = 'abcdefgh'
const NAMES: Record<string, string> = { K: 'König', Q: 'Dame', R: 'Turm', B: 'Läufer', N: 'Springer', P: 'Bauer' }

function piecesOf(fen: string) {
  const out: { sq: string; code: string }[] = []
  fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else out.push({ sq: FILES[f++] + (8 - r), code: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase() }) } })
  return out
}
const dist = (a: string, b: string) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(+a[1] - +b[1])

export function Board({ fen, flip = false, movable = null, onMove, last, arrows = [], marks = [], tint, hint, badge, setup, onTap, blind = 0, seen, onMiss }: Props) {
  const { settings: st } = useStore()
  const el = useRef<HTMLDivElement>(null), track = useRef<{ next: number; list: Piece[]; gone: Piece[]; fen: string }>({ next: 0, list: [], gone: [], fen: '' })
  const [sel, setSel] = useState<string | null>(null), [promo, setPromo] = useState<{ from: string; to: string } | null>(null)
  const [drawn, setDrawn] = useState<Arrow[]>([]), [spots, setSpots] = useState<string[]>([])
  const drag = useRef<{ sq: string; id: number; node: HTMLElement; moved: boolean; was: boolean; touch: boolean; x: number; y: number } | null>(null), right = useRef<string | null>(null), instant = useRef<number>(-1)
  const [over, setOver] = useState<string | null>(null)

  const pieces = useMemo(() => {
    const t = track.current
    if (t.fen === fen) return t.list
    const want = piecesOf(fen), free = new Map(t.list.map((p) => [p.sq, p])), out: Piece[] = [], open: typeof want = []
    for (const w of want) { const p = free.get(w.sq); if (p?.code === w.code) { out.push(p); free.delete(w.sq) } else open.push(w) }
    for (const w of open) {
      // Eine Umwandlung ist derselbe Stein: Der Bauer läuft auf die letzte Reihe und ist dort eine Dame. Zurückgenommen geht es ebenso.
      const cand = [...free.values()].filter((p) => p.code === w.code || (p.code[0] === w.code[0] && dist(p.sq, w.sq) <= 2 && ((p.code[1] === 'P' && /[18]/.test(w.sq[1]) && /[27]/.test(p.sq[1])) || (w.code[1] === 'P' && /[18]/.test(p.sq[1]) && /[27]/.test(w.sq[1])))))
        .sort((a, b) => +(b.code === w.code) - +(a.code === w.code) || dist(a.sq, w.sq) - dist(b.sq, w.sq))[0]
      if (cand) { free.delete(cand.sq); out.push({ ...cand, ...w }) } else out.push({ id: t.next++, ...w })
    }
    // Geschlagene Steine blenden aus. Beim Sprung in eine ganz andere Stellung verschwinden sie einfach.
    t.gone = t.fen && free.size <= 2 ? [...free.values()] : []
    t.list = out.sort((a, b) => a.id - b.id); t.fen = fen
    return t.list
  }, [fen])

  const chess = useMemo(() => { try { return new Chess(fen) } catch { return null } }, [fen])
  const turn = fen.split(' ')[1] as 'w' | 'b'
  const active = !!onMove && !!chess && (movable === 'both' || movable === turn)
  const legal = useMemo(() => (sel && active && chess ? chess.moves({ square: sel as Square, verbose: true }) : []), [sel, active, chess])
  const checkSq = chess?.inCheck() ? pieces.find((p) => p.code === turn + 'K')?.sq : undefined, mate = !!checkSq && !!chess?.isCheckmate()
  useEffect(() => { setSel(null); setPromo(null); setDrawn([]); setSpots([]); setOver(null) }, [fen])
  // Der ziehende Stein liegt über allen anderen und hebt sich auf halbem Weg ein wenig vom Brett.
  const stood = useRef(new Map<number, string>())
  useLayoutEffect(() => {
    const was = stood.current, went = pieces.filter((p) => was.has(p.id) && was.get(p.id) !== p.sq && p.id !== instant.current); stood.current = new Map(pieces.map((p) => [p.id, p.sq]))
    if (!st.animation || went.length > 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const p of went) { const n = el.current!.querySelector<HTMLElement>(`[data-id="${p.id}"]`); n?.animate?.([{ zIndex: 3 }, { zIndex: 3 }], 240); n?.firstElementChild?.animate?.([{ scale: 1 }, { scale: 1.09, offset: 0.45 }, { scale: 1 }], { duration: 240, easing: 'ease-in-out' }) }
  }, [pieces])

  const pos = (sq: string) => { const f = FILES.indexOf(sq[0]), r = 8 - +sq[1]; return flip ? [7 - f, 7 - r] : [f, r] }
  const at = (e: { clientX: number; clientY: number }) => {
    const b = el.current!.getBoundingClientRect(), x = Math.floor(((e.clientX - b.left) / b.width) * 8), y = Math.floor(((e.clientY - b.top) / b.height) * 8)
    return x < 0 || y < 0 || x > 7 || y > 7 ? null : FILES[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y)
  }
  const tryMove = (from: string, to: string) => {
    if (!active || !chess) return false
    const ms = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to)
    if (!ms.length) return false
    if (ms[0].promotion) setPromo({ from, to }); else onMove!({ from, to })
    setSel(null); return true
  }
  const place = (n: HTMLElement, sq: string) => { const [x, y] = pos(sq); n.style.transform = `translate(${x * 100}%, ${y * 100}%)` }
  useLayoutEffect(() => { instant.current = -1 })

  const down = (e: React.PointerEvent) => {
    const sq = at(e); if (!sq || promo) return
    if (e.button === 2) { right.current = sq; return }
    if (e.button !== 0) return
    if (onTap) return onTap(sq)
    setDrawn([]); setSpots([])
    const p = pieces.find((x) => x.sq === sq)
    if (setup && !p) { setup.onPlace(sq); return }
    if (!setup && sel && sel !== sq && tryMove(sel, sq)) return
    const mine = setup ? !!p : !!p && active && p.code[0] === turn
    if (!mine) { if (active) onMiss?.(sel ?? sq, sel ? sq : undefined); setSel(null); return }
    const node = el.current!.querySelector<HTMLElement>(`[data-id="${p!.id}"]`)!
    drag.current = { sq, id: p!.id, node, moved: false, was: sel === sq, touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY }
    if (!setup) { setSel(sq); if (sel !== sq) liftSound() }
    el.current!.setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) { if (sel && e.pointerType === 'mouse') { const o = at(e); if (o !== over) setOver(o) } return }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.moved = true
    const b = el.current!.getBoundingClientRect(), s = b.width / 8
    d.node.classList.add('drag'); if (d.touch) d.node.classList.add('touch'); d.node.style.transform = `translate(${e.clientX - b.left - s / 2}px, ${e.clientY - b.top - s / 2}px)`
    const o = at(e); if (o !== over) setOver(o)
  }
  const up = (e: React.PointerEvent) => {
    if (e.button === 2 && right.current) {
      const from = right.current, to = at(e); right.current = null
      if (!to) return
      if (from === to) setSpots((s) => (s.includes(to) ? s.filter((x) => x !== to) : [...s, to]))
      else setDrawn((a) => (a.some((x) => x.from === from && x.to === to) ? a.filter((x) => x.from !== from || x.to !== to) : [...a, { from, to, tone: 'user' }]))
      return
    }
    const d = drag.current; drag.current = null; setOver(null)
    if (!d) return
    d.node.classList.remove('drag', 'touch')
    const to = at(e)
    if (!d.moved) { if (setup) setup.onPlace(d.sq); else if (d.was) setSel(null); return }
    if (setup) { place(d.node, d.sq); if (to !== d.sq) setup.onDrag(d.sq, to); return }
    if (to && to !== d.sq && tryMove(d.sq, to)) instant.current = d.id
    d.node.style.transition = 'none'; place(d.node, to && instant.current === d.id ? to : d.sq); void d.node.offsetWidth
    requestAnimationFrame(() => { d.node.style.transition = '' })
    // Wurde der Zug nicht angenommen (Übungsfehler), muss die Figur auf ihr Feld zurück.
    setTimeout(() => { const now = track.current.list.find((p) => p.id === d.id); if (now) place(d.node, now.sq) }, 60)
  }
  const cancel = () => { const d = drag.current; drag.current = null; setOver(null); if (d) { d.node.classList.remove('drag', 'touch'); place(d.node, d.sq) } }

  const sqStyle = (sq: string) => { const [x, y] = pos(sq); return { left: `${x * 12.5}%`, top: `${y * 12.5}%` } }
  const veiled = (code: string) => blind === 3 || (blind === 1 && code[0] !== seen)
  const label = `Schachbrett, ${turn === 'w' ? 'Weiß' : 'Schwarz'} am Zug. ` + (blind ? 'Blindschach, die übrigen Figuren sind verborgen. ' : '') + pieces.filter((p) => !veiled(p.code) && blind !== 2).map((p) => `${p.code[0] === 'w' ? 'Weiß' : 'Schwarz'} ${NAMES[p.code[1]]} ${p.sq}`).join(', ')
  const all = [...arrows, ...drawn]
  return (
    <div ref={el} className={`board${active || setup || onTap ? ' live' : ''}${blind ? ' blind b' + blind : ''}${onTap ? ' tap' : ''}${st.animation ? '' : ' still'}`} role="group" aria-label={label} data-fen={fen}
      style={boardStyle(st.board)}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onPointerLeave={() => { if (!drag.current && over) setOver(null) }} onContextMenu={(e) => e.preventDefault()}>
      {last && [last.slice(0, 2), last.slice(2, 4)].map((s, i) => <i key={'l' + i} className={'sq last ' + (i ? 'to' : 'from') + (badge && last.slice(2, 4) === badge.square ? ' v-' + badge.verdict : '')} style={sqStyle(s)} />)}
      {[...marks, ...spots].map((s, i) => <i key={'m' + i + s} className="sq mark" style={sqStyle(s)} />)}
      {tint && Object.entries(tint).map(([q, x]) => <i key={'t' + q} className={'sq tint ' + x} style={sqStyle(q)} />)}
      {hint && <i className="sq hint" style={sqStyle(hint)} />}
      {checkSq && !blind && <i key={'c' + fen} className={'sq check' + (mate ? ' mate' : '')} style={sqStyle(checkSq)} />}
      {sel && <i className="sq sel" style={sqStyle(sel)} />}
      {over && (setup || legal.some((m) => m.to === over)) && <i className="sq over" style={sqStyle(over)} />}
      {st.coords && [...Array(8)].map((_, i) => {
        const f = FILES[flip ? 7 - i : i], r = flip ? i + 1 : 8 - i
        return [<span key={'f' + i} className={`co file ${i % 2 ? 'on-light' : 'on-dark'}`} style={{ left: `${i * 12.5}%` }}>{f}</span>, <span key={'r' + i} className={`co rank ${i % 2 ? 'on-dark' : 'on-light'}`} style={{ top: `${i * 12.5}%` }}>{r}</span>]
      })}
      {!blind && track.current.gone.map((p) => { const [x, y] = pos(p.sq); return <div key={'g' + p.id + fen} className="ghost" style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }}><i style={{ backgroundImage: pieceUrl(st.pieces, p.code) }} /></div> })}
      {pieces.map((p) => { const [x, y] = pos(p.sq); return <div key={p.id} data-id={p.id} data-sq={p.sq} className={'pc' + (veiled(p.code) ? ' veil' : blind === 2 ? ' disc ' + p.code[0] : '') + (mate && p.sq === checkSq && !blind ? ' fallen' + (x === 7 ? ' left' : '') : '')} style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }}><i style={blind === 2 ? undefined : { backgroundImage: pieceUrl(st.pieces, p.code) }} /></div> })}
      {st.legal && !blind && legal.filter((m, i) => legal.findIndex((x) => x.to === m.to) === i).map((m) => <i key={m.to} className={`sq dot${m.captured ? ' cap' : ''}`} style={sqStyle(m.to)} />)}
      {all.length > 0 && <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
        {all.map((a, i) => { const [x1, y1] = pos(a.from), [x2, y2] = pos(a.to); return <ArrowShape key={i} x1={x1} y1={y1} x2={x2} y2={y2} tone={a.tone} /> })}
      </svg>}
      {badge && <b key={fen + badge.square + badge.verdict} className={`badge v-${badge.verdict}${pos(badge.square)[1] ? '' : ' top'}${pos(badge.square)[0] < 7 ? '' : ' edge'}`} style={sqStyle(badge.square)} role="img" aria-label={VERDICT[badge.verdict].label}><i /><VIcon v={badge.verdict} size={30} quiet /></b>}
      {promo && <div className="promo-veil" onPointerDown={(e) => { e.stopPropagation(); setPromo(null) }}>
        <div className="promo" style={{ left: `${pos(promo.to)[0] * 12.5}%`, ...(pos(promo.to)[1] === 0 ? { top: 0 } : { bottom: 0, flexDirection: 'column-reverse' }) }}>
          {['q', 'n', 'r', 'b'].map((k) => <button key={k} aria-label={`Umwandeln in ${NAMES[k.toUpperCase()]}`} title={NAMES[k.toUpperCase()]} style={{ backgroundImage: pieceUrl(st.pieces, `${turn}${k.toUpperCase()}`) }}
            onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); const p = promo; setPromo(null); onMove!({ ...p, promotion: k }) }} />)}
        </div>
      </div>}
    </div>
  )
}
