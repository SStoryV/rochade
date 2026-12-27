import { useState } from 'react'
import { Check, Play, Volume2 } from 'lucide-react'
import { Board } from '../components/Board.tsx'
import { Head, Seg } from '../components/common.tsx'
import { Shelf, Switch } from '../components/ui.tsx'
import { EVENTS, SETS, type ToneSet } from '../sound/events.ts'
import { applyVolume, preview, toneSet } from '../sound/player.ts'
import { update, useStore, type Settings } from '../state/store.ts'
import { BACKGROUNDS, BOARDS, boardStyle, PIECES } from '../ui.ts'
import { pieceUrl } from '../web.ts'

/** Mitten in einer Partie: letzter Zug, viele Figurenarten, beide Farben. */
const SHOW = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4'
const TABS = [['figuren', 'Figuren'], ['brett', 'Brett'], ['farben', 'Farben'], ['toene', 'Töne'], ['anzeige', 'Anzeige']] as const
type Tab = (typeof TABS)[number][0]

export default function Design({ route }: { route: string[] }) {
  const s = useStore().settings, [tab, setTab] = useState<Tab>(TABS.some(([t]) => t === route[1]) ? route[1] as Tab : 'figuren'), set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((x) => { x.settings[k] = v }), tone = toneSet()
  const tick = <i className="tick"><Check size={13} /></i>
  return <><Head title="Design und Töne" text="Jede Änderung gilt sofort und überall" /><div className="play-grid design"><div className="board-col"><Board fen={SHOW} last="e1g1" /></div>
    <section className="panel" aria-label="Auswahl"><div className="tabbar" role="tablist">{TABS.map(([id, t]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{t}</button>)}</div>
      {tab === 'figuren' && <><h2>{PIECES[s.pieces] ?? 'Rochade'}</h2><Shelf label="Figurensätze" className="pickers" focus={s.pieces}>{Object.entries(PIECES).map(([k, t]) => <button key={k} aria-label={t} aria-pressed={s.pieces === k} onClick={() => set('pieces', k)}><span className="pcs" style={boardStyle(s.board)}>{['wN', 'bQ', 'wK', 'bP'].map((p) => <i key={p} style={{ backgroundImage: pieceUrl(k, p) }} />)}</span><b>{t}</b>{s.pieces === k && tick}</button>)}</Shelf></>}
      {tab === 'brett' && <><h2>{(BOARDS[s.board] ?? BOARDS.himmel).title}</h2><Shelf label="Bretter" className="pickers" focus={s.board}>{Object.entries(BOARDS).map(([k, b]) => <button key={k} aria-label={b.title} aria-pressed={s.board === k} onClick={() => set('board', k)}><span className={'bd' + (b.img ? ' pic' : '')} style={boardStyle(k)} /><b>{b.title}</b>{s.board === k && tick}</button>)}</Shelf></>}
      {tab === 'farben' && <><div className="field"><span>Helligkeit</span><Seg label="Helligkeit" value={s.theme} onChange={(v) => set('theme', v)} items={[{ id: 'dark', title: 'Dunkel' }, { id: 'light', title: 'Hell' }, { id: 'system', title: 'Wie das Gerät' }]} /></div>
        <h3>Farbton</h3><Shelf label="Farbtöne" className="pickers" focus={s.bg}>{Object.entries(BACKGROUNDS).map(([k, t]) => <button key={k} aria-label={t} aria-pressed={s.bg === k} onClick={() => set('bg', k)}><span className="bgp" data-bg={k}><i /><i /><i /></span><b>{t}</b>{s.bg === k && tick}</button>)}</Shelf></>}
      {tab === 'toene' && <div className="stack" data-still>
        <Switch on={s.sound} onChange={(v) => { set('sound', v); if (v) preview(tone, 'move') }} title="Töne abspielen" />
        <label className="field volume"><span><Volume2 size={16} />Lautstärke: {s.volume} %</span><input type="range" min={5} max={100} step={5} value={s.volume} disabled={!s.sound} onChange={(e) => { set('volume', +e.target.value); applyVolume() }} onPointerUp={() => preview(tone, 'move')} onKeyUp={() => preview(tone, 'move')} /></label>
        <Switch on={s.menu} onChange={(v) => { set('menu', v); if (v) preview(tone, 'tap') }} title="Menütöne" text="Ein leiser Ton bei jedem Knopfdruck" />
        <Switch on={s.lift} onChange={(v) => { set('lift', v); if (v) preview(tone, 'lift') }} title="Aufnehmen hörbar" text="Ganz leise, wenn du eine Figur anfasst" />
        <h3>Brett und Figuren</h3><div className="tones" role="radiogroup" aria-label="Klang">{(Object.keys(SETS) as ToneSet[]).map((k) => <button key={k} role="radio" aria-checked={tone === k} className={tone === k ? 'on' : ''} onClick={() => { set('tones', k); preview(k, 'move'); setTimeout(() => preview(k, 'capture'), 260) }}><b>{SETS[k].title}</b><small>{SETS[k].text}</small>{tone === k && tick}</button>)}</div>
        <h3>Jeden Ton anhören</h3><p className="muted small">Holzschläge aus freien Klangbibliotheken. Zug und Schlagen haben mehrere Fassungen, tippe öfter.</p><div className="events">{EVENTS.map(([k, t]) => <button key={k} data-ton={k} onClick={() => preview(tone, k)}><Play size={14} />{t}</button>)}</div>
        {!s.sound && <p className="muted small">Die Töne sind ausgeschaltet. Anhören kannst du sie hier trotzdem.</p>}</div>}
      {tab === 'anzeige' && <div className="stack"><Switch on={s.legal} onChange={(v) => set('legal', v)} title="Mögliche Züge anzeigen" text="Punkte auf erlaubten Zielfeldern" /><Switch on={s.coords} onChange={(v) => set('coords', v)} title="Koordinaten anzeigen" text="Buchstaben und Zahlen am Rand" /><Switch on={s.animation} onChange={(v) => set('animation', v)} title="Figuren animieren" text="Figuren gleiten auf ihr Feld" />
        <div className="field"><span>Zugnotation</span><Seg label="Zugnotation" value={s.notation} onChange={(v) => set('notation', v)} items={[{ id: 'figurine', title: '♘f3' }, { id: 'de', title: 'Sf3' }, { id: 'en', title: 'Nf3' }]} /></div></div>}
    </section></div></>
}
