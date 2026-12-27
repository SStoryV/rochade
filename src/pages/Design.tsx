import { useEffect, useState, type ReactNode } from 'react'
import { Check, Play, Volume2 } from '../components/icons.tsx'
import { Board } from '../components/Board.tsx'
import { Head, Seg } from '../components/common.tsx'
import { Switch } from '../components/ui.tsx'
import { EVENTS, SETS, type ToneSet } from '../sound/events.ts'
import { applyVolume, preview, toneSet } from '../sound/player.ts'
import { update, useStore, type Settings } from '../state/store.ts'
import { BACKGROUNDS, BOARDS, boardStyle, PIECES } from '../ui.ts'
import { loadDrawn, pieceUrl } from '../web.ts'

/** Mitten in einer Partie: letzter Zug, viele Figurenarten, beide Farben auf der unteren Hälfte. */
const SHOW = 'r1bq1rk1/pp3pp1/2p2n1p/2bp4/3Nn3/2NBB3/PPP1QPPP/R4RK1 w - - 0 12', LAST = 'g4e4'
const TABS = [['figuren', 'Figuren'], ['brett', 'Brett'], ['farben', 'Farben'], ['toene', 'Töne'], ['anzeige', 'Anzeige']] as const
const SETS2 = [['flach', '2D mit Material'], ['linie', '2D gezeichnet'], ['raum', '3D']] as const, KINDS = [['echt', 'Holz und Stein'], ['flach', 'Einfarbig']] as const
type Tab = (typeof TABS)[number][0]

/** Auswahl als Galerie: alle Möglichkeiten auf einen Blick, in Gruppen, die gewählte mit Haken. */
function Gallery<T extends { title: string; kind: string }>({ all, kinds, value, onPick, draw }: { all: Record<string, T>; kinds: readonly (readonly [string, string])[]; value: string; onPick: (k: string) => void; draw: (k: string, x: T) => ReactNode }) {
  return <>{kinds.map(([kind, title]) => <section className="gal" key={kind} aria-label={title}><h3>{title}</h3><div className="gallery">{Object.entries(all).filter(([, x]) => x.kind === kind).map(([k, x]) => <Pick key={k} title={x.title} text={(x as { text?: string }).text} on={value === k} onClick={() => onPick(k)}>{draw(k, x)}</Pick>)}</div></section>)}</>
}
const Pick = ({ title, text, on, onClick, children }: { title: string; text?: string; on: boolean; onClick: () => void; children: ReactNode }) => <button className="pick" aria-label={title} aria-pressed={on} onClick={onClick}>{children}<span className="pick-t"><b>{title}</b>{text && <small>{text}</small>}</span>{on && <i className="chosen"><Check size={14} /></i>}</button>

