import { Chess } from 'chess.js'

export type LineKind = 'haupt' | 'neben' | 'falle'
export interface WrongMove { ply: number; fen: string; san: string; text: string }
export interface CourseLine {
  id: string
  courseId: string
  name: string
  kind: LineKind
  summary: string
  sans: string[]
  ucis: string[]
  /** fens[0] ist die Ausgangsstellung, fens[i] die Stellung nach Halbzug i. */
  fens: string[]
  wrong: WrongMove[]
}
export interface Course {
  id: string
  title: string
  name: string
  side: 'w' | 'b'
  eco: string
  level: string
  group: string
  short: string
  overview: string
  ideasWhite: string[]
  ideasBlack: string[]
  /** Pläne für das Mittelspiel und typische Fehler, aus Sicht der Trainingsseite. */
  plans: string[]
  mistakes: string[]
  lines: CourseLine[]
  /** Kommentar zu der Stellung, die durch einen Zug entstanden ist (Schlüssel: epd). */
  comments: Record<string, string>
  custom?: boolean
}

/** Kurstitel ohne den Zusatz in Klammern: „Italienische Partie (Italian Game)“ wird „Italienische Partie“. */
export const titleOf = (c: Pick<Course, 'title'>) => c.title.replace(/ \([^)]*\)$/, '')

/** Stellungsschlüssel ohne Zugzähler, damit Zugumstellungen zusammenfallen. */
export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export const slug = (s: string) =>
  s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const TOKEN = /\{([^}]*)\}|\[\?(\S+)\s+([^\]]*)\]|(\d+\.+)|([^\s{}[\]]+)/g

export function parseCourseLine(courseId: string, name: string, kind: LineKind, summary: string, movetext: string, comments: Record<string, string>, side: 'w' | 'b'): CourseLine {
  const c = new Chess()
  const line: CourseLine = { id: slug(name), courseId, name, kind, summary, sans: [], ucis: [], fens: [c.fen()], wrong: [] }
  for (const m of movetext.matchAll(TOKEN)) {
    if (m[1] !== undefined) {
      const text = m[1].trim()
      if (text) comments[epd(c.fen())] ??= text
    } else if (m[2] !== undefined) {
      // Fehlerzüge gehören immer zu einer Entscheidung der Trainingsseite: zur anstehenden oder zur gerade getroffenen.
      const ply = c.turn() === side ? line.sans.length : line.sans.length - 1
      const probe = new Chess(line.fens[ply])
      let san: string
      try { san = probe.move(m[2]).san } catch { throw new Error(`${courseId} / ${name}: Fehlerzug ${m[2]} ist in Halbzug ${ply + 1} nicht legal`) }
      line.wrong.push({ ply, fen: line.fens[ply], san, text: m[3].trim() })
    } else if (m[5] !== undefined && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(m[5])) {
      try {
        const mv = c.move(m[5])
        line.sans.push(mv.san); line.ucis.push(mv.from + mv.to + (mv.promotion ?? '')); line.fens.push(c.fen())
      } catch { throw new Error(`${courseId} / ${name}: Zug ${m[5]} ist in Halbzug ${line.sans.length + 1} nicht legal`) }
    }
  }
  if (!line.sans.length) throw new Error(`${courseId} / ${name}: keine Züge`)
  return line
}

export function parseCourse(src: string): Course {
  const text = src.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '')
  const head = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (!head) throw new Error('Kopfbereich zwischen --- fehlt')
  const meta: Record<string, string> = {}
  for (const l of head[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim() }
  if (!meta.titel) throw new Error('Angabe "titel" fehlt')
  if (meta.seite !== 'w' && meta.seite !== 's' && meta.seite !== 'b') throw new Error('Angabe "seite" muss w oder s sein')
  const course: Course = {
    id: meta.id || slug(meta.titel), title: meta.titel, name: meta.name || meta.titel, side: meta.seite === 'w' ? 'w' : 'b',
    eco: meta.eco || '', level: meta.niveau || 'Mittel', group: meta.art || 'Eigene', short: meta.kurz || '',
    overview: '', ideasWhite: [], ideasBlack: [], plans: [], mistakes: [], lines: [], comments: {},
  }
  for (const sec of text.slice(head[0].length).split(/^## /m).slice(1)) {
    const nl = sec.indexOf('\n'), title = sec.slice(0, nl).trim(), body = sec.slice(nl + 1).trim()
    const bullets = () => body.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim())
    if (title === 'Überblick') course.overview = body
    else if (title === 'Ideen Weiß') course.ideasWhite = bullets()
    else if (title === 'Ideen Schwarz') course.ideasBlack = bullets()
    else if (title === 'Nach der Eröffnung') course.plans = bullets()
    else if (title === 'Typische Fehler') course.mistakes = bullets()
    else if (title.startsWith('Linie ')) {
      const [name, kind = 'haupt'] = title.slice(6).split('|').map((s) => s.trim())
      const summary = body.split('\n').filter((l) => l.startsWith('>')).map((l) => l.slice(1).trim()).join(' ')
      const moves = body.split('\n').filter((l) => !l.startsWith('>')).join(' ')
      const line = parseCourseLine(course.id, name, kind as LineKind, summary, moves, course.comments, course.side)
      if (course.lines.some((x) => x.id === line.id)) line.id += '-' + course.lines.length
      course.lines.push(line)
    } else throw new Error(`Unbekannter Abschnitt "${title}"`)
  }
  if (!course.lines.length) throw new Error('Keine Linie gefunden')
  return course
}
