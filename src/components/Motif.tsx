import { pieceUrl } from '../web.ts'
import { useStore } from '../state/store.ts'
import { boardStyle } from '../ui.ts'
import { ArrowShape, type Tone } from './Arrows.tsx'

type Mark = [from: string, to: string, tone?: Tone]
/** Ein Ausschnitt von fünf mal drei Feldern je Motiv. Großbuchstaben sind weiße Figuren, wie in einer FEN.
 *  Pfeile nennen Spalte und Zeile, „22“ ist die Mitte unten. „+“ hebt den König im Schach hervor. */
const PICS: Record<string, { rows: [string, string, string]; arrows?: Mark[]; check?: string }> = {
  fork: { rows: ['.k.q.', '.....', '..N..'], arrows: [['22', '10'], ['22', '30']] },
  pin: { rows: ['...k.', '..n..', '.B...'], arrows: [['12', '30']] },
  skewer: { rows: ['.....', 'R.k.q', '.....'], arrows: [['01', '41']], check: '21' },
  discoveredAttack: { rows: ['.....', '.....', 'R.N.q'], arrows: [['22', '30', 'soft'], ['02', '42']] },
  doubleCheck: { rows: ['k...r', '.....', '..Q..'], arrows: [['22', '00'], ['22', '40']] },
  intermezzo: { rows: ['..k..', '....n', 'B..P.'], arrows: [['32', '41', 'soft'], ['02', '20']], check: '20' },
  deflection: { rows: ['..q.R', '.....', 'Q.b..'], arrows: [['20', '40', 'bad'], ['02', '22']] },
  attraction: { rows: ['.kR..', '.....', '...N.'], arrows: [['10', '20', 'bad'], ['32', '20']] },
  capturingDefender: { rows: ['....b', '..n..', '..R.Q'], arrows: [['42', '40', 'soft'], ['22', '21']] },
  backRankMate: { rows: ['R..k.', '..ppp', '.....'], arrows: [['00', '30']], check: '30' },
  smotheredMate: { rows: ['...rk', '...pp', '...N.'], arrows: [['32', '40']], check: '40' },
  mate: { rows: ['..k..', '..Q..', '..K..'], check: '20' },
  sacrifice: { rows: ['..rk.', '..p.p', '.B...'], arrows: [['12', '21']] },
  kingsideAttack: { rows: ['..rk.', '..ppp', '..N.Q'], arrows: [['22', '41'], ['42', '41']] },
  hangingPiece: { rows: ['...b.', '.....', '...R.'], arrows: [['32', '30']] },
  promotion: { rows: ['.....', '..PK.', 'k....'], arrows: [['21', '20']] },
  advancedPawn: { rows: ['...n.', '..P..', '..R..'], arrows: [['21', '30']] },
  defensiveMove: { rows: ['..R..', '.....', 'q...K'], arrows: [['02', '42', 'bad'], ['20', '22']] },
  pawnEndgame: { rows: ['..k..', '.....', '.PK..'] },
  rookEndgame: { rows: ['R..k.', '...P.', 'r...K'] },
  bishopEndgame: { rows: ['...kb', '.P.P.', 'B.K..'] },
  opening: { rows: ['p.ppp', '.....', 'B...Q'], arrows: [['02', '20'], ['42', '20']] },
  middlegame: { rows: ['.q..n', '..N..', 'R..P.'] },
}
/** Kleines Brettbild, das ein Taktikmotiv zeigt, in den gewählten Figuren und Brettfarben. */
export function Motif({ id }: { id: string }) {
  const { settings: st } = useStore(), p = PICS[id]; if (!p) return null
  return <span className="motif" style={boardStyle(st.board, true)} aria-hidden="true">{p.check && <i className="ck" style={{ left: `${+p.check[0] * 20}%`, top: `${+p.check[1] * 33.333}%` }} />}
    {p.rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === '.' ? [] : [<i key={x + '' + y} style={{ left: `${x * 20}%`, top: `${y * 33.333}%`, backgroundImage: pieceUrl(st.pieces, (c < 'a' ? 'w' : 'b') + c.toUpperCase()) }} />])))}
    {p.arrows && <svg viewBox="0 0 5 3">{p.arrows.map(([a, b, tone]) => <ArrowShape key={a + b} x1={+a[0]} y1={+a[1]} x2={+b[0]} y2={+b[1]} tone={tone} />)}</svg>}</span>
}
export const hasMotif = (id: string) => id in PICS
