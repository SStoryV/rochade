import { asset } from './web.ts'
import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { epd, parseCourse, parseCourseLine, slug, type Course } from './chess/course.ts'
import { parsePgn } from './chess/pgn.ts'
import { get } from './state/store.ts'

const raw = import.meta.glob('../content/courses/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>
const ORDER = ['alien-gambit', 'italian-game', 'fried-liver', 'stafford-gambit', 'queens-gambit', 'sicilian-defense', 'caro-kann', 'ruy-lopez', 'london-system', 'french-defense', 'kings-indian']
const rank = (c: Course) => { const i = ORDER.indexOf(c.id); return i < 0 ? 99 : i }
let built: Course[] | null = null, customKey = '', custom: Course[] = []

/** PGN-Datei als Kurs: Jede Variante jeder Partie wird eine eigene Linie. */
export function courseFromPgn(src: string, title: string, side: 'w' | 'b'): Course {
  const c: Course = { id: 'eigen-' + slug(title), title, name: title, side, eco: '', level: 'Eigene', group: 'Eigene', short: 'Aus PGN importiert', overview: '', ideasWhite: [], ideasBlack: [], plans: [], mistakes: [], lines: [], comments: {}, custom: true }
  for (const [gi, g] of parsePgn(src).entries()) {
    const base = [g.headers.White, g.headers.Black].filter((x) => x && x !== '?').join(' – ') || (g.headers.Event && g.headers.Event !== '?' ? g.headers.Event : `Kapitel ${gi + 1}`)
    const leaves: string[] = []
    const walk = (n: typeof g.tree.root, text: string) => {
      const t = n.parent ? `${text} ${n.san}${n.comment ? ` {${n.comment}}` : ''}` : text
      if (!n.children.length) { if (n.parent) leaves.push(t) } else for (const k of n.children) walk(k, t)
    }
    if (g.tree.root.fen !== new Chess().fen()) throw new Error('Kurse müssen aus der Grundstellung beginnen')
    walk(g.tree.root, '')
    leaves.forEach((t, i) => { const l = parseCourseLine(c.id, leaves.length > 1 ? `${base} (${i + 1})` : base, i ? 'neben' : 'haupt', '', t, c.comments, side); while (c.lines.some((x) => x.id === l.id)) l.id += 'x'; c.lines.push(l) })
  }
  if (!c.lines.length) throw new Error('Die PGN-Datei enthält keine Züge')
  return c
}
/** Eigene Kurse liegen als Quelltext im Spielstand: entweder im Kursformat oder als "pgn|Seite|Titel" mit PGN darunter. */
export function readCustom(src: string): Course {
  const m = src.match(/^pgn\|([wb])\|([^\n]*)\n([\s\S]*)$/)
  if (m) return courseFromPgn(m[3], m[2], m[1] as 'w' | 'b')
  const c = parseCourse(src); return { ...c, id: 'eigen-' + c.id, custom: true, group: 'Eigene', lines: c.lines.map((l) => ({ ...l, courseId: 'eigen-' + c.id })) }
}
export function courses(): Course[] {
  built ??= Object.values(raw).map(parseCourse).sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))
  const k = get().custom.join('\u0000')
  if (k !== customKey) { customKey = k; custom = get().custom.flatMap((s) => { try { return [readCustom(s)] } catch { return [] } }) }
  return [...custom, ...built]
}

export interface Eco { openings: [string, string, string][]; positions: Record<string, [number, number]> }
export interface Explorer { games: number; source: string; positions: Record<string, [string, number, number, number][]> }
export interface PuzzleSet { source: string; themes: string[]; puzzles: [string, string, string, number, number[]][] }

const cache: Record<string, Promise<unknown>> = {}
/** Lädt eine Datendatei einmalig. Fehlt sie, ist das Ergebnis null und die Oberfläche sagt das offen. */
export function loadData<T>(name: string): Promise<T | null> {
  return (cache[name] ??= fetch(asset(`data/${name}.json`)).then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).catch(() => { delete cache[name]; return null })) as Promise<T | null>
}
export function useData<T>(name: string): T | null | undefined {
  const [d, set] = useState<T | null>()
  useEffect(() => { let on = true; void loadData<T>(name).then((x) => on && set(x)); return () => { on = false } }, [name])
  return d
}

