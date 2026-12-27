import { BookOpen, Brain, Chart, Crosshair, Dumbbell, Flag, GraduationCap, House, Knight, Menu, Microscope, Paintbrush, Pawn, Puzzle, RotateCcw, Scale, ClipboardCheck, ScrollText, Settings, Layers, EyeOff, Target, Timer, Trophy, type Icon } from './components/icons.tsx'

/** Farbton eines Bereichs, überall derselbe. */
export type Hue = 'spielen' | 'taktik' | 'eroeffnungen' | 'endspiele' | 'lernen' | 'meister' | 'fehler' | 'auswerten' | 'app'
export interface Place { id: string; title: string; text: string; icon: Icon; hue: Hue; group: 'haupt' | 'training' | 'auswerten' | 'app'; hidden?: boolean }
/** Alle Bereiche an einer Stelle: Seitenleiste, Handyleiste, Übersichten und Suche lesen dieselbe Liste. */
export const PLACES: Place[] = [
  { id: 'start', title: 'Start', text: 'Dein Plan für heute', icon: House, hue: 'spielen', group: 'haupt' },
  { id: 'spielen', title: 'Spielen', text: 'Gegen Bots, mit Trainer oder zu zweit', icon: Pawn, hue: 'spielen', group: 'haupt' },
  { id: 'training', title: 'Training', text: 'Alle Übungsarten im Überblick', icon: Dumbbell, hue: 'taktik', group: 'haupt' },
  { id: 'taktik', title: 'Taktik', text: 'Aufgaben nach Wertung, Motiv oder auf Zeit', icon: Puzzle, hue: 'taktik', group: 'training' },
  { id: 'eroeffnungen', title: 'Eröffnungen', text: 'Kurse, Repertoire und Explorer', icon: BookOpen, hue: 'eroeffnungen', group: 'training' },
  { id: 'endspiele', title: 'Endspiele', text: 'Wichtige Stellungen gegen Stockfish ausspielen', icon: Flag, hue: 'endspiele', group: 'training' },
  { id: 'lernen', title: 'Lektionen', text: 'Schritt für Schritt vom Einstieg zur Strategie', icon: GraduationCap, hue: 'lernen', group: 'training' },
  { id: 'meister', title: 'Meisterpartien', text: 'Berühmte Partien nachspielen und mitraten', icon: Trophy, hue: 'meister', group: 'training' },
  { id: 'fehler', title: 'Meine Fehler', text: 'Stellungen aus deinen eigenen Partien', icon: Target, hue: 'fehler', group: 'training' },
  { id: 'taktik/sprint', title: 'Sprint', text: 'So viele Aufgaben wie möglich auf Zeit', icon: Timer, hue: 'taktik', group: 'training', hidden: true },
  { id: 'taktik/voraus', title: 'Vorausdenken', text: 'Züge im Kopf spielen, ohne die Figuren zu bewegen', icon: Brain, hue: 'taktik', group: 'training', hidden: true },
  { id: 'einschaetzen', title: 'Stellung einschätzen', text: 'Wer steht besser? Dein Urteil gegen Stockfish', icon: Scale, hue: 'auswerten', group: 'training', hidden: true },
  { id: 'koordinaten', title: 'Koordinaten', text: 'Felder schnell und sicher erkennen', icon: Crosshair, hue: 'lernen', group: 'training', hidden: true },
  { id: 'eroeffnungen/karten', title: 'Eröffnungskarten', text: 'Einzelne Stellungen aus deinen Kursen, ein Zug', icon: Layers, hue: 'eroeffnungen', group: 'training', hidden: true },
  { id: 'springer', title: 'Springerlauf', text: 'Den Springer sicher ans Ziel bringen', icon: Knight, hue: 'endspiele', group: 'training', hidden: true },
  { id: 'blind', title: 'Blindschach', text: 'Ohne Sicht auf die Figuren spielen und Stellungen merken', icon: EyeOff, hue: 'endspiele', group: 'training', hidden: true },
  { id: 'wiederholen', title: 'Wiederholen', text: 'Alles, was heute fällig ist', icon: RotateCcw, hue: 'fehler', group: 'training', hidden: true },
  { id: 'analyse', title: 'Analyse', text: 'Brett mit Stockfish, PGN und FEN', icon: Microscope, hue: 'auswerten', group: 'auswerten' },
  { id: 'partien', title: 'Partien', text: 'Archiv mit Suche, Filter und Import', icon: ScrollText, hue: 'auswerten', group: 'auswerten' },
  { id: 'fortschritt', title: 'Fortschritt', text: 'Wertungen, Stärken und Schwächen', icon: Chart, hue: 'auswerten', group: 'auswerten' },
  { id: 'design', title: 'Design und Töne', text: 'Brett, Figuren, Farben und Klang', icon: Paintbrush, hue: 'app', group: 'app' },
  { id: 'pruefung', title: 'App-Prüfung', text: 'Läuft alles? Mit Selbsttest und Checkliste', icon: ClipboardCheck, hue: 'app', group: 'app' },
  { id: 'einstellungen', title: 'Einstellungen', text: 'Engine, Ziele, Daten und Sicherung', icon: Settings, hue: 'app', group: 'app' },
]
export const GROUPS = [['training', 'Training'], ['auswerten', 'Auswerten'], ['app', 'App']] as const
/** Handy: fünf feste Ziele. Alles Weitere liegt unter Training und Mehr. */
export const TABS: { id: string; title: string; icon: Icon }[] = [
  { id: 'start', title: 'Start', icon: House }, { id: 'spielen', title: 'Spielen', icon: Pawn }, { id: 'training', title: 'Training', icon: Dumbbell }, { id: 'eroeffnungen', title: 'Eröffnungen', icon: BookOpen }, { id: 'mehr', title: 'Mehr', icon: Menu },
]
/** Zu welchem Bereich der Seitenleiste eine Seite gehört. */
export const placeOf = (key: string) => ({ wiederholen: 'training', review: 'partien', koordinaten: 'training', einschaetzen: 'training', springer: 'training', blind: 'training', mehr: 'mehr' })[key] ?? key
export const tabOf = (key: string) => { const p = placeOf(key); return TABS.some((t) => t.id === p) ? p : PLACES.find((x) => x.id === p)?.group === 'training' ? 'training' : 'mehr' }
/** Seiten, auf denen geübt wird. Am Handy weicht dort die Leiste unten dem Brett, der Zurück-Knopf bleibt. */
export const focused = ([a, b, c]: string[]) => a === 'wiederholen' || a === 'koordinaten' || a === 'einschaetzen' || a === 'springer' || a === 'blind' || (['endspiele', 'meister', 'lernen', 'fehler'].includes(a) && !!b) || (a === 'taktik' && !!b && b !== 'themen' && (b !== 'sprint' || !!c)) || (a === 'eroeffnungen' && ['kurs', 'praxis', 'karten'].includes(b))
/** Übergeordnete Seite für die Brotkrume und den Zurück-Knopf ohne Verlauf. */
export function parentOf(route: string[]): { path: string; title: string; /** Steht selbst in der Seitenleiste, braucht dort also keinen Weg zurück. */ top?: boolean } | null {
  const key = route[0] || 'start', p = PLACES.find((x) => x.id === key)
  const root = !route[1] || (key === 'eroeffnungen' && ['alle', 'explorer', 'repertoire'].includes(route[1])) || key === 'spielen' || key === 'design' || key === 'fortschritt'
  if (key === 'springer' && !root) return { path: 'springer', title: 'Springerlauf' }
  if (root && TABS.some((t) => t.id === key)) return null
  if (!root && key === 'taktik' && route[1] === 'sprint' && route[2]) return { path: 'taktik/sprint', title: 'Sprint' }
  if (key === 'eroeffnungen' && route[1] === 'praxis') return { path: 'eroeffnungen/kurs/' + route[2], title: 'Kurs' }
  if (!root && p) return { path: key, title: p.title }
  const q = PLACES.find((x) => x.id === (key === 'wiederholen' || ['koordinaten', 'springer', 'blind', 'einschaetzen'].includes(key) ? 'training' : placeOf(key)))
  if (key === 'review') return { path: 'partien', title: 'Partien' }
  if (key === 'wiederholen' || ['koordinaten', 'springer', 'blind', 'einschaetzen'].includes(key)) return { path: 'training', title: 'Training' }
  return q?.group === 'training' ? { path: 'training', title: 'Training', top: true } : q && q.group !== 'haupt' ? { path: 'mehr', title: 'Mehr', top: true } : null
}
