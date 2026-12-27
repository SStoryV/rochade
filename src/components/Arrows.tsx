/** Pfeilfarben: bester Zug, Hinweis, eigener Pfeil, schlechter Zug und eine blasse Fassung für Nebensachen. */
export type Tone = 'best' | 'hint' | 'user' | 'bad' | 'soft'
/** Ein Pfeil von Feldmitte zu Feldmitte, in Feldern gemessen. Springerzüge laufen über Eck, wie der Springer selbst. */
export function ArrowShape({ x1, y1, x2, y2, tone = 'best' }: { x1: number; y1: number; x2: number; y2: number; tone?: Tone }) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l
  const knight = Math.abs(dx * dy) === 2, long = Math.abs(dx) > Math.abs(dy), [vx, vy] = knight ? (long ? [0, Math.sign(dy)] : [Math.sign(dx), 0]) : [ux, uy], [cx, cy] = long ? [x2 + 0.5, y1 + 0.5] : [x1 + 0.5, y2 + 0.5], [sx, sy] = knight ? (long ? [Math.sign(dx), 0] : [0, Math.sign(dy)]) : [ux, uy]
  const ex = x2 + 0.5 - vx * 0.08, ey = y2 + 0.5 - vy * 0.08, hx = ex - vx * 0.37, hy = ey - vy * 0.37
  return <g className={'ar ' + tone}><path className="shaft" d={`M${x1 + 0.5 + sx * 0.32} ${y1 + 0.5 + sy * 0.32}${knight ? `L${cx} ${cy}` : ''}L${hx} ${hy}`} /><path d={`M${ex} ${ey}L${hx - vy * 0.23} ${hy + vx * 0.23}L${hx + vy * 0.23} ${hy - vx * 0.23}Z`} /></g>
}
