import type { ReactNode } from 'react'
import type { Look } from '../content/bots.ts'
import { useStore } from '../state/store.ts'
import { asset, pieceUrl } from '../web.ts'

export type SceneName = 'rochade' | 'taktik' | 'eroeffnung' | 'endspiel' | 'lernen' | 'meister' | 'fehler' | 'remis' | 'sieg' | 'niederlage' | 'reihe' | 'blind' | 'springer' | 'partie' | 'aufgabe' | 'analyse' | 'karten'
/** Gerenderte Figurengruppe auf durchsichtigem Grund. Schmuck, deshalb ohne Beschreibung. */
export const Scene = ({ name, className = '' }: { name: SceneName; className?: string }) => <img className={'art ' + className} src={asset(`art/${name}.webp`)} alt="" decoding="async" />
/** Ladeanzeige: Der Springer umrundet ein kleines Brett. Sie erscheint erst nach einem Moment, damit schnelle Wechsel nicht flackern. */
export const Wait = ({ text }: { text?: string }) => <div className="wait" role="status"><div><i style={{ backgroundImage: pieceUrl(useStore().settings.pieces, 'wN') }} /></div>{text ?? <span className="sr">Wird geladen</span>}</div>

/** Turmi, das Maskottchen: ein kleiner Turm mit Gesicht. */
export function Mascot({ mood = 'froh', size = 84 }: { mood?: 'froh' | 'denkt' | 'oh'; size?: number }) {
  const eye = (x: number) => mood === 'froh' ? <><ellipse cx={x} cy="50" rx="6" ry="7.500" fill="#2b2622" /><circle cx={x + 2} cy="47" r="2.300" fill="#fff" /></> : mood === 'denkt' ? <><ellipse cx={x} cy="50" rx="6" ry="7" fill="#2b2622" /><circle cx={x + 2.500} cy="46" r="2.300" fill="#fff" /><path d={`M${x - 8} 40q8-5 15 0`} stroke="#8a4f22" strokeWidth="3" fill="none" strokeLinecap="round" /></> : <><circle cx={x} cy="50" r="7.500" fill="#fff" /><circle cx={x} cy="50.500" r="4" fill="#2b2622" /></>
  return <svg className="mascot" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <path d="M20 8h13v9h11V8h13v9h11V8h12c2 0 3 1 3 3v15c0 3-1 5-4 7l-4 3v37H25V36l-4-3c-3-2-4-4-4-7V11c0-2 1-3 3-3z" fill="#efe6d0" /><path d="M68 8h12c2 0 3 1 3 3v15c0 3-1 5-4 7l-4 3v37H61c6-14 7-45 7-65z" fill="#cfc3a4" />
    <path d="M23 34h54" stroke="#b3a583" strokeWidth="3" strokeLinecap="round" /><path d="M18 74h64c5 0 8 4 8 9v5c0 3-2 4-4 4H14c-2 0-4-1-4-4v-5c0-5 3-9 8-9z" fill="#efe6d0" /><path d="M72 74h10c5 0 8 4 8 9v5c0 3-2 4-4 4H70c4-4 5-13 2-18z" fill="#cfc3a4" />
    {eye(39)}{eye(61)}<circle cx="30" cy="59" r="4" fill="#e79a80" opacity=".6" /><circle cx="70" cy="59" r="4" fill="#e79a80" opacity=".6" />
    {mood === 'froh' ? <path d="M43 59q7 8 14 0" stroke="#2b2622" strokeWidth="3" fill="#b8432f" strokeLinejoin="round" /> : mood === 'denkt' ? <path d="M45 62h10" stroke="#2b2622" strokeWidth="3" strokeLinecap="round" /> : <ellipse cx="50" cy="63" rx="4" ry="5" fill="#2b2622" />}
  </svg>
}

