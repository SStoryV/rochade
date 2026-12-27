import { Chess } from 'chess.js'
import { fmtScore } from './classify.ts'
import { describeMove } from './describe.ts'
import { parts } from './exchange.ts'
import { pvToSan } from './uci.ts'
import type { MoveReview } from './review.ts'

const NAME: Record<string, string> = { n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', p: 'den Bauern' }
/** Kurze Begründung. Nennt nur, was die Rechnung oder die Stellung belegt. */
export function explainMove(fen: string, r: MoveReview): string {
  const c = new Chess(fen), what = describeMove(fen, r.san); c.move(parts(r.uci)); const next = c.fen(), after = pvToSan(next, r.line), before = pvToSan(fen, r.line)
  const better = r.bestSan && r.bestUci !== r.uci ? ` Stärker war ${r.bestSan}.` : ''
  const take = r.line[0] ? c.get(r.line[0].slice(2, 4) as 'a1') : undefined, given = take ? `${NAME[take.type]} auf ${r.line[0].slice(2, 4)}` : 'Material'
  switch (r.verdict) {
    case 'brillant': return `${what} Der Zug bietet ${given} an, und das Opfer ist korrekt.${after[1] ? ` Nach ${after[0]} folgt ${after[1]}.` : ''} Bewertung danach: ${fmtScore(r.after)}.`
    case 'grossartig': return `${what} Nur dieser Zug hält die Bewertung von ${fmtScore(r.after)}. Jede Alternative ist deutlich schwächer.`
    case 'beste': return c.isCheckmate() ? what : `${what} Stockfish wählt denselben Zug.`
    case 'exzellent': return `${what} Praktisch gleichwertig mit dem besten Zug${r.bestSan ? ` ${r.bestSan}` : ''}.`
    case 'gut': return `${what} Solide.${better}`
    case 'buch': return `${what} Die Stellung steht in der Eröffnungsdatenbank.`
    case 'interessant': return `${what} Der Zug bietet ${given} an. Das ist spielbar, aber nicht die beste Wahl.${better}`
    case 'trickreich': return `${what} Verlockend für den Gegner ist ${after[0]}, doch das ist ein Fehler${after[1] ? ` wegen ${after[1]}` : ''}.${better}`
    case 'erzwungen': return new Chess(fen).moves().length === 1 ? `${what} Es gab keinen anderen legalen Zug.` : `${what} Jeder andere Zug wird matt gesetzt.`
    case 'gewinnverpasst': return `Hier lag der Gewinn auf dem Brett: ${before.slice(0, 3).join(' ')}. Nach ${r.san} ist die Partie wieder offen.`
    case 'chanceverpasst': return `Möglich war ${before.slice(0, 3).join(' ')}. ${before[0] ? describeMove(fen, before[0]) : ''} ${r.san} lässt die Gelegenheit aus.`
    default: return r.after.mate !== undefined && (r.after.mate > 0) !== (r.mover === 'w') && Math.abs(r.after.mate) >= 1 && after[0] ? `Der Gegner hat ${after[0]} und setzt ${Math.abs(r.after.mate) === 1 ? 'sofort' : `in ${Math.abs(r.after.mate)} Zügen`} matt.${better}` : `${r.verdict === 'ungenau' ? 'Etwas ungenau.' : ''}${after[0] ? ` Der Gegner hat ${after[0]}. ${describeMove(next, after[0])}` : ` ${what}`}${better}`.trim()
  }
}
export const HARD = ['keine besondere Hürde', 'anspruchsvoll zu beantworten', 'schwierig zu beantworten']
