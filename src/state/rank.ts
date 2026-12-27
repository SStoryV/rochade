import { LESSONS } from '../content/lessons.ts'
import { levelOf } from '../content/bots.ts'
import { MASTERED_BOX } from './srs.ts'
import { today, type Category, type State } from './store.ts'

/** Einteilung nach geschätzter Dauer: Grundzeit plus 40 Züge Inkrement. */
export const categoryOf = (base: number, inc: number): Category => { const t = base + 40 * inc; return !base ? 'frei' : t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'schnell' }
export const eloAfter = (mine: number, foe: number, score: number) => Math.round(Math.max(100, mine + 32 * (score - 1 / (1 + 10 ** ((foe - mine) / 400)))))

/** Tage in Folge mit Training. Ein noch leerer heutiger Tag bricht die Serie nicht. */
export function streakOf(time: State['time'], now = new Date()) {
  const has = (d: Date) => Object.values(time[today(d)] ?? {}).some((v) => (v ?? 0) > 0), d = new Date(now); let n = 0
  if (!has(d)) d.setDate(d.getDate() - 1)
  while (has(d)) { n++; d.setDate(d.getDate() - 1) }
  return n
}
export const STEP = 20
export const LEAGUES = ['Holz', 'Stein', 'Bronze', 'Silber', 'Gold', 'Kristall']
export const leagueOf = (solved: number) => { const level = Math.floor(solved / STEP) + 1; return { level, into: solved % STEP, name: LEAGUES[Math.min(LEAGUES.length - 1, Math.floor((level - 1) / 5))] } }

export function awards(s: State) {
  const wins = s.games.filter((g) => g.mode !== 'zwei' && g.result === (g.color === 'w' ? '1-0' : '0-1')), mastered = Object.entries(s.srs).filter(([k, c]) => k.startsWith('line:') && c.box >= MASTERED_BOX).length, fin = LESSONS.filter((l) => s.lessons[l.id]?.finished).length
  const best = Math.max(0, ...wins.filter((g) => g.mode !== 'trainer').map((g) => levelOf(g.level).elo)), list: [string, string, 'puzzle' | 'cap' | 'book' | 'sword' | 'flame', number, number][] = [
    ['Erste Lektion', 'Schließe eine Lektion ab', 'cap', fin, 1], ['Taktiker', 'Löse 10 Aufgaben', 'puzzle', s.puzzles.solved, 10], ['Treffsicher', 'Löse 5 Aufgaben in Folge', 'puzzle', s.puzzles.best, 5], ['Erster Sieg', 'Gewinne eine Partie', 'sword', wins.length, 1],
    ['Sitzt', 'Beherrsche eine Variante', 'book', mastered, 1], ['Eine Woche', 'Trainiere 7 Tage in Folge', 'flame', streakOf(s.time), 7], ['Hundert', 'Löse 100 Aufgaben', 'puzzle', s.puzzles.solved, 100], ['Repertoire', 'Beherrsche 10 Varianten', 'book', mastered, 10],
    ['Vereinsreif', 'Besiege Nora oder stärker', 'sword', best, 1400], ['Studiert', 'Schließe alle Lektionen ab', 'cap', fin, LESSONS.length], ['Expertensieg', 'Besiege Amara oder stärker', 'sword', best, 2100], ['Endspielstark', 'Schaffe 10 Endspiele', 'cap', Object.values(s.endgames).filter((e) => e.wins).length, 10], ['Auf Meisterspuren', 'Spiele 5 Meisterpartien nach', 'book', Object.values(s.masters).filter((m) => m.runs).length, 5], ['Sprungsicher', 'Sammle 45 Sterne im Springerlauf', 'puzzle', Object.values(s.stages).reduce((a, b) => a + b, 0), 45], ['Ohne Sicht', 'Gewinne eine Blindpartie', 'sword', Object.values(s.blind).reduce((a, x) => a + (x?.wins ?? 0), 0), 1], ['Alle Sterne', 'Hole alle 90 Sterne im Springerlauf', 'puzzle', Object.values(s.stages).reduce((a, b) => a + b, 0), 90], ['Leeres Brett', 'Gewinne eine Partie in Stufe 3 des Blindschachs', 'sword', s.blind[3]?.wins ?? 0, 1], ['Kartenkenner', '50 Eröffnungskarten sicher', 'book', Object.values(s.cards).filter((c) => c.box >= MASTERED_BOX).length, 50], ['Weitblick', 'Finde 10 Züge in einem Lauf Vorausdenken', 'puzzle', s.runs.voraus?.best ?? 0, 10], ['Tausend', 'Löse 1000 Aufgaben', 'puzzle', s.puzzles.solved, 1000],
  ]
  return list.map(([title, text, icon, have, need]) => ({ title, text, icon, value: Math.min(1, have / need), done: have >= need })).sort((a, b) => +b.done - +a.done)
}
