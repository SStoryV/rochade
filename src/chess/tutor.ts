import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { chance, fmtScore, isError, type Score } from './classify.ts'
import { describeMove, VALUE } from './describe.ts'
import { explainMove } from './explain.ts'
import { offer, parts } from './exchange.ts'
import { gainOf, isTactic, motifsOf, type Motif, type MotifId } from './motifs.ts'
import { flaws, plans, standing, type PlanId } from './strategy.ts'
import { pvToSan } from './uci.ts'
import { phaseOf, type MoveReview } from './review.ts'

/** neu: jeder Begriff wird erklärt. mittel: Begriff kurz. stark: nur der konkrete Inhalt. */
export type Level = 'neu' | 'mittel' | 'stark'
export const levelFor = (rating: number): Level => (rating < 1100 ? 'neu' : rating < 1700 ? 'mittel' : 'stark')

interface Concept { title: string; what: string; why: string; spot: string; theme: string | null; lesson?: string }
export const CONCEPT: Record<MotifId, Concept> = {
  matt: { title: 'Matt', what: 'Matt heißt: Der König steht im Schach und kann nicht entkommen.', why: 'Damit ist die Partie sofort vorbei, egal wer mehr Material hat.', spot: 'Prüfe vor jedem Zug alle Schachgebote, auch solche, die auf den ersten Blick etwas kosten.', theme: 'mate', lesson: 'mattbilder' },
  gabel: { title: 'Gabel', what: 'Bei einer Gabel greift eine einzige Figur zwei oder mehr Ziele zugleich an.', why: 'Nur eines der Ziele kann sich retten, das andere geht verloren.', spot: 'Suche Felder, von denen aus eine Figur zwei ungedeckte oder wertvollere Figuren trifft. Springer sind dabei besonders gefährlich.', theme: 'fork', lesson: 'gabel-fesselung-spiess' },
  fesselung: { title: 'Fesselung', what: 'Eine Figur ist gefesselt, wenn hinter ihr etwas Wertvolleres auf derselben Linie steht. Zieht sie weg, geht die hintere Figur verloren.', why: 'Die gefesselte Figur kann nicht mehr richtig helfen und lässt sich leicht noch einmal angreifen.', spot: 'Achte auf Linien und Diagonalen, auf denen zwei gegnerische Figuren hintereinander stehen, vor allem vor König und Dame.', theme: 'pin', lesson: 'gabel-fesselung-spiess' },
  spiess: { title: 'Spieß', what: 'Beim Spieß steht die wertvollere Figur vorn. Sie muss weichen, und dahinter fällt die zweite.', why: 'Der Gegner rettet die vordere Figur und verliert die hintere.', spot: 'Schau, ob König oder Dame mit einer weiteren Figur auf einer offenen Linie stehen.', theme: 'skewer', lesson: 'gabel-fesselung-spiess' },
  abzug: { title: 'Abzugsangriff', what: 'Eine Figur zieht weg und öffnet damit die Linie für eine andere Figur dahinter.', why: 'So entstehen zwei Drohungen mit einem Zug. Beide lassen sich selten abwehren.', spot: 'Suche eigene Türme, Läufer und Damen, vor denen eine eigene Figur steht. Was passiert, wenn sie mit einer Drohung wegzieht?', theme: 'discoveredAttack', lesson: 'abzug-ablenkung' },
  opfer: { title: 'Opfer', what: 'Ein Opfer gibt absichtlich Material her, um mehr zurückzubekommen: Matt, größeren Materialgewinn oder einen entscheidenden Angriff.', why: 'Der Gegner muss nehmen oder steht ohnehin schlecht. Die folgenden Züge sind meist erzwungen.', spot: 'Rechne bei Schach und Schlagzügen einen Zug weiter, auch wenn du dabei zuerst etwas verlierst.', theme: 'sacrifice', lesson: 'laeuferopfer-h7' },
  zwischenzug: { title: 'Zwischenzug', what: 'Ein Zwischenzug schiebt vor das erwartete Zurückschlagen erst eine stärkere Drohung.', why: 'Der Gegner muss auf die Drohung reagieren. Das Zurückschlagen läuft nicht weg.', spot: 'Frage dich vor jedem Zurückschlagen: Habe ich vorher noch ein Schach oder einen größeren Schlagzug?', theme: 'intermezzo' },
  ungedeckt: { title: 'Ungedeckte Figur', what: 'Eine Figur ist ungedeckt oder zu schwach gedeckt, wenn man sie schlagen kann, ohne gleich viel zurückzugeben.', why: 'Sie ist einfach geschenktes Material.', spot: 'Gehe nach jedem Zug des Gegners alle Schlagzüge durch, auf beiden Seiten.', theme: 'hangingPiece', lesson: 'drohungen' },
  angriff: { title: 'Figur unter Angriff', what: 'Eine Figur wird angegriffen und findet kein gutes Feld mehr oder der Gegner hat gleichzeitig größere Sorgen.', why: 'Sie geht im nächsten Zug verloren.', spot: 'Achte auf Figuren mit wenigen Fluchtfeldern.', theme: 'hangingPiece', lesson: 'drohungen' },
  umwandlung: { title: 'Umwandlung', what: 'Ein Bauer, der die letzte Reihe erreicht, wird zu einer neuen Figur, meist zur Dame.', why: 'Aus einem Bauern werden so neun Punkte.', spot: 'Zähle bei weit vorgerückten Bauern die Züge bis zur letzten Reihe.', theme: 'promotion', lesson: 'freibauern' },
  material: { title: 'Materialgewinn', what: 'Die Folge gewinnt Material, ohne dass ein einzelnes bekanntes Motiv dahintersteckt.', why: 'Mehr Figuren bedeuten mehr Möglichkeiten und ein leichteres Endspiel.', spot: 'Rechne Schachgebote, Schlagzüge und Drohungen in dieser Reihenfolge durch.', theme: 'middlegame' },
}
export const PLAN: Record<PlanId, { title: string; lesson: string }> = {
  rochade: { title: 'Rochade', lesson: 'koenig-im-zentrum' }, rochaderecht: { title: 'König in der Mitte', lesson: 'koenig-im-zentrum' }, koenigsschutz: { title: 'Königsschutz', lesson: 'koenig-im-zentrum' }, entwicklung: { title: 'Entwicklung', lesson: 'eroeffnungsregeln' }, doppelzug: { title: 'Zeit in der Eröffnung', lesson: 'eroeffnungsregeln' }, dame: { title: 'Frühe Dame', lesson: 'eroeffnungsregeln' },
  zentrum: { title: 'Zentrum', lesson: 'eroeffnungsregeln' }, bauernstruktur: { title: 'Bauernstruktur', lesson: 'bauernketten' }, freibauer: { title: 'Freibauer', lesson: 'freibauern' }, abtausch: { title: 'Richtig abtauschen', lesson: 'abtausch' }, koenigsaktiv: { title: 'Aktiver König', lesson: 'opposition' }, linie: { title: 'Offene Linie', lesson: 'offene-linien' }, aktivitaet: { title: 'Figurenaktivität', lesson: 'gute-laeufer' },
}

