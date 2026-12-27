import { useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Compass, Dumbbell, FlipVertical2 } from '../components/icons.tsx'
import { Board, type Arrow } from '../components/Board.tsx'
import { EvalBar, Nav, San, TreeView, useAnalysis } from '../components/common.tsx'
import { EngineLines } from '../components/EngineLines.tsx'
import { openingAt, useData, type Eco, type Explorer } from '../data.ts'
import { epd } from '../chess/course.ts'
import { germanName } from '../chess/names.ts'
import { finalScore, GameTree } from '../chess/tree.ts'
import { useStore } from '../state/store.ts'
import { go, moveSound } from '../ui.ts'

export default function ExplorerView({ start }: { start: string }) {
  const eco = useData<Eco>('eco'), ex = useData<Explorer>('explorer'), s = useStore()
  const tree = useRef<GameTree>(null as unknown as GameTree)
  if (!tree.current) { try { tree.current = GameTree.fromMoves(start ? start.split(',') : []) } catch { tree.current = new GameTree() } }
  const [node, setNode] = useState(() => tree.current.mainline().at(-1) ?? tree.current.root), [flip, setFlip] = useState(false), [eng, setEng] = useState(true)
  const an = useAnalysis(node.fen, eng, { multipv: s.settings.lines }), path = tree.current.path(node), name = openingAt(eco, [tree.current.root.fen, ...path.map((n) => n.fen)])
  const here = epd(node.fen), stats = ex?.positions[here], total = stats?.reduce((a, x) => a + x[1] + x[2] + x[3], 0) ?? 0
  const named = useMemo(() => {
    if (!eco) return []
    const c = new Chess(node.fen)
    return c.moves({ verbose: true }).flatMap((m) => { const p = eco.positions[epd(m.after)]; return p ? [{ san: m.san, uci: m.from + m.to + (m.promotion ?? ''), lines: p[0], name: p[1] >= 0 ? eco.openings[p[1]][1] : '' }] : [] }).sort((a, b) => b.lines - a.lines)
  }, [eco, node.fen])
  const rows = [...(stats ?? []).map(([san, w, d, b]) => ({ san, n: w + d + b, w, d, b, book: named.find((x) => x.san === san) })), ...named.filter((x) => !stats?.some((y) => y[0] === x.san)).map((x) => ({ san: x.san, n: 0, w: 0, d: 0, b: 0, book: x }))].sort((a, b) => b.n - a.n || (b.book?.lines ?? 0) - (a.book?.lines ?? 0))
  const add = (m: string | { from: string; to: string; promotion?: string }) => { const n = tree.current.add(node, m); if (n) { moveSound(n.san); setNode(n) } }
  const best = an.lines[0]?.pv[0], arrows: Arrow[] = eng && best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: 'best' }] : []
  const main = node.children[0], de = name && germanName(name.name)
  // Innerhalb derselben Eröffnung reicht der Name der Variante.
  const fam = de?.split(': ')[0], brief = (t: string) => fam && t.startsWith(fam + ': ') ? t.slice(fam.length + 2) : t
  return <div className="play-grid">
    <div className="board-col with-eval">
      {eng && <EvalBar score={finalScore(node.fen) ?? an.lines[0]} flip={flip} />}
      <Board fen={node.fen} flip={flip} movable="both" onMove={add} last={node.uci || undefined} arrows={arrows} />
      <div className="under"><span className="turn"><i className={node.fen.split(' ')[1]} />{node.fen.split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz'}<span className="wide-n">am Zug</span></span>
        <Nav onFirst={() => setNode(tree.current.root)} onPrev={() => node.parent && setNode(node.parent)} onNext={() => main && setNode(main)} onLast={() => { let n = node; while (n.children[0]) n = n.children[0]; setNode(n) }} />
        <button className="icon" aria-label="Brett drehen" title="Brett drehen" onClick={() => setFlip(!flip)}><FlipVertical2 size={18} /></button></div>
    </div>
    <section className="panel explore" aria-label="Eröffnungsexplorer">
      <div className="line-title"><h2>{de ?? 'Grundstellung'}</h2>{name && <span className="tag">{name.eco}</span>}{name && de !== name.name && <small className="en">{name.name}</small>}</div>
      <div className="xtable" role="table" aria-label="Fortsetzungen">
        <div role="row" className="xh"><span role="columnheader">Zug</span><span role="columnheader">{stats ? 'Partien' : 'Varianten'}</span><span role="columnheader">{stats ? 'Weiß · Remis · Schwarz' : 'Name'}</span></div>
        {rows.slice(0, 14).map((r) => <button role="row" key={r.san} onClick={() => add(r.san)}><b role="cell"><San san={r.san} /></b>
          <span role="cell">{r.n ? <>{Math.round((r.n / total) * 100)} %<small>{r.n.toLocaleString('de-DE')}</small></> : r.book?.lines}</span>
          <span role="cell">{r.n > 0 && <span className="wdl" aria-label={`Weiß ${Math.round((r.w / r.n) * 100)} %, Remis ${Math.round((r.d / r.n) * 100)} %, Schwarz ${Math.round((r.b / r.n) * 100)} %`}>{([['w', r.w], ['d', r.d], ['b', r.b]] as const).map(([k, v]) => <i key={k} className={k} style={{ flexGrow: v }}>{v / r.n > 0.14 && Math.round((v / r.n) * 100)}</i>)}</span>}{r.book?.name && <small className="nm">{brief(germanName(r.book.name))}</small>}</span></button>)}
        {eco && !rows.length && <p className="muted pad">Ab hier kennt die Datenbank keine Fortsetzung mehr. Die Engine rechnet weiter.</p>}
      </div>
      {ex && <p className="muted small">{stats ? `${total.toLocaleString('de-DE')} Partien in dieser Stellung. ` : ''}{ex.source}</p>}
      {ex === null && <p className="muted small">Gezählt werden benannte Varianten aus der Eröffnungsliste. Partiestatistiken sind nicht installiert.</p>}
      <EngineLines fen={node.fen} an={an} on={eng} onToggle={() => setEng(!eng)} onMove={(u) => add({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })} />
      <TreeView tree={tree.current} at={node} onPick={setNode} />
      <div className="actions">{name && <a className="btn main" href={`#/eroeffnungen/eco/${name.idx}`}><Dumbbell size={18} />Diese Eröffnung üben</a>}<button className="btn" onClick={() => go('analyse/zuege/' + path.map((n) => n.uci).join(','))}><Compass size={16} />In der Analyse öffnen</button></div>
    </section>
  </div>
}
