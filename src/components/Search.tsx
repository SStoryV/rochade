import { useMemo, useRef, useState } from 'react'
import { BookOpen, Flag, GraduationCap, Puzzle, Microscope, Search as Icon, Trophy, type LucideIcon } from 'lucide-react'
import { Dialog } from './common.tsx'
import { courses, fold, THEMES } from '../data.ts'
import { LESSONS } from '../content/lessons.ts'
import { MASTERS } from '../content/masters.ts'
import { ENDGAMES } from '../content/endgames.ts'
import { PLACES } from '../nav.ts'
import { get } from '../state/store.ts'
import { go } from '../ui.ts'

interface Hit { title: string; sub: string; path: string; icon: LucideIcon; hay: string }
const hit = (title: string, sub: string, path: string, icon: LucideIcon, extra = ''): Hit => ({ title, sub, path, icon, hay: fold(`${title} ${sub} ${extra}`) })
export function searchAll(q: string, all = index()): Hit[] {
  const words = fold(q).split(/\s+/).filter(Boolean); if (!words.length) return all.filter((h) => h.sub === 'Bereich').slice(0, 8)
  const score = (h: Hit) => (fold(h.title).startsWith(words[0]) ? 0 : fold(h.title).includes(words[0]) ? 1 : 2) + (h.sub === 'Bereich' ? 0 : 0.5)
  return all.filter((h) => words.every((w) => h.hay.includes(w))).sort((a, b) => score(a) - score(b)).slice(0, 14)
}
export function index(): Hit[] {
  return [
    ...PLACES.map((p) => hit(p.title, 'Bereich', p.id, p.icon, p.text)), hit('Tägliches Rätsel', 'Bereich', 'taktik/tag', Puzzle), hit('Explorer', 'Bereich', 'eroeffnungen/explorer', BookOpen), hit('Mein Repertoire', 'Bereich', 'eroeffnungen/repertoire', BookOpen),
    ...courses().flatMap((c) => [hit(c.title, 'Eröffnungskurs', `eroeffnungen/kurs/${c.id}`, BookOpen, `${c.name} ${c.eco}`), ...c.lines.map((l) => hit(l.name, c.title, `eroeffnungen/kurs/${c.id}/${l.id}`, BookOpen))]),
    ...THEMES.map((t) => hit(t.title, 'Taktikmotiv', `taktik/${t.id}/auto`, Puzzle, t.text)), ...get().studies.map((x) => hit(x.name, 'Gespeicherte Analyse', `analyse/studie/${x.id}`, Microscope)), ...LESSONS.map((l) => hit(l.title, 'Lektion', `lernen/${l.id}`, GraduationCap, l.intro)), ...ENDGAMES.map((e) => hit(e.title, 'Endspiel', `endspiele/${e.id}`, Flag, e.idea)), ...MASTERS.map((g) => hit(g.title, 'Meisterpartie', `meister/${g.id}`, Trophy, `${g.white} ${g.black} ${g.place} ${g.year}`)),
  ]
}
/** Schnellsuche über alle Bereiche, Kurse, Varianten, Motive, Lektionen und Endspiele. */
export function Search({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), all = useMemo(index, []), hits = useMemo(() => searchAll(q, all), [q, all]), list = useRef<HTMLDivElement>(null)
  const open = (h?: Hit) => { if (h) { onClose(); go(h.path) } }, step = (d: number) => { const n = Math.max(0, Math.min(hits.length - 1, at + d)); setAt(n); list.current?.children[n]?.scrollIntoView({ block: 'nearest' }) }
  return <Dialog title="Suche" onClose={onClose}><label className="search"><Icon size={18} /><input autoFocus type="search" value={q} placeholder="Bereich, Eröffnung, Motiv oder Lektion" aria-label="Alles durchsuchen" onChange={(e) => { setQ(e.target.value); setAt(0) }}
    onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); step(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) } else if (e.key === 'Enter') open(hits[at]) }} /></label>
    <div className="hits" ref={list}>{hits.map((h, i) => <button key={h.path + h.title} className={i === at ? 'on' : ''} onPointerEnter={() => setAt(i)} onClick={() => open(h)}><h.icon size={18} /><b>{h.title}</b><small>{h.sub}</small></button>)}{!hits.length && <p className="muted pad">Dazu gibt es nichts. Eröffnungen aus der großen Liste findest du unter Eröffnungen, Alle.</p>}</div></Dialog>
}
