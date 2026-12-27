import { useDeferredValue, useMemo, useState } from 'react'
import { ChevronRight, Compass, Dumbbell, Search } from '../components/icons.tsx'
import { San } from '../components/common.tsx'
import { Wait } from '../components/Art.tsx'
import { Mini } from '../components/Mini.tsx'
import { StandDot } from '../components/Stand.tsx'
import { courseFromEco, courses, searchOpenings, useData, type Eco } from '../data.ts'
import { germanName } from '../chess/names.ts'
import { standOf, type Stand } from '../state/stand.ts'
import { useStore } from '../state/store.ts'
import { go, plural } from '../ui.ts'

const Moves = ({ list, max = 99 }: { list: string[]; max?: number }) => <>{list.slice(0, max).map((x, k) => <span key={k}>{k % 2 ? ' ' : ` ${k / 2 + 1}. `}<San san={x} /></span>)}{list.length > max && ' …'}</>

export default function AllOpenings() {
  const eco = useData<Eco>('eco'), [q, setQ] = useState(''), [code, setCode] = useState(''), [max, setMax] = useState(60), [at, setAt] = useState(-1), dq = useDeferredValue(q), s = useStore(), full = courses()
  const hits = useMemo(() => (eco ? searchOpenings(eco, dq, code) : []), [eco, dq, code]), shown = hits.slice(0, max), cur = shown.includes(at) ? at : shown[0]
  // Nur begonnene Einträge bekommen einen Stand, je Farbe wird der weitere gezeigt.
  const begun = useMemo(() => { const m = new Map<number, Stand>(); if (eco) for (const id of new Set(Object.keys(s.lines).map((k) => /^line:eco-(\d+)-([wb])\//.exec(k)?.slice(1).join()))) { if (!id) continue; const [i, side] = id.split(','); if (!eco.openings[+i]) continue; const x = standOf(s, courseFromEco(eco, +i, side as 'w' | 'b')); if (x.value > (m.get(+i)?.value ?? 0)) m.set(+i, x) } return m }, [eco, s.savedAt, s.lines])
  const view = useMemo(() => (eco && cur !== undefined ? courseFromEco(eco, cur) : null), [eco, cur])
  if (eco === null) return <p className="error">Die Eröffnungsliste konnte nicht geladen werden.</p>
  if (!eco) return <Wait />
  const courseOf = (i: number) => full.find((x) => x.name === eco.openings[i][1]), moves = view?.lines[0].sans ?? []
  return <>
    <div className="finder"><label className="search"><Search size={18} /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setMax(60) }} placeholder="Name oder ECO-Code, zum Beispiel Drachen oder B12" aria-label="Eröffnung suchen" /></label>
      <div className="codes" role="group" aria-label="ECO-Gruppe">{['', 'A', 'B', 'C', 'D', 'E'].map((x) => <button key={x} className={'chip' + (code === x ? ' on' : '')} aria-pressed={code === x} onClick={() => { setCode(x); setMax(60) }}>{x || 'Alle'}</button>)}</div><span className="muted" aria-live="polite">{plural(hits.length, 'Eröffnung', 'Eröffnungen').replace(/^\d+/, (n) => (+n).toLocaleString('de-DE'))}</span></div>
    <div className="all-o"><div className="stack"><div className="eco-list">{shown.map((i) => {
      const [e, n, m] = eco.openings[i], c = courseOf(i), st = c ? standOf(s, c) : begun.get(i)
      return <a key={i} className={i === cur ? 'on' : ''} href={c ? `#/eroeffnungen/kurs/${c.id}` : `#/eroeffnungen/eco/${i}`} onPointerEnter={(x) => x.pointerType === 'mouse' && setAt(i)} onFocus={() => setAt(i)}><span className="eco">{e}</span><span><b>{germanName(n)}</b><small><Moves list={m.split(' ')} max={14} /></small></span>{c && <em className="tag">Kurs</em>}{st && st.tone !== 'neu' && <StandDot x={st} />}<ChevronRight size={16} /></a>
    })}</div>
      {hits.length > max && <button className="btn center" onClick={() => setMax(max + 120)}>Mehr anzeigen</button>}
      {!hits.length && <p className="muted pad">Dazu gibt es keinen Eintrag. Versuche einen anderen Namen, den englischen Namen oder den ECO-Code.</p>}</div>
      {view && <aside className="panel peek" aria-label="Vorschau"><Mini fen={view.lines[0].fens.at(-1)!} flip={view.side === 'b'} big /><div><span className="tag">{view.eco}</span><h2>{view.title}</h2>{view.name !== view.title && <small className="muted">{view.name}</small>}</div><p className="way"><Moves list={moves} /></p>
        <p className="muted small">{view.lines.length > 1 ? `${plural(view.lines.length - 1, 'benannte Fortsetzung', 'benannte Fortsetzungen')} zum Üben` : 'Keine benannte Fortsetzung in der Liste'}</p>
        <div className="actions"><button className="btn main" onClick={() => { const c = courseOf(cur); go(c ? `eroeffnungen/kurs/${c.id}` : `eroeffnungen/eco/${cur}`) }}><Dumbbell size={18} />{courseOf(cur) ? 'Zum Kurs' : 'Üben'}</button><button className="btn quiet" onClick={() => go('eroeffnungen/explorer/' + view.lines[0].ucis.join(','))}><Compass size={16} />Im Explorer</button></div></aside>}
    </div>
  </>
}
