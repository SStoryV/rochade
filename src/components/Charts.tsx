import { useState, type ReactNode } from 'react'
import { ticksOf } from '../state/stats.ts'

const num = (v: number) => Math.round(v).toLocaleString('de-DE')
/** Schwebender Wert über einem Punkt. Bleibt an den Rändern im Bild. */
const Tip = ({ x, y, children }: { x: number; y?: number; children: ReactNode }) => <output className="ctip" style={{ left: `clamp(58px, ${x}%, calc(100% - 58px))`, top: y === undefined ? undefined : `${y}%` }}>{children}</output>
const Table = ({ head, rows }: { head: [string, string]; rows: [string, string][] }) => <details className="nums"><summary>Als Tabelle</summary><div><table><thead><tr><th>{head[0]}</th><th>{head[1]}</th></tr></thead><tbody>{rows.map(([a, b], i) => <tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div></details>

export interface Dot { y: number; label: string; /** Zeitpunkt. Mit Zeitpunkten entspricht der Abstand der echten Zeit. */ t?: number }
/** Verlauf einer einzigen Größe. Zeigen, Ziehen oder die Pfeiltasten lesen jeden Punkt ab. */
export function Line({ points, unit = '', label }: { points: Dot[]; unit?: string; label: string }) {
  const [at, setAt] = useState<number | null>(null), n = points.length, ys = points.map((p) => p.y), ticks = ticksOf(Math.min(...ys), Math.max(...ys)), lo = ticks[0], hi = ticks.at(-1)!, t0 = points[0].t, t1 = points[n - 1].t, timed = t0 !== undefined && t1 !== undefined && t1 > t0
  const X = (i: number) => (n < 2 ? 50 : timed ? ((points[i].t! - t0) / (t1 - t0)) * 100 : (i / (n - 1)) * 100), Y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100
  const pick = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 100; let k = 0; for (let i = 1; i < n; i++) if (Math.abs(X(i) - x) < Math.abs(X(k) - x)) k = i; setAt(k) }
  const i = at ?? n - 1, path = points.map((p, k) => `${k ? 'L' : 'M'}${X(k).toFixed(2)} ${Y(p.y).toFixed(2)}`).join('')
  const marks = timed ? [0, 1, 2, 3].map((k) => new Date(t0 + ((t1 - t0) * k) / 3).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })) : [0, 1, 2, 3].map((k) => points[Math.round(((n - 1) * k) / 3)].label)
  return <figure className="chart"><div className="plot" tabIndex={0} role="img" aria-label={`${label}, zuletzt ${num(points[n - 1].y)}${unit}, Werte zwischen ${num(Math.min(...ys))}${unit} und ${num(Math.max(...ys))}${unit}`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={(e) => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, i + d))) } }}>
    {ticks.map((t) => <span key={t} className="gl" style={{ top: `${Y(t)}%` }}><em>{num(t)}{unit}</em></span>)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="area-f" d={`${path}L${X(n - 1)} 100L${X(0)} 100Z`} /><path className="ln" d={path} /></svg>
    {at !== null && <i className="cross" style={{ left: `${X(i)}%` }} />}<i className="knob" style={{ left: `${X(i)}%`, top: `${Y(points[i].y)}%` }} />
    {at !== null && <Tip x={X(i)} y={Y(points[i].y)}><b>{num(points[i].y)}{unit}</b><small>{points[i].label}</small></Tip>}
  </div><p className="xs" aria-hidden="true">{marks.map((m, k) => <span key={k}>{!timed && k && m === marks[k - 1] ? '' : m}</span>)}</p><Table head={['Datum', label]} rows={[...points].reverse().map((p) => [p.label, num(p.y) + unit])} /></figure>
}

export interface Col { /** Beschriftung unter der Säule, darf leer sein. */ x: string; y: number; name: string; text: string; faint?: boolean }
/** Säulen mit gemeinsamer Nulllinie, wahlweise mit beschrifteter Ziellinie. */
export function Columns({ cols, unit = '', label, goal, low, head = 'Zeitraum' }: { cols: Col[]; unit?: string; label: string; goal?: { y: number; name: string }; /** Kleinster Endwert der Achse, damit winzige Werte klein aussehen. */ low?: number; head?: string }) {
  const [at, setAt] = useState<number | null>(null), ticks = ticksOf(0, Math.max(low ?? 1, goal?.y ?? 0, ...cols.map((c) => c.y))), hi = ticks.at(-1)!, h = (v: number) => (v / hi) * 100
  return <figure className="chart"><div className="plot cols" role="img" aria-label={`${label}: ${cols.map((c) => `${c.name} ${c.text}`).join(', ')}`} onPointerLeave={() => setAt(null)}>
    {ticks.map((t) => <span key={t} className="gl" style={{ top: `${100 - h(t)}%` }}>{!(goal && Math.abs(h(t) - h(goal.y)) < 9) && <em>{num(t)}{unit}</em>}</span>)}
    {cols.map((c, i) => <div key={i} className={at === i ? 'on' : ''} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}><i className={c.faint ? 'faint' : ''} style={{ height: `${h(c.y)}%` }} /></div>)}
    {goal && <span className="goal-l" style={{ top: `${100 - h(goal.y)}%` }}><em>{goal.name}</em></span>}
    {at !== null && <Tip x={((at + 0.5) / cols.length) * 100} y={100 - h(cols[at].y)}><b>{cols[at].text}</b><small>{cols[at].name}</small></Tip>}
  </div><p className="xs bars" aria-hidden="true">{cols.map((c, i) => <span key={i}>{c.x}</span>)}</p><Table head={[head, label]} rows={cols.map((c) => [c.name, c.text])} /></figure>
}
