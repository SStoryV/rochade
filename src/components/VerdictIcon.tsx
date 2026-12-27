import { BookOpen, Check, Crosshair, Drama, Lock, Star, ThumbsUp, TrendingDown } from 'lucide-react'
import { VERDICT, type Verdict } from '../chess/classify.ts'

const ICON: Partial<Record<Verdict, typeof Star>> = { beste: Star, exzellent: ThumbsUp, gut: Check, buch: BookOpen, trickreich: Drama, erzwungen: Lock, chanceverpasst: Crosshair, gewinnverpasst: TrendingDown }
const TEXT: Partial<Record<Verdict, string>> = { brillant: '!!', grossartig: '!', interessant: '!?', ungenau: '?!', fehler: '?', patzer: '??' }

/** Zeichen einer Bewertung. Farbe und Form unterscheiden sich, dazu trägt jedes Zeichen seinen Namen. */
export function VIcon({ v, size = 18, quiet = false }: { v: Verdict; size?: number; quiet?: boolean }) {
  const I = ICON[v], name = VERDICT[v].label
  return <span className={'vi v-' + v} style={{ width: size, height: size, fontSize: size * 0.58 }} {...(quiet ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name, title: name })}>{I ? <I size={size * 0.62} strokeWidth={2.8} fill={v === 'beste' ? 'currentColor' : 'none'} /> : TEXT[v]}</span>
}
