import { ChevronRight } from 'lucide-react'
import { Portrait } from './Art.tsx'
import { VIcon } from './VerdictIcon.tsx'
import { botOf, foeOf } from '../content/bots.ts'
import type { SavedGame } from '../state/store.ts'
import { plural } from '../ui.ts'

export const REASON: Record<string, string> = { matt: 'durch Matt', patt: 'durch Patt', wiederholung: 'durch dreifache Stellungswiederholung', '50zuege': 'nach der 50-Züge-Regel', material: 'wegen unzureichenden Materials', zeit: 'durch Zeitüberschreitung', aufgabe: 'durch Aufgabe', einigung: 'durch Einigung' }
export const outcome = (g: SavedGame) => (g.result === '1/2-1/2' ? 'remis' : g.mode === 'zwei' ? 'zwei' : g.result === (g.color === 'w' ? '1-0' : '0-1') ? 'sieg' : 'verlust')
const WORD = { sieg: 'Sieg', remis: 'Remis', verlust: 'Verlust', zwei: '' }

/** Eine gespeicherte Partie als Zeile. Führt immer zum Game Review. */
export function GameRow({ g, opening }: { g: SavedGame; opening?: string }) {
  const two = g.mode === 'zwei', o = outcome(g), foe = foeOf(g), acc = two ? null : g.accuracy?.[g.color], best = two ? null : g.tally?.[g.color]
  return <a className="grow" href={`#/review/${g.id}`}>
    {two || g.mode === 'import' ? <span className="glyph"><i className={'dotc ' + g.color} /></span> : <Portrait look={botOf(g.level).look} size={42} />}
    <span className="row-t"><b>{two ? 'Zu zweit' : foe.name}{!two && foe.elo && <em>{foe.elo}</em>}</b><small>{[new Date(g.date).toLocaleDateString('de-DE'), plural(Math.ceil(g.moves.length / 2), 'Zug', 'Züge'), opening ?? REASON[g.reason], g.blind ? 'Blindschach' : ''].filter(Boolean).join(' · ')}</small></span>
    <span className="minis">{best && (['brillant', 'grossartig', 'patzer'] as const).map((v) => best[v] ? <span key={v}><VIcon v={v} size={17} />{best[v]}</span> : null)}</span>
    <span className="acc-s">{acc != null ? <><b>{acc.toFixed(0)} %</b><small>genau</small></> : <small>{g.moves.length ? 'offen' : ''}</small>}</span>
    <span className={'res ' + o}>{WORD[o] || g.result.replace('1-0', '1:0').replace('0-1', '0:1')}</span><ChevronRight size={18} className="chev" /></a>
}
export const GameList = ({ games, title = 'Letzte Partien', all = true }: { games: SavedGame[]; title?: string; all?: boolean }) => games.length ? <section className="sect"><div className="sec"><h2>{title}</h2>{all && <a href="#/partien">Alle Partien</a>}</div><div className="glist">{games.map((g) => <GameRow key={g.id} g={g} />)}</div></section> : null
