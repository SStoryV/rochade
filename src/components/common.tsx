import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, X } from './icons.tsx'
import { engine, type Analysis } from '../chess/engine.ts'
import { fmtScore, winPct, type Score } from '../chess/classify.ts'
import { fmtSan, fmtText } from '../chess/san.ts'
import type { Verdict } from '../chess/classify.ts'
import { VIcon } from './VerdictIcon.tsx'
import { NAG_TEXT } from '../chess/pgn.ts'
import type { GameTree, Node } from '../chess/tree.ts'
import { useStore } from '../state/store.ts'
import { back, useKeys, useRoute } from '../ui.ts'
import { parentOf } from '../nav.ts'

export function San({ san }: { san: string }) { return <>{fmtSan(san, useStore().settings.notation)}</> }
export function Txt({ children }: { children: string }) { return <>{fmtText(children, useStore().settings.notation)}</> }

export function Seg<T extends string>({ value, onChange, items, label, className = '' }: { className?: string; value: T; onChange: (v: T) => void; items: { id: T; title: ReactNode }[]; label: string }) {
  return <div className={'seg ' + className} role="radiogroup" aria-label={label}>{items.map((i) => <button key={i.id} role="radio" aria-checked={i.id === value} className={i.id === value ? 'on' : ''} onClick={() => onChange(i.id)}>{i.title}</button>)}</div>
}
/** Einheitlicher Seitenkopf: Zurück, Brotkrume, Titel, Untertitel, Werkzeuge. */
/** deck: Auf dem Handy stehen die Knöpfe gleich breit nebeneinander, Symbol über Text. */
export function Head({ title, text, children, onBack, deck }: { title: string; text?: string; children?: ReactNode; onBack?: () => void; deck?: boolean }) {
  const up = parentOf(useRoute())
  return <header className={'head' + (up?.top ? ' top' : '')}>{up && <button className="icon back" aria-label="Zurück" onClick={onBack ?? back}><ArrowLeft size={22} /></button>}<div className="ttl">{up && <a className="crumb" href={'#/' + up.path}>{up.title}</a>}<h1>{title}</h1>{text && <p>{text}</p>}</div>{children && <div className={'row tools' + (deck ? ' deck' : '')}>{children}</div>}</header>
}
export function Bar({ value, tone = '' }: { value: number; tone?: string }) { return <div className={'bar ' + tone} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div> }

/** calm: Beim Öffnen ist kein Knopf vorgewählt. Ein Feld mit data-first bekommt sofort den Cursor, autoFocus wirkt in Dialogen nicht. */
export function Dialog({ title, onClose, children, calm }: { title: string; onClose: () => void; children: ReactNode; calm?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.querySelector<HTMLElement>(calm ? '.dlg' : '[data-first]')?.focus() }, [])
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current!.close() }} aria-label={title}>
    <div className="dlg" tabIndex={calm ? -1 : undefined}><div className="dlg-head"><h2>{title}</h2><button className="icon" aria-label="Schließen" onClick={() => ref.current!.close()}><X size={18} /></button></div>{children}</div>
  </dialog>
}

/** Laufende Analyse der aktuellen Stellung. Ein Stellungswechsel bricht die alte Suche ab. */
export function useAnalysis(fen: string, on: boolean, opts: { multipv?: number; depth?: number } = {}) {
  const [a, set] = useState<{ fen: string; data: Analysis; error?: string }>({ fen: '', data: { lines: [], best: null } })
  const { multipv = 1, depth = 24 } = opts
  useEffect(() => {
    if (!on) return
    const ac = new AbortController()
    const t = setTimeout(() => engine.search(fen, { depth, multipv, signal: ac.signal, onUpdate: (data) => { if (!ac.signal.aborted) set({ fen, data }) } }).catch((e: Error) => set({ fen, data: { lines: [], best: null }, error: e.message })), 120)
    return () => { clearTimeout(t); ac.abort() }
  }, [fen, on, multipv, depth])
  return on && a.fen === fen ? { ...a.data, error: a.error } : { lines: [], best: null, error: undefined }
}

export function EvalBar({ score, flip }: { score?: Score; flip?: boolean }) {
  const [keep, setKeep] = useState<Score>({ cp: 0 })
  useEffect(() => { if (score) setKeep(score) }, [score])
  const w = winPct(score ?? keep)
  return <div className={`evalbar${flip ? ' flip' : ''}`} role="img" aria-label={`Bewertung ${fmtScore(score ?? keep)}`}><i style={{ height: `${w}%` }} /><span className={w >= 50 ? 'low' : 'high'}>{fmtScore(score ?? keep).replace(/,(\d)\d$/, ',$1').replace('+', '')}</span></div>
}

