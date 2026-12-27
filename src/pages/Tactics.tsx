import { useMemo, useState } from 'react'
import { Brain, CalendarDays, Play, Target, Timer, type Icon } from '../components/icons.tsx'
import { Motif } from '../components/Motif.tsx'
import { Wait } from '../components/Art.tsx'
import { Bar, Head, Seg } from '../components/common.tsx'
import { PuzzleRunner } from '../components/PuzzleRunner.tsx'
import { DIFFICULTY, THEMES, themeTitle, useData, type PuzzleSet } from '../data.ts'
import { Count, Podium, Section, Stat } from '../components/ui.tsx'
import { Ahead } from './Ahead.tsx'
import { Sprint, SPRINTS } from './Sprint.tsx'
import { dailyIndex, itemAt } from '../chess/puzzle.ts'
import { queue } from '../state/fehler.ts'
import { today, update, useStore } from '../state/store.ts'
import { go, plural, useTraining } from '../ui.ts'

export function matching(d: PuzzleSet, theme: string, level: string) {
  const tags = THEMES.find((t) => t.id === theme)?.tags.map((t) => d.themes.indexOf(t)), diff = DIFFICULTY.find((x) => x.id === level)
  return d.puzzles.flatMap((p, i) => (!tags || p[4].some((t) => tags.includes(t))) && (!diff || (p[3] >= diff.min && p[3] < diff.max)) ? [i] : [])
}
/** Passende Aufgaben zu Thema und Stufe. Neue kommen zuerst, dann noch ungelöste, dann alle. */
export function pool(d: PuzzleSet, theme: string, level: string, rating: number, recent: string[], done: string[] = []) {
  const all = matching(d, theme, level), diff = DIFFICULTY.some((x) => x.id === level), seen = new Set(recent), got = new Set(done), open = all.filter((i) => !got.has(d.puzzles[i][0])), unseen = open.filter((i) => !seen.has(d.puzzles[i][0])), base = unseen.length ? unseen : open.length ? open : all
  if (diff) return base
  const near = [150, 300, 600].map((w) => base.filter((i) => Math.abs(d.puzzles[i][3] - rating) <= w)).find((x) => x.length >= 8)
  return near ?? base
}

export default function Tactics({ route }: { route: string[] }) {
  useTraining('taktik')
  const d = useData<PuzzleSet>('puzzles'), [, asked = '', lv = 'auto'] = route, theme = !asked || ['tag', 'voraus', 'sprint', 'themen'].includes(asked) || themeTitle(asked) !== asked ? asked : 'zufall'
  if (d === undefined) return <Wait />
  if (d === null) return <><Head title="Taktik" /><p className="error">Die Aufgabendatenbank fehlt in dieser Installation.</p></>
  if (theme === 'tag') return <Daily d={d} />
  if (theme === 'voraus') return <Ahead d={d} />
  if (theme === 'sprint') return <Sprint key={lv} d={d} mode={lv} />
  if (theme && theme !== 'themen') return <Session key={theme + lv} d={d} theme={theme} level={lv} />
  return <Hub d={d} />
}

