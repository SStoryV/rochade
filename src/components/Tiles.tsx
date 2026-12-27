import { Award, BookOpen, Flame, GraduationCap, Puzzle, Rocket, Sun, Swords, Timer, Zap, type LucideIcon } from 'lucide-react'
import { asset } from '../web.ts'
import type { Category } from '../state/store.ts'

/** Ein Symbolsatz in einer Strichstärke. Farbe kommt aus dem Umfeld. */
const ICONS: Record<string, LucideIcon> = { bullet: Rocket, blitz: Zap, schnell: Timer, frei: Sun, flame: Flame, puzzle: Puzzle, taktik: Puzzle, cap: GraduationCap, book: BookOpen, sword: Swords, award: Award }
export function Ic({ id, size = 20 }: { id: string; size?: number }) { const I = ICONS[id] ?? Award; return <I size={size} aria-hidden="true" /> }
export const CAT: Record<Category, string> = { schnell: 'Schnellschach', blitz: 'Blitz', bullet: 'Bullet', frei: 'Ohne Uhr' }
export const CATS: Category[] = ['schnell', 'blitz', 'bullet', 'frei']
export const Mark = ({ size = 28 }: { size?: number }) => <img src={asset('icon.svg')} alt="" width={size} height={size} />
