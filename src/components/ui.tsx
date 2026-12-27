import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { Bar } from './common.tsx'

/** Waagerechte Leiste: Wischen am Handy, Pfeile und Mausrad am PC. Pfeile erscheinen nur, wenn es dort weitergeht. */
export function Shelf({ children, label, className = '', focus }: { children: ReactNode; label: string; className?: string; focus?: string }) {
  const el = useRef<HTMLDivElement>(null), [more, setMore] = useState([false, false])
  const look = () => { const e = el.current; if (e) setMore([e.scrollLeft > 4, e.scrollLeft + e.clientWidth < e.scrollWidth - 4]) }
  useEffect(() => { const e = el.current!; look(); const o = new ResizeObserver(look); o.observe(e); for (const c of e.children) o.observe(c); return () => o.disconnect() }, [])
  useEffect(() => { const e = el.current, on = e?.querySelector<HTMLElement>('[aria-pressed=true], [aria-checked=true]'); if (e && on) e.scrollTo({ left: on.offsetLeft - e.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' }) }, [focus])
  const by = (d: number) => el.current!.scrollBy({ left: d * el.current!.clientWidth * 0.8, behavior: 'smooth' })
  return <div className={'shelf ' + className} role="group" aria-label={label}>
    <div className="shelf-in" ref={el} onScroll={look}>{children}</div>
    {more[0] && <button className="shelf-btn l" aria-label={label + ' zurück'} onClick={() => by(-1)}><ChevronLeft size={20} /></button>}
    {more[1] && <button className="shelf-btn r" aria-label={label + ' weiter'} onClick={() => by(1)}><ChevronRight size={20} /></button>}
  </div>
}

export function Section({ title, text, more, children, className = '' }: { title: string; text?: string; more?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={'sect ' + className}><div className="sec"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{more}</div>{children}</section>
}
/** Zeile mit Symbol, Titel, Text und optionalem Wert. Ganze Fläche ist anklickbar. */
export function Row({ icon: I, title, text, href, onClick, children, on, tone = '' }: { icon?: LucideIcon | (() => ReactNode); title: ReactNode; text?: ReactNode; href?: string; onClick?: () => void; children?: ReactNode; on?: boolean; tone?: string }) {
  const X = I as LucideIcon | undefined, body = <>{X && <span className={'glyph ' + tone}><X size={20} /></span>}<span className="row-t"><b>{title}</b>{text && <small>{text}</small>}</span>{children}{(href || onClick) && <ChevronRight size={18} className="chev" />}</>
  return href ? <a className="rowx" href={'#/' + href}>{body}</a> : onClick ? <button className={'rowx' + (on ? ' on' : '')} onClick={onClick}>{body}</button> : <div className="rowx">{body}</div>
}
export function Stat({ value, label, note, href }: { value: ReactNode; label: string; note?: ReactNode; href?: string }) {
  const in1 = <><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</>
  return href ? <a className="stat" href={'#/' + href}>{in1}</a> : <div className="stat">{in1}</div>
}
export function Empty({ icon: I, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return <section className="empty"><span className="glyph big"><I size={28} /></span><h2>{title}</h2><p>{text}</p>{children && <div className="actions">{children}</div>}</section>
}
export function Switch({ on, onChange, title, text }: { on: boolean; onChange: (v: boolean) => void; title: string; text?: string }) {
  return <button role="switch" aria-checked={on} aria-label={title} className={'switch wide' + (on ? ' on' : '')} onClick={() => onChange(!on)}><span><b>{title}</b>{text && <small>{text}</small>}</span><i /></button>
}
/** Fortschrittsring, zum Beispiel für das Tagesziel. */
export function Ring({ value, size = 64, children }: { value: number; size?: number; children?: ReactNode }) {
  const r = 26, len = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value))
  return <span className={'ring' + (v >= 1 ? ' full' : '')} style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v * 100)} Prozent`}><svg viewBox="0 0 64 64" width={size} height={size}><circle cx="32" cy="32" r={r} /><circle cx="32" cy="32" r={r} className="v" strokeDasharray={`${v * len} ${len}`} transform="rotate(-90 32 32)" /></svg><b>{children}</b></span>
}

export interface Point { x: string; y: number }
/** Verlauf mit wenigen, beschrifteten Werten. Antippen oder Überfahren zeigt den genauen Wert. */
export function Trend({ points, unit = '', label }: { points: Point[]; unit?: string; label: string }) {
  const [at, setAt] = useState<number | null>(null), W = 600, H = 150, lo0 = Math.min(...points.map((p) => p.y)), hi0 = Math.max(...points.map((p) => p.y)), pad = Math.max(5, (hi0 - lo0) * 0.15), lo = lo0 - pad, hi = hi0 + pad
  const X = (i: number) => (points.length < 2 ? W / 2 : (i / (points.length - 1)) * W), Y = (v: number) => H - ((v - lo) / (hi - lo)) * H, i = at ?? points.length - 1, p = points[i]
  const pick = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - b.left) / b.width) * (points.length - 1))))) }
  return <figure className="trend"><figcaption><b>{Math.round(p.y).toLocaleString('de-DE')}{unit}</b><span>{p.x}</span></figcaption>
    <div onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} role="img" aria-label={`${label}: ${points.map((q) => `${q.x} ${Math.round(q.y)}${unit}`).slice(-12).join(', ')}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"><path className="fill" d={`M${X(0)} ${H}${points.map((q, k) => `L${X(k)} ${Y(q.y)}`).join('')}L${X(points.length - 1)} ${H}Z`} /><path className="ln" d={points.map((q, k) => `${k ? 'L' : 'M'}${X(k)} ${Y(q.y)}`).join('')} />{at !== null && <path className="cur" d={`M${X(i)} 0V${H}`} />}</svg>
      <i style={{ left: `${(X(i) / W) * 100}%`, top: `${(Y(p.y) / H) * 100}%` }} /></div>
    <small><span>{points[0].x}</span><span>{Math.round(lo0).toLocaleString('de-DE')} bis {Math.round(hi0).toLocaleString('de-DE')}{unit}</span><span>{points.at(-1)!.x}</span></small></figure>
}

/** Wie weit bin ich: „1 von 800 Taktikaufgaben gelöst“ mit Streifen. */
export const Count = ({ n, of, what, more }: { n: number; of: number; what: string; more?: string }) => <div className="sofar"><Bar value={of ? n / of : 0} /><p><b>{n.toLocaleString('de-DE')} von {of.toLocaleString('de-DE')}</b> {what}{more && <small> · {more}</small>}</p></div>
