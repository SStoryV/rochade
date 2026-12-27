import { useState } from 'react'
import { Check, ChevronRight, Play } from '../components/icons.tsx'
import { Head, Txt } from '../components/common.tsx'
import { Mini } from '../components/Mini.tsx'
import { Practice } from '../components/Practice.tsx'
import { Count, Podium, Section } from '../components/ui.tsx'
import { EG_GROUPS, ENDGAMES, type Endgame } from '../content/endgames.ts'
import { nextEndgame } from '../state/endgames.ts'
import { count, update, useStore } from '../state/store.ts'
import { go, plural, useTraining } from '../ui.ts'

const LEVEL = ['', 'Grundlage', 'Fortgeschritten', 'Anspruchsvoll']
export default function Endgames({ route }: { route: string[] }) {
  useTraining('lernen')
  const s = useStore(), e = ENDGAMES.find((x) => x.id === route[1])
  if (e) return <Play1 key={e.id} e={e} />
  const done = ENDGAMES.filter((x) => s.endgames[x.id]?.wins).length, nx = nextEndgame(s)
  return <><Head title="Endspiele" text="Wichtige Stellungen gegen Stockfish ausspielen" />
    <Podium hue="endspiele" art="endspiel" kick={done === ENDGAMES.length ? 'Alles geschafft. Zum Auffrischen' : done ? 'Hier geht es weiter' : 'Womit du anfängst'} title={nx.title} text={`${nx.goal === 'win' ? 'Gewinne diese Stellung' : 'Halte diese Stellung remis'}. ${nx.idea.split('. ')[0].replace(/\.$/, '')}.`} value={done / ENDGAMES.length} note={`${done} von ${ENDGAMES.length} Stellungen geschafft`}><a className="btn main" href={`#/endspiele/${nx.id}`}><Play size={17} />{done ? 'Weiter' : 'Anfangen'}</a></Podium>
    {EG_GROUPS.map((g) => <Section key={g.id} title={g.title} text={g.text}><div className="egrid">{ENDGAMES.filter((x) => x.group === g.id).map((x) => { const st = s.endgames[x.id]; return <a key={x.id} className="ecard" href={`#/endspiele/${x.id}`}><Mini fen={x.fen} flip={x.fen.split(' ')[1] === 'b'} /><span className="row-t"><b>{x.title}</b><small>{x.goal === 'win' ? 'Gewinnen' : 'Remis halten'}, {LEVEL[x.level]}</small>{st?.wins ? <span className="tag good"><Check size={13} />{st.best} Züge</span> : st?.tries ? <span className="tag">{plural(st.tries, 'Versuch', 'Versuche')}</span> : null}</span><ChevronRight size={18} className="chev" /></a> })}</div></Section>)}</>
}
function Play1({ e }: { e: Endgame }) {
  const s = useStore(), [n, setN] = useState(0), nx = nextEndgame(s, e.id), st = s.endgames[e.id]
  const rec = (f: (x: { tries: number; wins: number; best: number }) => void) => update((x) => { f((x.endgames[e.id] ??= { tries: 0, wins: 0, best: 0 })) })
  return <><Head title={e.title} text={EG_GROUPS.find((g) => g.id === e.group)!.title}>{st?.wins ? <span className="tag good"><Check size={13} />Geschafft</span> : null}</Head>
    <Count n={ENDGAMES.filter((x) => s.endgames[x.id]?.wins).length} of={ENDGAMES.length} what="Endspielen geschafft" />
    <Practice key={n} title="Der Plan" prompt={e.idea} fen={e.fen} goal={e.goal} nextTitle={`Weiter: ${nx.title}`} onTry={() => rec((x) => { x.tries++ })} onNext={() => { go('endspiele/' + nx.id); setN(n + 1) }}
      onDone={(m) => { rec((x) => { x.wins++; x.best = x.best ? Math.min(x.best, m) : m }); update((x) => count(x, 'endspiele')) }}><ol className="plan-steps">{e.steps.map((t) => <li key={t}><Txt>{t}</Txt></li>)}</ol></Practice></>
}
