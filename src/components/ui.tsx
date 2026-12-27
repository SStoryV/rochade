import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, type Icon } from './icons.tsx'
import { Bar } from './common.tsx'
import { Scene, type SceneName } from './Art.tsx'
import type { Hue } from '../nav.ts'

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
export function Row({ icon: I, title, text, href, onClick, children, on, tone = '', hue }: { icon?: Icon | (() => ReactNode); title: ReactNode; text?: ReactNode; href?: string; onClick?: () => void; children?: ReactNode; on?: boolean; tone?: string; hue?: Hue }) {
  const X = I as Icon | undefined, body = <>{X && <span className={'glyph ' + tone + (hue ? ' hue-' + hue : '')}><X size={20} /></span>}<span className="row-t"><b>{title}</b>{text && <small>{text}</small>}</span>{children}{(href || onClick) && <ChevronRight size={18} className="chev" />}</>
  return href ? <a className="rowx" href={'#/' + href}>{body}</a> : onClick ? <button className={'rowx' + (on ? ' on' : '')} onClick={onClick}>{body}</button> : <div className="rowx">{body}</div>
}
/** Kennzahl mit optionaler Veränderung und kleinem Verlauf. Mehr ist hier immer besser. */
export function Stat({ value, label, note, href, change, since, spark }: { value: ReactNode; label: string; note?: ReactNode; href?: string; change?: number | null; since?: string; spark?: number[] }) {
  const in1 = <><span>{label}</span><b>{value}</b>{change != null && since ? <small className="delta"><i className={change > 0 ? 'up' : change < 0 ? 'down' : ''}>{change > 0 ? '+' : change < 0 ? '−' : '±'}{Math.abs(change)}</i> {since}</small> : note && <small>{note}</small>}{spark && spark.length > 2 && <Spark list={spark} />}</>
  return href ? <a className="stat" href={'#/' + href}>{in1}</a> : <div className="stat">{in1}</div>
}
/** Kleiner Verlauf ohne Achsen, der letzte Wert ist hervorgehoben. */
function Spark({ list }: { list: number[] }) {
  const lo = Math.min(...list), hi = Math.max(...list), y = (v: number) => (hi === lo ? 50 : 88 - ((v - lo) / (hi - lo)) * 76), x = (i: number) => (i / (list.length - 1)) * 100
  return <span className="spark" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={list.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')} /></svg><i style={{ top: `${y(list.at(-1)!)}%` }} /></span>
}
/** Auftritt eines Bereichs: Bild, Stand und der eine Knopf, der jetzt zählt. Kennzahlen stehen als Leiste darunter. */
export function Podium({ art, hue, kick, title, text, value, note, stats, children }: { art: SceneName; hue: Hue; kick?: ReactNode; title: ReactNode; text?: ReactNode; value?: number; note?: ReactNode; stats?: ReactNode; children?: ReactNode }) {
  return <section className={'podium hue-' + hue}><div className="podium-t"><Scene name={art} />{kick && <small>{kick}</small>}<h2>{title}</h2>{text && <p>{text}</p>}{value !== undefined && <div className="podium-b"><Bar value={value} />{note && <small>{note}</small>}</div>}{children && <div className="actions">{children}</div>}</div>{stats && <div className="statgrid">{stats}</div>}</section>
}
/** Leere Ansicht: Bild oder Symbol, ein klarer Satz und der nächste Schritt. */
export function Empty({ icon: I, art, title, text, children }: { icon?: Icon; art?: SceneName; title: string; text: string; children?: ReactNode }) {
  return <section className="empty">{art ? <Scene name={art} /> : I && <span className="glyph big"><I size={28} /></span>}<h2>{title}</h2><p>{text}</p>{children && <div className="actions">{children}</div>}</section>
}
/** Abschluss einer Übung: Bild, Ergebnis, Zahlen, wie es weitergeht. */
export function Finish({ art, title, text, stats, children }: { art: SceneName; title: ReactNode; text?: ReactNode; stats?: ReactNode; children?: ReactNode }) {
  return <section className="panel solo finish"><Scene name={art} /><h2>{title}</h2>{text && <p>{text}</p>}{stats && <div className="statgrid three-up">{stats}</div>}{children && <div className="actions">{children}</div>}</section>
}
export function Switch({ on, onChange, title, text }: { on: boolean; onChange: (v: boolean) => void; title: string; text?: string }) {
  return <button role="switch" aria-checked={on} aria-label={title} className={'switch wide' + (on ? ' on' : '')} onClick={() => onChange(!on)}><span><b>{title}</b>{text && <small>{text}</small>}</span><i /></button>
}
/** Fortschrittsring, zum Beispiel für das Tagesziel. */
export function Ring({ value, size = 64, children }: { value: number; size?: number; children?: ReactNode }) {
  const r = 26, len = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value))
  return <span className={'ring' + (v >= 1 ? ' full' : '')} style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v * 100)} Prozent`}><svg viewBox="0 0 64 64" width={size} height={size}><circle cx="32" cy="32" r={r} /><circle cx="32" cy="32" r={r} className="v" strokeDasharray={`${v * len} ${len}`} transform="rotate(-90 32 32)" /></svg><b>{children}</b></span>
}

/** Rangliste als Balken. Alle Balken messen dasselbe und beginnen bei null. of: fester Höchstwert, zum Beispiel 100 bei Prozent. */
export const Rank = ({ items, hue, of, tall }: { items: { name: string; n: number; text?: string; href?: string }[]; hue?: Hue; of?: number; tall?: boolean }) => { const top = of ?? Math.max(...items.map((x) => x.n), 1); return <ol className={'rank' + (hue ? ' hue-' + hue : '') + (of ? ' of' : '') + (tall ? ' tall' : '')}>{items.map((x) => { const body = <><b>{x.name}</b><span>{x.n > 0 && <i style={{ width: `${(x.n / top) * 100}%` }} />}</span><small>{x.text ?? x.n}</small></>; return <li key={x.name}>{x.href ? <a href={'#/' + x.href}>{body}</a> : <div>{body}</div>}</li> })}</ol> }

/** Wie weit bin ich: „1 von 800 Taktikaufgaben gelöst“ mit Streifen. */
export const Count = ({ n, of, what, more }: { n: number; of: number; what: string; more?: string }) => <div className="sofar"><Bar value={of ? n / of : 0} /><p><b>{n.toLocaleString('de-DE')} von {of.toLocaleString('de-DE')}</b> {what}{more && <small> · {more}</small>}</p></div>