export function Portrait({ look: l, size = 72 }: { look: Look; size?: number }) {
  const face = <><path d="M40 66h20v14H40z" fill={l.skin} /><path d="M40 70q10 8 20 0v5q-10 8-20 0z" fill="#0002" /><path d="M14 104c0-18 14-26 26-27q10 9 20 0c12 1 26 9 26 27z" fill={l.top} /><ellipse cx="50" cy="48" rx="20" ry="24" fill={l.skin} /><path d="M58 26c10 6 13 18 11 28-2 9-9 16-17 18 10-10 12-30 6-46z" fill="#0001" /></>
  const hair: Record<Look['style'], ReactNode> = {
    kurz: <path d="M29 47c-3-20 7-30 22-30s24 11 20 30c-2-8-4-12-8-15-9 3-20 3-27 0-4 4-6 8-7 15z" fill={l.hair} />, spitz: <path d="M28 46 24 30l9 2 2-13 10 7 7-11 6 11 11-5-1 12 8 1-5 12c-2-7-5-10-9-13-9 2-17 2-26 0-4 3-6 7-8 13z" fill={l.hair} />,
    lang: <path d="M27 82c-6-18-6-42 0-52 5-9 13-13 23-13s18 4 23 13c6 10 6 34 0 52-3-8-3-28-7-42-6-3-10-6-14-10-4 5-10 8-18 10-4 14-4 34-7 42z" fill={l.hair} />, dutt: <><circle cx="50" cy="13" r="10" fill={l.hair} /><path d="M29 48c-3-20 7-30 21-30s24 10 21 30c-3-9-7-14-15-18-8 6-18 8-27 18z" fill={l.hair} /></>,
    locken: <g fill={l.hair}><circle cx="32" cy="29" r="12" /><circle cx="46" cy="21" r="13" /><circle cx="62" cy="24" r="13" /><circle cx="72" cy="37" r="10" /><circle cx="26" cy="43" r="10" /><circle cx="24" cy="57" r="9" /><circle cx="75" cy="52" r="9" /></g>,
    glatze: <path d="M30 52c-3-4-3-10-1-15l3 8zM70 52c3-4 3-10 1-15l-3 8z" fill={l.hair} />, muetze: <path d="M27 38c0-14 10-22 23-22s23 8 23 22z" fill={l.hair} />, maschine: null,
  }
  return <svg className="portrait" viewBox="0 0 100 100" width={size} height={size} style={{ background: l.bg }} aria-hidden="true">
    {l.style === 'maschine' ? <><path d="M14 104c0-16 12-24 26-24h20c14 0 26 8 26 24z" fill={l.top} /><path d="M50 12v10" stroke={l.hair} strokeWidth="4" /><circle cx="50" cy="11" r="5" fill="#6fd08c" /><rect x="24" y="22" width="52" height="50" rx="13" fill={l.skin} /><rect x="31" y="33" width="38" height="20" rx="9" fill="#1c2a32" /><circle cx="41" cy="43" r="4" fill="#6fd08c" /><circle cx="59" cy="43" r="4" fill="#6fd08c" /><path d="M40 62h20" stroke={l.hair} strokeWidth="4" strokeLinecap="round" /></>
      : <>{(l.style === 'lang' || l.style === 'locken') && hair[l.style]}{face}{l.style === 'locken' ? <path d="M30 40c4-12 12-16 21-16s15 5 19 15c-9 0-14-4-18-8-5 5-12 9-22 9z" fill={l.hair} /> : l.style === 'lang' ? <path d="M30 44c1-14 9-21 20-21s19 7 20 21c-8-3-13-7-17-13-5 7-13 11-23 13z" fill={l.hair} /> : hair[l.style]}
        {l.beard && <path d="M31 53c1 14 8 20 19 20s18-6 19-20c-3 6-8 7-12 6-4-2-10-2-14 0-4 1-9 0-12-6z" fill={l.hair} opacity=".88" />}
        <ellipse cx="42" cy="47" rx="2.600" ry="3.200" fill="#2a211d" /><ellipse cx="58" cy="47" rx="2.600" ry="3.200" fill="#2a211d" /><path d="M38 40q4-3 8-1M54 39q4-2 8 1" stroke="#2a211d" strokeWidth="1.800" fill="none" strokeLinecap="round" opacity=".7" /><path d="M43 60q7 6 14 0" stroke={l.beard ? '#f4e6dc' : '#7a2d22'} strokeWidth="2.600" fill="none" strokeLinecap="round" />
        {l.glasses && <g fill="#fff3" stroke="#2a211d" strokeWidth="2"><circle cx="41" cy="47" r="7.500" /><circle cx="59" cy="47" r="7.500" /><path d="M48.500 47h3" /></g>}</>}
  </svg>
}

export function Bubble({ who, children, name }: { who: ReactNode; children: ReactNode; name?: string }) { return <div className="talk">{who}<div className="bubble" aria-live="polite">{name && <b>{name}</b>}{children}</div></div> }
