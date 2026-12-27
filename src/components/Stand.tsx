import { Check } from 'lucide-react'
import type { Stand } from '../state/stand.ts'
import { Bar } from './common.tsx'

const say = (x: Stand) => x.tone === 'neu' ? 'Noch nicht angefangen' : x.tone === 'gruen' ? 'Geschafft' : `${x.done} von ${x.total} geschafft`
export const Done = ({ size = 18 }: { size?: number }) => <i className="okay" style={{ width: size, height: size }}><Check size={size * 0.7} strokeWidth={3.2} /></i>
/** Streifen mit Ampelfarbe: grau neu, rot am Anfang, gelb mittendrin, grün mit Haken fertig. */
export const StandBar = ({ x }: { x: Stand }) => <div className={'stand ' + x.tone}><Bar value={x.tone === 'neu' ? 0 : Math.max(0.05, x.value)} /><small>{x.tone === 'gruen' && <Done />}{say(x)}</small></div>
export const StandDot = ({ x }: { x: Stand }) => <span className={'sdot ' + x.tone} role="img" aria-label={say(x)} title={say(x)}>{x.tone === 'gruen' ? <Done size={22} /> : <i style={{ ['--v' as string]: Math.max(0.05, x.value) }} />}</span>