const NOM: Record<PieceSymbol, string> = { p: 'der Bauer', n: 'der Springer', b: 'der Läufer', r: 'der Turm', q: 'die Dame', k: 'der König' }, ACC: Record<PieceSymbol, string> = { p: 'den Bauern', n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', k: 'den König' }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1))
const worth = (n: number) => `Material im Wert von ${n} ${n === 1 ? 'Bauern' : 'Bauerneinheiten'}`

/** Zugfolge mit Zugnummern. */
export function lineText(fen: string, line: string[], max = 6) {
  const f = fen.split(' '), sans = pvToSan(fen, line, max); let n = +f[5] || 1, w = f[1] === 'w'
  return sans.map((s, i) => { const t = w ? `${n}. ${s}` : i ? s : `${n}... ${s}`; if (!w) n++; w = !w; return t }).join(' ')
}
/** Beschreibt ein bestätigtes Motiv mit den konkreten Figuren. */
export function motifText(m: Motif, san: string): string {
  const t = m.targets.map((x) => `${ACC[x.type]} auf ${x.sq}`), end = m.mate !== undefined ? `Die Folge endet mit Matt.` : m.gain < 2 ? 'Dafür gibt es die bessere Stellung.' : `Am Ende bringt das ${worth(m.gain)}.`
  switch (m.id) {
    case 'matt': return m.mate === 1 ? `${san} setzt sofort matt.` : `${san} setzt in ${m.mate} Zügen matt.`
    case 'gabel': return `${san} greift gleichzeitig ${list(t)} an. Alles auf einmal lässt sich nicht retten. ${end}`
    case 'fesselung': return `${cap(NOM[m.targets[0].type])} auf ${m.targets[0].sq} ist durch ${ACC[m.by.type]} auf ${m.by.sq} gefesselt, dahinter steht ${NOM[m.targets[1].type]} auf ${m.targets[1].sq}. ${san} nutzt das aus. ${end}`
    case 'spiess': return `${san} greift ${t[0]} an, dahinter steht ${NOM[m.targets[1].type]} auf ${m.targets[1].sq}. Weicht die vordere Figur, fällt die hintere. ${end}`
    case 'abzug': return `${san} öffnet die Linie für ${ACC[m.by.type]} auf ${m.by.sq}, der dann ${t[0]} trifft. ${end}`.replace('die Dame auf ' + m.by.sq + ', der', 'die Dame auf ' + m.by.sq + ', die')
    case 'opfer': return `${san} bietet ${t[0]} an. ${m.gain < 2 && m.mate === undefined ? '' : 'Wer nimmt, verliert am Ende mehr. '}${end}`
    case 'zwischenzug': return `Statt sofort auf ${m.targets[0].sq} zurückzuschlagen, kommt erst ${san}. Das Zurückschlagen folgt danach. ${end}`
    case 'ungedeckt': return `${san} schlägt ${t[0]}, der nicht ausreichend gedeckt war. ${end}`.replace(/(die Dame auf \w\d), der/, '$1, die')
    case 'angriff': return `${san} greift ${t[0]} an, und diese Figur geht verloren. ${end}`
    case 'umwandlung': return `Nach ${san} läuft ein Bauer bis zur letzten Reihe durch. ${end}`
    default: return `${san} gewinnt ${worth(m.gain)}.`
  }
}

export interface Part { title: string; text: string }
export interface Lesson {
  /** Kurzfassung in ein bis zwei Sätzen. */
  short: string
  parts: Part[]
  /** Begriff, den die Lektion erklärt. */
  concept: { title: string; steps: string[]; theme: string | null; lesson?: string } | null
  /** Motiv des besseren Zugs, der verpasst wurde. */
  missed: Motif | null
  /** Was der Gegner nach dem gespielten Zug hat. */
  punish: Motif | null
  /** Motiv des gespielten Zugs. */
  own: Motif | null
  plan: PlanId | null
  /** Wie schwer war der beste Zug zu sehen? Nur für Fehler. */
  effort: 0 | 1 | 2
  squares: string[]
}
/** Kritische Züge bekommen die volle Erklärung. */
export const isKey = (r: MoveReview) => isError(r.verdict) || ['ungenau', 'brillant', 'grossartig', 'interessant', 'trickreich'].includes(r.verdict)

const win = (s: Score, c: Color) => chance(s, c)
/** Schach und Schlagzüge fallen sofort auf, stille Züge nicht. */
function effortOf(r: MoveReview, missed: Motif | null, punish: Motif | null, next: string): { level: 0 | 1 | 2; text: string } {
  if (!missed && punish && r.afterLine[0]) {
    const p = new Chess(r.fen).move(parts(r.uci)), c = new Chess(next), a = c.move(parts(r.afterLine[0])), san = a.san
    if (p.captured && VALUE[p.captured] >= 3) return { level: 2, text: `Der Schlagzug ${r.san} war verlockend. Solche Fallen übersieht man leicht. Hilfreich ist die Frage: Warum lässt der Gegner das stehen?` }
    if (a.captured || c.inCheck()) return { level: 0, text: `Das war vermeidbar: Die Antwort ${san} ist ein ${c.inCheck() ? 'Schachgebot' : 'Schlagzug'}. Prüfe vor dem Loslassen kurz, welche Schachgebote und Schlagzüge der Gegner danach hat.` }
    return { level: 1, text: `Die Antwort ${san} ist ein stiller Zug und deshalb schwerer zu sehen als ein Schlagzug.` }
  }
  const level = quietness(r, missed); return { level, text: EFFORT[level] }
}
function quietness(r: MoveReview, missed: Motif | null): 0 | 1 | 2 {
  if (!r.bestUci) return 0
  const c = new Chess(r.fen), m = c.move(parts(r.bestUci))
  if (missed?.id === 'ungedeckt' || missed?.mate === 1) return 0
  const loud = !!m.captured || c.inCheck()
  return loud ? (missed?.mate !== undefined && missed.mate > 3 ? 2 : missed?.id === 'opfer' ? 1 : 0) : r.bestLine.length > 4 && !missed ? 2 : 1
}
/** Ein brillanter Zug ist immer ein Opfer, auch wenn der Gegner es in der Hauptfolge ablehnt. */
function gift(r: MoveReview, line: string[]): Motif | null {
  const o = offer(r.fen, r.uci), all = motifsOf(r.fen, line, r.after); if (!o) return pick(all)
  const c = new Chess(r.fen), m = c.move(parts(r.uci)); return { id: 'opfer', by: { sq: m.to, type: m.promotion ?? m.piece }, targets: [{ sq: o.sq, type: c.get(o.sq as Square)!.type }], gain: Math.max(0, gainOf(r.fen, line)), mate: all.find((x) => x.mate !== undefined)?.mate }
}
const EFFORT = ['Der bessere Zug war gut zu finden: Er steht unter den Schachgeboten und Schlagzügen, die du vor jedem Zug prüfen kannst.', 'Der bessere Zug war nicht offensichtlich, mit etwas Rechnen aber zu finden.', 'Der bessere Zug war in der Praxis schwer zu finden. Es ist ein stiller Zug, dessen Wert sich erst später zeigt. Ärgere dich darüber nicht.']

export function teach(r: MoveReview, o: { me?: Color; level?: Level; prev?: MoveReview } = {}): Lesson {
  const { me, level = 'mittel', prev } = o, you = r.mover === me
  const name = (c: Color) => (c === me ? 'Du' : me ? 'Dein Gegner' : c === 'w' ? 'Weiß' : 'Schwarz'), verb = (du: string, er: string) => (you ? du : er)
  const next = (() => { const c = new Chess(r.fen); c.move(parts(r.uci)); return c.fen() })(), before = prev ? { fen: prev.fen, uci: prev.uci } : undefined
  const better = r.bestUci && r.bestUci !== r.uci && r.bestSan ? r.bestSan : null, critical = isKey(r)
  const base: Lesson = { short: explainMove(r.fen, r), parts: [], concept: null, missed: null, punish: null, own: null, plan: null, effort: 0, squares: [] }
  const wrong = isError(r.verdict) || r.verdict === 'ungenau' || (r.loss >= 5 && r.verdict !== 'buch')
  const best = better && r.loss >= 2 ? motifsOf(r.fen, r.bestLine, r.before, before) : [], reply = wrong ? motifsOf(next, r.afterLine, r.after, { fen: r.fen, uci: r.uci }) : []
  // Was der Gegner auch nach dem besten Zug bekommt, ist keine Folge dieses Fehlers.
  const missed = pick(best), punish = pick(reply)
  if (wrong && better) {
    const bad = flaws(r.fen, r.uci, r.ply, []), good = plans(r.fen, r.bestUci!, r.ply), parted: Part[] = base.parts
    const reply1 = r.afterLine[0] ? pvToSan(next, r.afterLine, 1)[0] : null, held = win(r.before, r.mover) - win(r.after, r.mover)
    parted.push({ title: 'Was passiert ist', text: `Vor dem Zug: ${standing(r.before, me, name)}${level === 'neu' ? '' : ` (${fmtScore(r.before)})`}. Nach ${r.san}: ${standing(r.after, me, name)}${level === 'neu' ? '' : ` (${fmtScore(r.after)})`}. Das kostet ${plain(Math.max(1, Math.round(held)))} Gewinnchance.` })
    if (punish) parted.push({ title: you ? 'Was der Gegner jetzt kann' : `Was jetzt möglich ist`, text: `${motifText(punish, reply1!)} Die Folge: ${lineText(next, r.afterLine)}.` })
    else if (!missed && reply1) parted.push({ title: 'Was danach kommt', text: `Stockfish erwartet ${lineText(next, r.afterLine, 4)}. ${describeMove(next, reply1)}` })
    if (bad.length) parted.push({ title: 'Was am Zug stört', text: bad.map((x) => x.text).join(' ') })
    const why = missed ? `${motifText(missed, better)} Die Folge: ${lineText(r.fen, r.bestLine)}.`
      : `${describeMove(r.fen, better)}${good.length ? ' ' + good.map((x) => x.text).join(' ') : ''}${punish ? ` ${name(r.mover)} ${verb('vermeidest', 'vermeidet')} damit die eben gezeigte Folge.` : ''}${!good.length && !punish ? ' Ein einzelnes Motiv steckt hier nicht dahinter, der Vorteil zeigt sich über mehrere Züge.' : ''} Die Folge: ${lineText(r.fen, r.bestLine, 5)}.`
    parted.push({ title: `Warum ${better} besser war`, text: why })
    const e = effortOf(r, missed, punish, next); base.effort = e.level; if (you) parted.push({ title: 'Wie schwer war das?', text: e.text })
    base.missed = missed; base.punish = punish; base.plan = missed || punish ? null : bad[0]?.id ?? good[0]?.id ?? null
    base.short = shortWrong(name(r.mover), verb, r, missed, punish, better)
  } else if (critical || r.verdict === 'beste') {
    const line = [r.uci, ...r.afterLine], won = r.after.mate, own = r.verdict === 'brillant' ? gift(r, line) : pick(motifsOf(r.fen, line, won === undefined ? r.after : { mate: Math.sign(won) * (Math.abs(won) < 1 ? 1 : Math.abs(won) + 1) }, before)), ideas = plans(r.fen, r.uci, r.ply)
    base.own = own
    if (critical) {
      base.parts.push({ title: 'Die Idee', text: own ? motifText(own, r.san) : `${describeMove(r.fen, r.san)}${ideas.length ? ' ' + ideas.map((x) => x.text).join(' ') : ''}` })
      if (r.verdict === 'brillant') base.parts.push({ title: 'Warum das stark ist', text: explainMove(r.fen, r).replace(describeMove(r.fen, r.san), '').trim() })
      if (r.verdict === 'grossartig') base.parts.push({ title: 'Warum das stark ist', text: 'Es gab nur diesen einen guten Zug. Alles andere hätte die Stellung deutlich verändert.' })
      if (r.verdict === 'trickreich') base.parts.push({ title: 'Die Falle', text: explainMove(r.fen, r).replace(describeMove(r.fen, r.san), '').trim() })
      if (r.verdict === 'interessant' && better) base.parts.push({ title: 'Objektiv besser', text: `${better} war genauer. ${describeMove(r.fen, better)}` })
      if (r.alts.length && r.verdict !== 'trickreich' && r.verdict !== 'interessant') base.parts.push({ title: 'Die Alternativen', text: r.alts.map((a) => `Nach ${pvToSan(r.fen, [a.uci])[0]} gilt: ${standing(a.score, me, name)} (${fmtScore(a.score)}).`).join(' ') })
      if (r.afterLine.length) base.parts.push({ title: 'So kann es weitergehen', text: lineText(next, r.afterLine) + '.' })
    } else if (own && own.id !== 'material') base.short = motifText(own, r.san) + ' Stockfish wählt denselben Zug.'
    if (!own) base.plan = ideas[0]?.id ?? null
  }
  const lead = wrong ? (missed && isTactic(missed) ? missed : punish) : base.own
  if (lead && isTactic(lead) && critical) base.concept = conceptOf(lead, level, wrong ? (lead === missed ? r.fen : next) : r.fen)
  base.squares = [...new Set([...(lead?.targets.map((t) => t.sq) ?? [])])]
  return base
}
const ORDER: MotifId[] = ['matt', 'opfer', 'gabel', 'spiess', 'abzug', 'zwischenzug', 'fesselung', 'ungedeckt', 'umwandlung', 'angriff', 'material']
const plain = (n: number) => `${n} ${n === 1 ? 'Prozentpunkt' : 'Prozentpunkte'}`
export const pick = (ms: Motif[]) => [...ms].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))[0] ?? null
function shortWrong(who: string, verb: (du: string, er: string) => string, r: MoveReview, missed: Motif | null, punish: Motif | null, better: string) {
  const it = (m: Motif) => (m.id === 'matt' ? `ein Matt in ${m.mate}` : m.id === 'material' ? `einen Materialgewinn` : m.id === 'ungedeckt' ? 'eine ungedeckte Figur' : m.id === 'angriff' ? 'den Gewinn einer Figur' : m.id === 'opfer' ? 'ein starkes Opfer' : m.id === 'spiess' ? 'einen Spieß' : m.id === 'abzug' ? 'einen Abzugsangriff' : m.id === 'zwischenzug' ? 'einen Zwischenzug' : `eine ${CONCEPT[m.id].title}`)
  const hangs = (m: Motif) => `${NOM[m.targets[0].type]} auf ${m.targets[0].sq}`
  const a = !missed ? '' : missed.id === 'ungedeckt' ? `${who} ${verb('übersiehst', 'übersieht')}, dass ${hangs(missed)} ungedeckt ist. ${better} hätte sie gewonnen.`.replace(/(der \S+ auf \w\d ungedeckt ist\. \S+ hätte) sie/, '$1 ihn') : `${who} ${verb('übersiehst', 'übersieht')} ${it(missed)} mit ${better}.`
  const b = !punish ? '' : punish.id === 'ungedeckt' ? `Nach ${r.san} hängt ${hangs(punish)}.` : `${r.san} erlaubt ${it(punish)}.`
  return [a, b].filter(Boolean).join(' ') || `${r.san} gibt ${plain(Math.max(1, Math.round(r.loss)))} Gewinnchance her. Genauer war ${better}.`
}
/** Vier Schritte: Begriff, betroffene Figur, Folge, Erkennen. Geübte bekommen nur die letzten Hinweise. */
function conceptOf(m: Motif, level: Level, fen: string): Lesson['concept'] {
  const k = CONCEPT[m.id], c = new Chess(fen), who = m.targets.length ? `Betroffen ${m.targets.length > 1 ? 'sind' : 'ist'} ${list(m.targets.map((t) => `${NOM[t.type]} auf ${t.sq}`))}.` : m.id === 'matt' ? `Betroffen ist der König auf ${c.findPiece({ type: 'k', color: c.turn() === 'w' ? 'b' : 'w' })[0]}.` : ''
  const steps = level === 'neu' ? [k.what, who, k.why, k.spot] : level === 'mittel' ? [k.what, who, k.spot] : [who, k.spot]
  return { title: k.title, steps: steps.filter(Boolean), theme: k.theme, lesson: k.lesson }
}
export const phaseName = { eroeffnung: 'Eröffnung', mittelspiel: 'Mittelspiel', endspiel: 'Endspiel' }
export const phaseAt = (r: MoveReview) => phaseOf(r.fen, r.ply)