export const DE_NAMES: [RegExp, string][] = [
  [/^Sicilian Defense/, 'Sizilianisch'], [/^French Defense/, 'Französisch'], [/^Ruy Lopez/, 'Spanisch'], [/^Italian Game/, 'Italienisch'], [/^King's Gambit/, 'Königsgambit'], [/^Queen's Gambit/, 'Damengambit'],
  [/^King's Indian Defense/, 'Königsindisch'], [/^Queen's Indian Defense/, 'Damenindisch'], [/^Nimzo-Indian/, 'Nimzowitsch-Indisch'], [/^English Opening/, 'Englisch'], [/^Dutch Defense/, 'Holländisch'], [/^Scandinavian/, 'Skandinavisch'],
  [/^Scotch/, 'Schottisch'], [/^Slav Defense/, 'Slawisch'], [/^Semi-Slav/, 'Halbslawisch'], [/^Russian|^Petrov/, 'Russisch'], [/^Vienna/, 'Wiener Partie'], [/^Danish/, 'Dänisches Gambit'], [/^Four Knights/, 'Vierspringerspiel'], [/^Three Knights/, 'Dreispringerspiel'],
  [/^Catalan/, 'Katalanisch'], [/^Bishop's Opening/, 'Läuferspiel'], [/^Center Game/, 'Mittelgambit'], [/^Alekhine/, 'Aljechin-Verteidigung'], [/^Latvian/, 'Lettisches Gambit'], [/^Benoni/, 'Benoni'], [/^Bird/, 'Bird-Eröffnung'], [/^Queen's Pawn/, 'Damenbauernspiel'], [/^King's Pawn/, 'Königsbauernspiel'], [/^Philidor/, 'Philidor-Verteidigung'], [/^Ponziani/, 'Ponziani-Eröffnung'], [/^Hungarian/, 'Ungarisch'], [/^Zukertort/, 'Zukertort'], [/^Polish/, 'Polnisch'],
]
export const germanOf = (name: string) => DE_NAMES.find(([re]) => re.test(name))?.[1]
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, '')

export function searchOpenings(eco: Eco, q: string, code = ''): number[] {
  const words = fold(q).split(/\s+/).filter(Boolean), out: [number, number][] = []
  eco.openings.forEach(([e, n], i) => {
    if (code && !e.startsWith(code)) return
    const hay = fold(`${e} ${n} ${germanOf(n) ?? ''}`)
    if (words.every((w) => hay.includes(w))) out.push([i, eco.openings[i][2].split(' ').length + (words.length && fold(n).startsWith(words[0]) ? -50 : 0)])
  })
  return out.sort((a, b) => a[1] - b[1] || eco.openings[a[0]][1].localeCompare(eco.openings[b[0]][1])).map((x) => x[0])
}

/** Macht aus einem Eintrag der Eröffnungsliste einen trainierbaren Kurs samt benannter Fortsetzungen. */
export function courseFromEco(eco: Eco, idx: number, side?: 'w' | 'b'): Course {
  const [code, name, moves] = eco.openings[idx], n = moves.split(' ').length, s = side ?? (n % 2 ? 'w' : 'b')
  const c: Course = { id: `eco-${idx}-${s}`, title: name, name, side: s, eco: code, level: '', group: 'ECO', short: '', overview: '', ideasWhite: [], ideasBlack: [], plans: [], mistakes: [], lines: [], comments: {} }
  const subs = eco.openings.map((o, i) => [i, o] as const).filter(([i, o]) => i === idx || o[2].startsWith(moves + ' ')).sort((a, b) => a[1][2].length - b[1][2].length).slice(0, 60)
  for (const [i, o] of subs) {
    const l = parseCourseLine(c.id, i === idx ? 'Grundlinie' : o[1].startsWith(name) ? o[1].slice(name.length).replace(/^[:,]\s*/, '') || 'Fortsetzung' : o[1], i === idx ? 'haupt' : 'neben', '', o[2], c.comments, s)
    l.id = 'e' + i; c.lines.push(l)
  }
  return c
}

/** Name der Stellung oder der letzten benannten Stellung davor. */
export function openingAt(eco: Eco | null | undefined, fens: string[]): { idx: number; eco: string; name: string } | null {
  if (!eco) return null
  for (let i = fens.length - 1; i >= 0; i--) { const p = eco.positions[epd(fens[i])]; if (p && p[1] >= 0) return { idx: p[1], eco: eco.openings[p[1]][0], name: eco.openings[p[1]][1] } }
  return null
}

