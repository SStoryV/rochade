import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, GitBranch, Layers, Shuffle, Star, Swords, Trash2, Users } from '../components/icons.tsx'
import { Head, Seg, Txt } from '../components/common.tsx'
import { ask } from '../components/Ask.tsx'
import { Wait } from '../components/Art.tsx'
import { Mini } from '../components/Mini.tsx'
import { Done, StandBar } from '../components/Stand.tsx'
import { lineKey, MixedTrainer, Trainer, type Mode } from '../components/Trainer.tsx'
import { Section } from '../components/ui.tsx'
import { courseFromEco, courses, readCustom, useData, type Eco } from '../data.ts'
import { titleOf, type Course } from '../chess/course.ts'
import { endText, fmtPawns, type Judged } from '../chess/urteil.ts'
import { MASTERED_BOX } from '../state/srs.ts'
import { standOf, stepOf, TONES } from '../state/stand.ts'
import { update, useStore } from '../state/store.ts'
import { go, plural, toTop } from '../ui.ts'

const STEPS = ['Neu', 'Angefangen', 'Geübt', 'Geschafft']
const KINDS = [['haupt', 'Hauptvarianten'], ['neben', 'Nebenvarianten'], ['falle', 'Fallen']] as const

export function CoursePage({ id, start }: { id: string; start: string }) {
  const c = courses().find((x) => x.id === id)
  if (!c) return <Head title="Kurs nicht gefunden"><a className="btn" href="#/eroeffnungen">Zu den Kursen</a></Head>
  return <CourseView course={c} start={start} />
}
/** Jeder Eintrag der Eröffnungsliste lässt sich wie ein Kurs üben, nur ohne eigene Texte. */
export function EcoPage({ idx, side }: { idx: number; side?: 'w' | 'b' }) {
  const eco = useData<Eco>('eco'), c = useMemo(() => (eco?.openings[idx] ? courseFromEco(eco, idx, side) : null), [eco, idx, side])
  if (eco === undefined) return <Wait />
  if (!c) return <Head title="Eröffnung nicht gefunden"><a className="btn" href="#/eroeffnungen/alle">Zur Liste</a></Head>
  return <CourseView course={{ ...c, short: [c.eco, c.name !== c.title && c.name].filter(Boolean).join(', ') }} extra={<Seg label="Du spielst" value={c.side} onChange={(v) => go(`eroeffnungen/eco/${idx}/${v}`)} items={[{ id: 'w', title: 'Weiß' }, { id: 'b', title: 'Schwarz' }]} />} />
}

async function removeCourse(c: Course) {
  if (!(await ask(`Kurs „${c.title}“ löschen?`, 'Kurs löschen'))) return
  update((st) => { st.repertoire = st.repertoire.filter((y) => y !== c.id); st.custom = st.custom.filter((x) => { try { return readCustom(x).id !== c.id } catch { return true } }) })
  go('eroeffnungen')
}