function Hub({ d }: { d: PuzzleSet }) {
  const s = useStore(), p = s.puzzles, [level, setLevel] = useState('auto'), [sort, setSort] = useState<'alle' | 'schwach'>('alle'), tried = p.solved + p.failed, wrong = queue(s).filter((x) => x.due).length, daily = s.daily[today()], best = Math.max(...SPRINTS.map((x) => s.runs['sprint-' + x.id]?.best ?? 0))
  const x = DIFFICULTY.find((y) => y.id === level), range = !x ? 'Passt sich deiner Wertung an' : x.max > 3000 ? `Ab Wertung ${x.min}` : x.min ? `Wertung ${x.min} bis ${x.max}` : `Bis Wertung ${x.max}`
  const amount = useMemo(() => { const got = new Set(p.done); return new Map(THEMES.map((t) => { const l = matching(d, t.id, level); return [t.id, { of: l.length, got: l.filter((i) => got.has(d.puzzles[i][0])).length }] })) }, [d, level, p.done.length])
  const list = THEMES.map((t) => { const y = p.themes[t.id] ?? [0, 0], n = y[0] + y[1]; return { t, n, rate: n ? y[0] / n : null, ...amount.get(t.id)! } }), shown = sort === 'alle' ? list : list.filter((y) => y.n >= 3).sort((a, b) => a.rate! - b.rate!)
  const card = (href: string, I: Icon, title: string, text: string, mark = false) => <a className="mode" href={'#/' + href}><span className={'glyph' + (mark ? ' lit' : '')}><I size={22} /></span><b>{title}</b><small>{text}</small></a>, total = d.puzzles.length
  return <><Head title="Taktik" text={`${total.toLocaleString('de-DE')} geprüfte Aufgaben aus echten Partien`} />
    <Podium hue="taktik" art="taktik" title="Finde den besten Zug" text="Alle Motive gemischt und nah an deiner Wertung. Du weißt vorher nicht, was kommt." value={p.done.length / total} note={`${p.done.length.toLocaleString('de-DE')} von ${total.toLocaleString('de-DE')} gelöst`}
      stats={<><Stat label="Wertung" value={p.rating} /><Stat label="Auf Anhieb" value={p.solved.toLocaleString('de-DE')} /><Stat label="Quote" value={tried ? Math.round((p.solved / tried) * 100) + ' %' : '–'} /><Stat label="In Folge" value={p.streak} note={p.best > p.streak ? `Rekord ${p.best}` : undefined} /></>}>
      <button className="btn main" onClick={() => go('taktik/zufall/auto')}><Play size={17} />Aufgaben lösen</button></Podium>
    <div className="modes">{card('taktik/tag', CalendarDays, 'Tagesrätsel', daily === undefined ? 'Heute noch offen' : daily ? 'Auf Anhieb gelöst' : 'Mit Umweg gelöst', daily === undefined)}{card('taktik/sprint', Timer, 'Sprint', best ? `Rekord ${best}` : 'Auf Zeit, drei Fehler frei')}{card('taktik/voraus', Brain, 'Vorausdenken', s.runs.voraus?.best ? `Rekord ${s.runs.voraus.best}` : 'Züge im Kopf spielen')}{card('fehler', Target, 'Meine Fehler', wrong ? `${wrong} jetzt dran` : 'Aus deinen Partien', wrong > 0)}</div>
    <Section title="Nach Motiv" text={range} more={<Seg label="Reihenfolge" value={sort} onChange={setSort} items={[{ id: 'alle', title: 'Alle' }, { id: 'schwach', title: 'Schwächste zuerst' }]} />}>
      <div className="filters" role="group" aria-label="Schwierigkeit">{[{ id: 'auto', title: 'Automatisch' }, ...DIFFICULTY].map((y) => <button key={y.id} className={'chip' + (level === y.id ? ' on' : '')} aria-pressed={level === y.id} onClick={() => setLevel(y.id)}>{y.title}</button>)}</div>
      {shown.length ? <div className="motifs">{shown.map(({ t, n, rate, of, got }) => <a key={t.id} href={`#/taktik/${t.id}/${level}`}><Motif id={t.id} /><span className="row-t"><b>{t.title}</b><small>{t.text}</small><span className="score-l"><Bar value={of ? got / of : 0} /><small>{got} von {of}{rate !== null && <span className={n < 3 ? '' : rate < 0.5 ? 'c-bad' : rate < 0.7 ? 'c-warn' : ''} title={`Erfolgsquote aus ${plural(n, 'Versuch', 'Versuchen')}`}>, {Math.round(rate * 100)} % richtig</span>}</small></span></span></a>)}</div> : <p className="muted">Ab drei Versuchen je Motiv lässt sich sagen, was dir schwerfällt.</p>}</Section>
    <p className="muted small">{d.source}</p></>
}

function Session({ d, theme, level }: { d: PuzzleSet; theme: string; level: string }) {
  const s = useStore(), [n, setN] = useState(0), [score, setScore] = useState<boolean[]>([])
  const title = theme === 'zufall' ? 'Zufällige Taktik' : themeTitle(theme)
  const item = useMemo(() => { const c = pool(d, theme, level, s.puzzles.rating, s.puzzles.recent, s.puzzles.done); return c.length ? itemAt(d, c[Math.floor(Math.random() * c.length)]) : null }, [n])
  const ids = useMemo(() => new Set(matching(d, theme, level).map((i) => d.puzzles[i][0])), [d, theme, level]), all = d.puzzles.length, part = ids.size < all, got = s.puzzles.done
  return <>
    <Head title={title} text={level === 'auto' ? 'Automatische Schwierigkeit' : DIFFICULTY.find((x) => x.id === level)?.title}><div className="score" aria-label="Verlauf dieser Sitzung">{score.slice(-12).map((x, i) => <i key={i} className={x ? 'ok' : 'no'} />)}</div><span className="tag">Wertung {s.puzzles.rating}</span></Head>
    <Count n={got.filter((x) => ids.has(x)).length} of={ids.size} what={part ? 'gelöst' : 'Taktikaufgaben gelöst'} more={part ? `insgesamt ${got.length.toLocaleString('de-DE')} von ${all.toLocaleString('de-DE')}` : undefined} />
    {item ? <PuzzleRunner key={item.id + n} item={item} rated onNext={() => setN(n + 1)} onResult={(ok) => setScore((x) => [...x, ok])} /> : <p className="muted pad">Zu diesem Motiv gibt es auf dieser Stufe keine Aufgabe. Wähle eine andere Stufe.</p>}
  </>
}

function Daily({ d }: { d: PuzzleSet }) {
  const s = useStore(), day = useState(() => today())[0], item = useMemo(() => itemAt(d, dailyIndex(d, day)), [day])
  return <><Head title="Tägliches Rätsel" text={new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} /><Count n={s.puzzles.done.length} of={d.puzzles.length} what="Taktikaufgaben gelöst" /><PuzzleRunner item={item} rated={false} nextTitle="Weiter trainieren" onNext={() => go('taktik/zufall/auto')} onResult={(ok) => update((s) => { s.daily[day] ??= ok })} /></>
}