export const THEMES: { id: string; title: string; text: string; tags: string[] }[] = [
  { id: 'fork', title: 'Gabeln', text: 'Eine Figur greift zwei Ziele an.', tags: ['fork'] },
  { id: 'pin', title: 'Fesselungen', text: 'Eine Figur darf nicht ziehen, weil dahinter etwas Wertvolles steht.', tags: ['pin'] },
  { id: 'skewer', title: 'Spieße', text: 'Die vordere Figur muss weichen, die hintere fällt.', tags: ['skewer'] },
  { id: 'discoveredAttack', title: 'Abzugsangriffe', text: 'Eine Figur zieht weg und öffnet die Linie einer anderen.', tags: ['discoveredAttack', 'discoveredCheck'] },
  { id: 'doubleCheck', title: 'Doppelangriffe', text: 'Zwei Drohungen in einem Zug, bis hin zum Doppelschach.', tags: ['doubleCheck', 'fork'] },
  { id: 'intermezzo', title: 'Zwischenzüge', text: 'Erst ein stärkerer Zug, dann das erwartete Zurückschlagen.', tags: ['intermezzo'] },
  { id: 'deflection', title: 'Ablenkung', text: 'Ein Verteidiger wird von seiner Aufgabe weggelockt.', tags: ['deflection'] },
  { id: 'attraction', title: 'Hinlenkung', text: 'Eine Figur wird auf ein schlechtes Feld gezwungen.', tags: ['attraction'] },
  { id: 'capturingDefender', title: 'Verteidiger beseitigen', text: 'Schlage zuerst die Figur, die das Ziel deckt.', tags: ['capturingDefender'] },
  { id: 'backRankMate', title: 'Grundreihenmatt', text: 'Der König ist hinter den eigenen Bauern gefangen.', tags: ['backRankMate'] },
  { id: 'smotheredMate', title: 'Ersticktes Matt', text: 'Ein Springer setzt den eingesperrten König matt.', tags: ['smotheredMate'] },
  { id: 'mate', title: 'Mattkombinationen', text: 'Matt in einem, zwei oder drei Zügen.', tags: ['mateIn1', 'mateIn2', 'mateIn3'] },
  { id: 'sacrifice', title: 'Opferkombinationen', text: 'Material geben, um mehr zurückzubekommen.', tags: ['sacrifice'] },
  { id: 'kingsideAttack', title: 'Königsangriffe', text: 'Angriff auf den rochierten oder entblößten König.', tags: ['kingsideAttack', 'exposedKing', 'queensideAttack'] },
  { id: 'hangingPiece', title: 'Ungedeckte Figuren', text: 'Etwas steht einfach frei herum.', tags: ['hangingPiece'] },
  { id: 'promotion', title: 'Umwandlung', text: 'Ein Bauer erreicht die letzte Reihe.', tags: ['promotion', 'underPromotion'] },
  { id: 'advancedPawn', title: 'Vorgerückte Bauern', text: 'Ein weit vorgerückter Bauer entscheidet.', tags: ['advancedPawn'] },
  { id: 'defensiveMove', title: 'Verteidigungszüge', text: 'Nur ein genauer Zug hält die Stellung.', tags: ['defensiveMove'] },
  { id: 'pawnEndgame', title: 'Bauernendspiele', text: 'König und Bauern entscheiden.', tags: ['pawnEndgame'] },
  { id: 'rookEndgame', title: 'Turmendspiele', text: 'Die häufigsten Endspiele überhaupt.', tags: ['rookEndgame'] },
  { id: 'bishopEndgame', title: 'Läuferendspiele', text: 'Gute gegen schlechte Läufer.', tags: ['bishopEndgame'] },
  { id: 'opening', title: 'Eröffnungstaktik', text: 'Frühe Fehler sofort bestrafen.', tags: ['opening'] },
  { id: 'middlegame', title: 'Mittelspieltaktik', text: 'Gemischte Motive aus dem Mittelspiel.', tags: ['middlegame'] },
]
export const themeTitle = (id: string) => THEMES.find((t) => t.id === id || t.tags[0] === id)?.title ?? id
export const DIFFICULTY = [
  { id: 'anfaenger', title: 'Anfänger', min: 0, max: 1000 }, { id: 'leicht', title: 'Leicht', min: 1000, max: 1300 }, { id: 'mittel', title: 'Mittel', min: 1300, max: 1700 },
  { id: 'schwer', title: 'Schwer', min: 1700, max: 2100 }, { id: 'meister', title: 'Meister', min: 2100, max: 4000 },
]