function CourseView({ course: c, start = '', extra }: { course: Course; start?: string; extra?: ReactNode }) {
  const s = useStore(), [line, setLine] = useState(c.lines.find((l) => l.id === start) ?? c.lines[0]), [shown, setShown] = useState(line), [mode, setMode] = useState<Mode>('ansehen'), [mixed, setMixed] = useState(start === 'gemischt'), [open, setOpen] = useState(c.lines.some((l) => l.id === start) ? 1 : 0)
  const [tab, setTab] = useState<'linien' | 'ideen'>('linien'), ends = useData<Judged>('urteile')?.lines, study = !!(c.overview || c.ideasWhite.length)
  const pick = (l: typeof line) => { setMixed(false); setLine(l); setShown(l); setOpen((n) => n + 1) }
  const nx = c.lines[c.lines.findIndex((l) => l.id === shown.id) + 1], mine = s.repertoire.includes(c.id), upNext = c.lines.find((l) => stepOf(s, l) < 3)?.id
  const more = !extra && <nav className="panel aside" aria-label="Weitere Übungsformen"><h3>Weiter üben</h3>{([
    [Shuffle, 'Gemischt trainieren', 'Der Gegner wechselt die Varianten', () => { setMixed(true); toTop() }], [Users, 'Praxistest', 'Gegenzüge aus echten Partien', () => go(`eroeffnungen/praxis/${c.id}`)],
    [Layers, 'Eröffnungskarten', 'Einzelne Stellungen, ein Zug', () => go(`eroeffnungen/karten/${c.id}`)], [Swords, 'Gegen Bot ausspielen', 'Ab dieser Eröffnung weiterspielen', () => go(`spielen/eroeffnung/${c.id}/${shown.id}`)], [GitBranch, 'Alles als Zugbaum', 'Mit Stockfish durchsehen', () => go(`analyse/kurs/${c.id}`)],
  ] as const).map(([I, t, x, f]) => <button key={t} onClick={f}><I size={20} /><span className="row-t"><b>{t}</b><small>{x}</small></span><ChevronRight size={16} className="chev" /></button>)}</nav>
  return <>
    <Head title={titleOf(c)} text={c.short}>{extra}{!extra && <button className={'btn snug' + (mine ? ' on' : '')} aria-label={mine ? 'Im Repertoire' : 'Ins Repertoire'} aria-pressed={mine} onClick={() => update((x) => { x.repertoire = mine ? x.repertoire.filter((y) => y !== c.id) : [...x.repertoire, c.id] })}><Star size={18} solid={mine} /><span className="wide-n">{mine ? 'Im Repertoire' : 'Ins Repertoire'}</span></button>}
      {c.custom && <button className="btn quiet snug" aria-label="Kurs löschen" onClick={() => void removeCourse(c)}><Trash2 size={18} /><span className="wide-n">Löschen</span></button>}</Head>
    {mixed ? <MixedTrainer course={c} onExit={() => setMixed(false)} aside={more} /> : <Trainer course={c} line={line} mode={mode} open={open} aside={more} onMode={(m) => { setLine(shown); setMode(m); toTop() }} onLine={(l) => setShown(l)} next={mode !== 'ansehen' && nx ? { title: 'Nächste Variante', run: () => pick(nx) } : undefined} />}
    <div className="chapter"><div className="chapter-h">{study ? <Seg label="Kursinhalt" value={tab} onChange={setTab} items={[{ id: 'linien', title: plural(c.lines.length, 'Variante', 'Varianten') }, { id: 'ideen', title: 'Ideen und Pläne' }]} /> : <h2>{plural(c.lines.length, 'Variante', 'Varianten')}</h2>}{tab === 'linien' && <div className="cstand"><StandBar x={standOf(s, c)} /><small className="muted">Geschafft ist eine Variante, wenn du sie einmal fehlerfrei und ohne Tipp gespielt hast.</small></div>}</div>
      {tab === 'linien' ? KINDS.map(([k, title]) => { const l = c.lines.filter((x) => x.kind === k); return l.length > 0 && <Section key={k} title={title}><div className="line-list">{l.map((l) => {
        const card = s.srs[lineKey(l)], step = stepOf(s, l), v = ends?.[`${c.id}/${l.id}`], level = card ? `, Wiederholung Stufe ${card.box} von 6` : ''
        return <button key={l.id} className={!mixed && shown.id === l.id ? 'on' : ''} onClick={() => { pick(l); toTop(true) }}>
          <Mini fen={l.fens.at(-1)!} flip={c.side === 'b'} /><span className="row-t"><b>{l.name}{l.id === upNext && step < 3 && <em className="tag good">Als Nächstes</em>}</b><small>{l.summary ? <Txt>{l.summary}</Txt> : plural(l.sans.length, 'Halbzug', 'Halbzüge')}</small>
          <span className="line-foot"><span className={'pips ' + TONES[step]} title={STEPS[step] + level}>{step === 3 ? <Done /> : [1, 2, 3].map((n) => <i key={n} className={step >= n ? 'on' : ''} />)}<small>{card && card.box >= MASTERED_BOX ? 'Beherrscht' : STEPS[step]}</small></span>{v !== undefined && <small className="end" title={`Stockfish am Ende der Variante: ${fmtPawns(v)}`}>{endText(v, c.side)}<b>{fmtPawns(v)}</b></small>}</span></span>
        </button>
      })}</div></Section> })
      : <section className="ideas">{c.overview && <div className="panel"><h2>Worum es geht</h2><p><Txt>{c.overview}</Txt></p></div>}
        <div className="two">{([[c.side === 'w' ? c.ideasWhite : c.ideasBlack, 'Deine Ideen'], [c.side === 'w' ? c.ideasBlack : c.ideasWhite, 'Ideen des Gegners'], [c.plans, 'Nach der Eröffnung'], [c.mistakes, 'Typische Fehler']] as const).map(([list, title]) => list.length > 0 && <div className="panel" key={title}><h3>{title}</h3><ul>{list.map((x) => <li key={x}><Txt>{x}</Txt></li>)}</ul></div>)}</div></section>}
    </div>
  </>
}
