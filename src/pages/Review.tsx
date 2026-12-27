import type { Mistake } from '../state/store.ts'
import { useMemo, useState } from 'react'
import { Wait } from '../components/Art.tsx'
import { Head } from '../components/common.tsx'
import { Finish } from '../components/ui.tsx'
import { Trainer, lineKey } from '../components/Trainer.tsx'
import { MistakeRunner } from '../components/MistakeRunner.tsx'
import { PuzzleRunner } from '../components/PuzzleRunner.tsx'
import { itemAt } from '../chess/puzzle.ts'
import { courseFromEco, courses, useData, type Eco, type PuzzleSet } from '../data.ts'
import { titleOf, type Course, type CourseLine } from '../chess/course.ts'
import { dueKeys } from '../state/srs.ts'
import { count, get, update } from '../state/store.ts'
import { plural, useTraining } from '../ui.ts'

/** Löst einen Schlüssel aus dem Wiederholungsplan wieder zu Kurs und Linie auf. */
export function findLine(key: string, eco: Eco | null): { course: Course; line: CourseLine } | null {
  const m = key.match(/^line:(.+)\/([^/]+)$/); if (!m) return null
  const e = m[1].match(/^eco-(\d+)-([wb])$/)
  const course = e ? (eco?.openings[+e[1]] ? courseFromEco(eco, +e[1], e[2] as 'w' | 'b') : undefined) : courses().find((c) => c.id === m[1])
  const line = course?.lines.find((l) => lineKey(l) === key)
  return course && line ? { course, line } : null
}

export default function Review() {
  useTraining('eroeffnungen')
  const eco = useData<Eco>('eco'), pz = useData<PuzzleSet>('puzzles'), [queue] = useState(() => dueKeys(get().srs)), [i, setI] = useState(0), [ok, setOk] = useState(0)
  const key = queue[i], next = () => setI(i + 1), ready = eco !== undefined && pz !== undefined
  const it = useMemo<{ mistake: Mistake } | { puzzle: ReturnType<typeof itemAt> } | ReturnType<typeof findLine>>(() => { if (!ready || !key) return null; if (key.startsWith('fehler:')) { const m = get().mistakes[key.slice(7)]; return m?.task ? { mistake: m } : null } if (key.startsWith('puzzle:')) { const n = pz?.puzzles.findIndex((p) => p[0] === key.slice(7)) ?? -1; return pz && n >= 0 ? { puzzle: itemAt(pz, n) } : null } return findLine(key, eco ?? null) }, [key, ready])
  if (!ready) return <Wait />
  if (!key) return <><Head title="Wiederholen" text={queue.length ? 'Für jetzt fertig' : 'Heute ist nichts offen'} /><Finish art={queue.length ? 'sieg' : 'karten'} title={queue.length ? 'Wiederholung geschafft' : 'Nichts fällig'} text={queue.length ? `${ok} von ${plural(queue.length, 'Aufgabe', 'Aufgaben')} auf Anhieb richtig.` : 'Neue Wiederholungen entstehen, wenn du Varianten prüfst, Aufgaben falsch löst oder in einer Partie einen Fehler machst.'}><a className="btn main" href="#/start">Zur Startseite</a><a className="btn" href="#/taktik">Taktik trainieren</a></Finish></>
  const title = i + 1 < queue.length ? 'Weiter' : 'Abschließen', done = (x: boolean) => { update((s) => count(s, 'wiederholt')); if (x) setOk((n) => n + 1) }
  return <><Head title="Wiederholen" text={`${i + 1} von ${queue.length}`} />
    <div className="bar"><i style={{ width: (i / queue.length) * 100 + '%' }} /></div>
    {!it ? <section className="panel solo"><p>Dieser Inhalt ist nicht mehr vorhanden.</p><div className="actions"><button className="btn main" onClick={() => { update((s) => { delete s.srs[key] }); next() }}>Aus dem Plan entfernen</button></div></section>
      : 'mistake' in it ? <MistakeRunner key={key} m={it.mistake} onNext={next} nextTitle={title} onResult={done} />
      : 'puzzle' in it ? <PuzzleRunner key={key} item={it.puzzle} rated={false} onNext={next} nextTitle={title} onResult={done} />
        : <><p className="strip"><b>{titleOf(it.course)}</b>{it.line.name}</p><Trainer key={key} course={it.course} line={it.line} mode="pruefen" onDone={done} next={{ title, run: next }} /></>}
  </>
}