export default function Design({ route }: { route: string[] }) {
  const s = useStore().settings, [tab, setTab] = useState<Tab>(TABS.some(([t]) => t === route[1]) ? route[1] as Tab : 'figuren'), set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((x) => { x.settings[k] = v }), tone = toneSet()
  // Die gezeichneten Sätze werden am Handy erst bei Bedarf geladen.
  const [, ready] = useState(false); useEffect(() => { void loadDrawn().then(() => ready(true)) }, [])
  return <><Head title="Design und Töne" text="Jede Änderung gilt sofort und überall" /><div className="play-grid design"><div className="board-col stage"><Board fen={SHOW} last={LAST} /></div>
    <section className="design-side" aria-label="Auswahl"><div className="tabbar" role="tablist">{TABS.map(([id, t]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{t}</button>)}</div>
      {tab === 'figuren' && <Gallery all={PIECES} kinds={SETS2} value={s.pieces} onPick={(k) => set('pieces', k)} draw={(k) => <span className="pcs" style={boardStyle(s.board, true)}>{['wK', 'wQ', 'wN', 'bB', 'bR', 'bN'].map((p) => <i key={p} style={{ backgroundImage: pieceUrl(k, p) }} />)}</span>} />}
      {tab === 'brett' && <Gallery all={BOARDS} kinds={KINDS} value={s.board} onPick={(k) => set('board', k)} draw={(k, b) => <span className={'bd' + (b.img ? ' pic' : '')} style={boardStyle(k, true)}><i style={{ backgroundImage: pieceUrl(s.pieces, 'wN') }} /><i style={{ backgroundImage: pieceUrl(s.pieces, 'bP') }} /></span>} />}
      {tab === 'farben' && <><section className="gal"><h3>Helligkeit</h3><Seg label="Helligkeit" value={s.theme} onChange={(v) => set('theme', v)} items={[{ id: 'dark', title: 'Dunkel' }, { id: 'light', title: 'Hell' }, { id: 'system', title: 'Wie das Gerät' }]} /></section>
        <section className="gal"><h3>Farbton</h3><div className="gallery">{Object.entries(BACKGROUNDS).map(([k, t]) => <Pick key={k} title={t} on={s.bg === k} onClick={() => set('bg', k)}><span className="bgp" data-bg={k}><i /><i /><i /></span></Pick>)}</div></section></>}
      {tab === 'toene' && <div className="panel" data-still>
        <Switch on={s.sound} onChange={(v) => { set('sound', v); if (v) preview(tone, 'move') }} title="Töne abspielen" />
        <label className="field volume"><span><Volume2 size={18} />Lautstärke: {s.volume} %</span><input type="range" min={5} max={100} step={5} value={s.volume} disabled={!s.sound} onChange={(e) => { set('volume', +e.target.value); applyVolume() }} onPointerUp={() => preview(tone, 'move')} onKeyUp={() => preview(tone, 'move')} /></label>
        <Switch on={s.menu} onChange={(v) => { set('menu', v); if (v) preview(tone, 'tap') }} title="Menütöne" text="Ein leiser Ton bei jedem Knopfdruck" />
        <Switch on={s.lift} onChange={(v) => { set('lift', v); if (v) preview(tone, 'lift') }} title="Aufnehmen hörbar" text="Ganz leise, wenn du eine Figur anfasst" />
        <h3>Brett und Figuren</h3><div className="tones" role="radiogroup" aria-label="Klang">{(Object.keys(SETS) as ToneSet[]).map((k) => <button key={k} role="radio" aria-checked={tone === k} className={tone === k ? 'on' : ''} onClick={() => { set('tones', k); preview(k, 'move'); setTimeout(() => preview(k, 'capture'), 260) }}><b>{SETS[k].title}</b><small>{SETS[k].text}</small>{tone === k && <i className="chosen"><Check size={14} /></i>}</button>)}</div>
        <h3>Jeden Ton anhören</h3><p className="muted small">Holzschläge aus freien Klangbibliotheken. Zug und Schlagen haben mehrere Fassungen, tippe öfter.</p><div className="events">{EVENTS.map(([k, t]) => <button key={k} data-ton={k} onClick={() => preview(tone, k)}><Play size={16} />{t}</button>)}</div>
        {!s.sound && <p className="muted small">Die Töne sind ausgeschaltet. Anhören kannst du sie hier trotzdem.</p>}</div>}
      {tab === 'anzeige' && <div className="panel"><Switch on={s.legal} onChange={(v) => set('legal', v)} title="Mögliche Züge anzeigen" text="Punkte auf erlaubten Zielfeldern" /><Switch on={s.coords} onChange={(v) => set('coords', v)} title="Koordinaten anzeigen" text="Buchstaben und Zahlen am Rand" /><Switch on={s.animation} onChange={(v) => set('animation', v)} title="Figuren animieren" text="Figuren gleiten auf ihr Feld" />
        <div className="field"><span>Zugnotation</span><Seg label="Zugnotation" value={s.notation} onChange={(v) => set('notation', v)} items={[{ id: 'figurine', title: '♘f3' }, { id: 'de', title: 'Sf3' }, { id: 'en', title: 'Nf3' }]} /></div></div>}
    </section></div></>
}
