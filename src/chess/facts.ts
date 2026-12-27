import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

export interface Fact { side: Color | null; text: string }
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME: Record<PieceSymbol, [string, string]> = { p: ['Bauer', 'Bauern'], n: ['Springer', 'Springer'], b: ['Läufer', 'Läufer'], r: ['Turm', 'Türme'], q: ['Dame', 'Damen'], k: ['König', 'Könige'] }
const SIDES = ['w', 'b'] as const, WHO = { w: 'Weiß', b: 'Schwarz' }, FILES = 'abcdefgh'
export const SQUARES64 = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => (f + r) as Square))
const and = (x: string[]) => (x.length < 2 ? x.join('') : x.slice(0, -1).join(', ') + ' und ' + x.at(-1))

/** Wer auf welches Feld wirkt: 'w', 'b' oder 'n' für umkämpft. Leere Einträge greift niemand an. */
export function control(fen: string): Partial<Record<Square, 'w' | 'b' | 'n'>> {
  const c = new Chess(fen), out: Partial<Record<Square, 'w' | 'b' | 'n'>> = {}
  for (const q of SQUARES64) { const w = c.attackers(q, 'w').length, b = c.attackers(q, 'b').length; if (w || b) out[q] = w > b ? 'w' : b > w ? 'b' : 'n' }
  return out
}

/** Figuren, die angegriffen und von niemandem gedeckt sind. Fesselungen sind nicht berücksichtigt. */
export function loose(fen: string) {
  const c = new Chess(fen)
  return c.board().flat().filter((p) => p && p.type !== 'k' && !c.attackers(p.square, p.color).length && c.attackers(p.square, p.color === 'w' ? 'b' : 'w').length).map((p) => ({ square: p!.square, color: p!.color, type: p!.type }))
}

/** Sichtbare Merkmale einer Stellung. Alles hier lässt sich auf dem Brett nachzählen, eine Wertung ist es nicht. */
export function factsOf(fen: string): Fact[] {
  const c = new Chess(fen), all = c.board().flat().filter((p) => !!p), out: Fact[] = [], of = (s: Color, t: PieceSymbol) => all.filter((p) => p.color === s && p.type === t)
  const count = (s: Color) => (['q', 'r', 'b', 'n', 'p'] as const).map((t) => [t, of(s, t).length] as const), W = count('w'), B = count('b'), sum = (x: typeof W) => x.reduce((a, [t, n]) => a + n * VALUE[t], 0), more = (x: typeof W, y: typeof W) => x.flatMap(([t, n], i) => { const d = n - y[i][1]; return d > 0 ? [`${d === 1 ? { q: 'eine', r: 'einen', b: 'einen', n: 'einen', p: 'einen' }[t] : ['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'][d]} ${d === 1 && t === 'p' ? 'Bauern' : NAME[t][d === 1 ? 0 : 1]}`] : [] }), d = sum(W) - sum(B), mw = more(W, B), mb = more(B, W)
  if (!mw.length && !mb.length) out.push({ side: null, text: 'Das Material ist gleich.' })
  else if (!mw.length || !mb.length) out.push({ side: mw.length ? 'w' : 'b', text: `${WHO[mw.length ? 'w' : 'b']} hat ${and(mw.length ? mw : mb)} mehr.` })
  else out.push({ side: d > 0 ? 'w' : d < 0 ? 'b' : null, text: `Weiß hat ${and(mw)}, Schwarz dafür ${and(mb)}.` })
  const queens = of('w', 'q').length + of('b', 'q').length
  for (const s of SIDES) {
    const foe = s === 'w' ? 'b' : 'w', home = s === 'w' ? '1' : '8', k = of(s, 'k')[0], early = of(s, 'n').length + of(s, 'b').length + of(foe, 'n').length + of(foe, 'b').length >= 5
    if (queens && k && 'de'.includes(k.square[0]) && all.length > 18) out.push({ side: foe, text: `Der ${s === 'w' ? 'weiße' : 'schwarze'} König steht noch in der Mitte.` })
    const sleep = (x: Color) => [...of(x, 'n'), ...of(x, 'b')].filter((p) => p.square[1] === (x === 'w' ? '1' : '8')).length
    if (early && sleep(foe) - sleep(s) >= 2) out.push({ side: s, text: `${WHO[s]} hat mehr Figuren im Spiel.` })
    if (of(s, 'b').length === 2 && of(foe, 'b').length < 2) out.push({ side: s, text: `${WHO[s]} hat das Läuferpaar.` })
    const files = [...FILES].map((f) => of(s, 'p').filter((p) => p.square[0] === f)), dbl = files.flatMap((x, i) => (x.length > 1 ? [FILES[i]] : [])), iso = files.flatMap((x, i) => (x.length && !files[i - 1]?.length && !files[i + 1]?.length ? [FILES[i]] : []))
    if (dbl.length) out.push({ side: foe, text: `${WHO[s]} hat Doppelbauern auf der ${and(dbl.map((x) => x + '-Linie'))}.` })
    if (iso.length) out.push({ side: foe, text: `${WHO[s]} hat ${iso.length === 1 ? `einen vereinzelten Bauern auf der ${iso[0]}-Linie` : `vereinzelte Bauern auf der ${and(iso.map((x) => x + '-Linie'))}`}.` })
    const past = of(s, 'p').filter((p) => { const f = FILES.indexOf(p.square[0]), r = +p.square[1]; return (s === 'w' ? r >= 5 : r <= 4) && !of(foe, 'p').some((q) => Math.abs(FILES.indexOf(q.square[0]) - f) <= 1 && (s === 'w' ? +q.square[1] > r : +q.square[1] < r)) })
    if (past.length) out.push({ side: s, text: `${WHO[s]} hat ${past.length === 1 ? 'einen weit vorgerückten Freibauern' : 'weit vorgerückte Freibauern'} auf ${and(past.map((p) => p.square))}.` })
    const rook = of(s, 'r').filter((p) => !files[FILES.indexOf(p.square[0])].length && !of(foe, 'p').some((q) => q.square[0] === p.square[0]) && p.square[1] !== home).length + of(s, 'r').filter((p) => p.square[1] === home && !files[FILES.indexOf(p.square[0])].length && !of(foe, 'p').some((q) => q.square[0] === p.square[0])).length
    if (rook) out.push({ side: s, text: `${WHO[s]} hat ${rook === 1 ? 'einen Turm' : 'beide Türme'} auf einer offenen Linie.` })
  }
  const L = loose(fen)
  if (L.length) out.push({ side: null, text: `Angegriffen und ungedeckt: ${and(L.map((p) => `${NAME[p.type][0]} ${p.square}`))}.` })
  return out
}