export function Nav({ onFirst, onPrev, onNext, onLast, keys = true, children }: { onFirst: () => void; onPrev: () => void; onNext: () => void; onLast: () => void; keys?: boolean; children?: ReactNode }) {
  useKeys(keys ? { ArrowLeft: onPrev, ArrowRight: onNext, ArrowUp: onFirst, ArrowDown: onLast, Home: onFirst, End: onLast } : {})
  return <div className="nav" role="group" aria-label="Züge durchblättern">
    <button aria-label="Zum Anfang" onClick={onFirst}><ChevronFirst size={20} /></button><button aria-label="Einen Zug zurück" onClick={onPrev}><ChevronLeft size={20} /></button>
    <button aria-label="Einen Zug vor" onClick={onNext}><ChevronRight size={20} /></button><button aria-label="Zum Ende" onClick={onLast}><ChevronLast size={20} /></button>{children}
  </div>
}

/** Notation in zwei Spalten für eine gerade Zugfolge. */
export function MoveList({ sans, at, onPick, marks = {}, hideFrom, black = false }: { black?: boolean; sans: string[]; at: number; onPick?: (ply: number) => void; marks?: Record<number, Verdict>; hideFrom?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const b = box.current, e = b?.querySelector<HTMLElement>('.on'); if (b) b.scrollTop = e ? e.offsetTop - b.clientHeight / 2 : 0 }, [at, sans.length])
  const rows: ReactNode[] = []
  const cell = (i: number) => i < sans.length && <button key={i} disabled={!onPick} className={`mv${at === i + 1 ? ' on' : ''}`} onClick={() => onPick?.(i + 1)}>{hideFrom !== undefined && i >= hideFrom ? '···' : <San san={sans[i]} />}{marks[i] && <VIcon v={marks[i]} size={17} />}</button>
  for (let i = black ? -1 : 0; i < sans.length; i += 2) if (i < sans.length && sans.length) rows.push(<div className="mrow" key={i}><span>{(i + (black ? 1 : 0)) / 2 + 1}</span>{i < 0 ? <b className="mv">…</b> : cell(i)}{cell(i + 1) || <b />}</div>)
  return <div className="moves" ref={box}>{rows.length ? rows : <p className="muted pad">Noch keine Züge.</p>}</div>
}

/** Notation mit Varianten. */
export function TreeView({ tree, at, onPick, marks = {} }: { tree: GameTree; at: Node; onPick: (n: Node) => void; marks?: Record<number, Verdict> }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const b = box.current, e = b?.querySelector<HTMLElement>('.on'); if (b && e && (e.offsetTop < b.scrollTop || e.offsetTop > b.scrollTop + b.clientHeight - 30)) b.scrollTop = e.offsetTop - b.clientHeight / 2 }, [at])
  const one = (n: Node, force: boolean) => <span key={n.id}><span className="nb">{n.ply % 2 ? <i className="no">{(n.ply + 1) / 2}.</i> : force ? <i className="no">{n.ply / 2}…</i> : null}<button className={`mv${n === at ? ' on' : ''}`} onClick={() => onPick(n)}><San san={n.san} />{n.nag ? NAG_TEXT[n.nag] ?? '' : ''}{marks[n.id] && <VIcon v={marks[n.id]} size={15} />}</button></span>{n.comment && <q><Txt>{n.comment}</Txt></q>}</span>
  const walk = (p: Node, force: boolean, depth: number): ReactNode[] => {
    const out: ReactNode[] = []; let cur = p, f = force
    while (cur.children.length) {
      const [m, ...vs] = cur.children
      out.push(one(m, f))
      for (const v of vs) out.push(<div className="var" key={'v' + v.id} style={{ marginLeft: depth ? 8 : 0 }}>{one(v, true)}{walk(v, !!v.comment, depth + 1)}</div>)
      f = vs.length > 0 || !!m.comment; cur = m
    }
    return out
  }
  return <div className="moves tree" ref={box}>{tree.root.children.length ? walk(tree.root, true, 0) : <p className="muted pad">Noch keine Züge. Ziehe eine Figur auf dem Brett.</p>}</div>
}
