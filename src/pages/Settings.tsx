import { asset, saveFile, WEB } from '../web.ts'
import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from '../components/icons.tsx'
import { ask } from '../components/Ask.tsx'
import { Dialog, Head, Seg } from '../components/common.tsx'
import { engine } from '../chess/engine.ts'
import { APP, guarded, installed, iphone, retry, useOffline } from '../pwa.ts'
import { snapshots, type Snapshot } from '../state/disk.ts'
import { GOALS } from '../state/plan.ts'
import { fresh, hydrate, replaceAll, saveStatus, today, update, useStore, type Settings as S, type State } from '../state/store.ts'
import { plural } from '../ui.ts'

export default function Settings() {
  const st = useStore(), s = st.settings, set = <K extends keyof S>(k: K, v: S[K]) => update((x) => { x.settings[k] = v }), [msg, setMsg] = useState(''), [lic, setLic] = useState(''), file = useRef<HTMLInputElement>(null), cores = navigator.hardwareConcurrency || 4
  const save = () => void saveFile(`rochade-${today()}.json`, JSON.stringify(st), 'application/json').then(() => { update((x) => { x.backup = Date.now() }); setMsg('Sicherung gespeichert.') }).catch(() => setMsg('Die Sicherung wurde nicht gespeichert.'))
  const date = (d: string | number) => new Date(typeof d === 'string' ? d + 'T12:00' : d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), size = (d: State) => `${plural(d.games.length, 'Partie', 'Partien')}, ${plural(Object.keys(d.days).length, 'Trainingstag', 'Trainingstage')}`
  const [old, setOld] = useState<Snapshot[]>([]), look = () => void snapshots().then(setOld)
  useEffect(look, [])
  const restore = async (f: File) => {
    let d: State | null = null; try { d = hydrate(JSON.parse(await f.text())) } catch { /* keine Sicherung */ }
    if (!d) return setMsg('Diese Datei ist keine gültige Rochade-Sicherung.')
    if (!await ask(`Sicherung${d.savedAt ? ` vom ${date(d.savedAt)}` : ''} laden (${size(d)})? Sie ersetzt deinen jetzigen Stand (${size(st)}). Der bleibt unter „Früherer Stand“ abrufbar.`, 'Sicherung laden')) return
    await replaceAll(d); setMsg(`Sicherung geladen: ${size(d)}.`); look()
  }
  const goBack = async (x: Snapshot) => {
    let d: State | null = null; try { d = hydrate(JSON.parse(x.body)) } catch { /* unlesbar */ }
    if (!d) return setMsg('Dieser Stand ist nicht lesbar.')
    const day = x.key.slice(4), before = x.key === 'vor', name = before ? 'Stand vor der letzten Änderung' : `Stand vom ${date(day)}`
    if (!await ask(before ? `Zum Stand vor dem letzten Laden, Zurücksetzen oder Löschen zurückkehren (${size(d)})?` : `Training und Einstellungen auf den Stand vom ${date(day)} zurücksetzen? Deine Partien bleiben alle erhalten.`, 'Zurücksetzen')) return
    if (!before) { const have = new Set(st.games.map((g) => g.id)); d.games = [...st.games, ...d.games.filter((g) => !have.has(g.id))].sort((a, b) => b.date - a.date) }
    await replaceAll(d); setMsg(`${name} geladen.`); look()
  }
  const wipe = async () => { if (await ask('Gesamten Fortschritt löschen? Der bisherige Stand bleibt auf diesem Gerät unter „Früherer Stand“ abrufbar, bis du das nächste Mal etwas lädst oder löschst.', 'Alles löschen')) { const f = fresh(); f.settings = s; await replaceAll(f); setMsg('Fortschritt gelöscht.'); look() } }
  return <>
    <Head title="Einstellungen" />
    <div className="settings"><div>
      <a className="rowx card" href="#/design"><span className="row-t"><b>Design und Töne</b><small>Figuren, Brett, Farben, Klang und Lautstärke</small></span><ChevronRight size={18} className="chev" /></a>
      {APP && <AppState />}
      <section><h2>Training</h2><div className="field"><span>Tagesziel</span><Seg label="Tagesziel" value={String(s.goal)} onChange={(v) => set('goal', +v)} items={GOALS.map((g) => ({ id: String(g), title: `${g} Min.` }))} /></div><p className="muted small">Der Plan auf der Startseite richtet sich danach und nach dem, was fällig ist oder dir schwerfällt.</p></section>
      <section><h2>Stockfish</h2>
        <label className="field"><span>Rechenkerne: {engine.multi ? s.threads : 1}</span><input type="range" min={1} max={Math.max(1, Math.min(16, cores - 1))} value={s.threads} disabled={!engine.multi} onChange={(e) => set('threads', +e.target.value)} /></label>
        {!engine.multi && <p className="muted small">{WEB ? 'Mehrere Kerne gibt es nur im Programm für Windows.' : 'Mehrere Kerne sind nur über das Startprogramm verfügbar.'}</p>}
        {!WEB && <div className="field"><span>Arbeitsspeicher für die Engine</span><Seg label="Arbeitsspeicher" value={String(s.hash)} onChange={(v) => set('hash', +v)} items={['64', '128', '256', '512'].map((x) => ({ id: x, title: x + ' MB' }))} /></div>}
        <div className="field"><span>Angezeigte Varianten</span><Seg label="Angezeigte Varianten" value={String(s.lines)} onChange={(v) => set('lines', +v)} items={['1', '2', '3', '4', '5'].map((x) => ({ id: x, title: x }))} /></div></section>
      <section><h2>Game Review</h2><div className="field"><span>Erklärungen</span><Seg label="Erklärungen" value={s.coach ?? 'auto'} onChange={(v) => set('coach', v)} items={[{ id: 'auto', title: 'Automatisch' }, { id: 'neu', title: 'Ausführlich' }, { id: 'mittel', title: 'Normal' }, { id: 'stark', title: 'Knapp' }]} /></div><p className="muted small">Automatisch richtet sich nach deiner Wertung. Ausführlich erklärt jeden Fachbegriff.</p></section>
      </div><div><section><h2>Deine Daten</h2><p className="muted">{saveStatus === 'ok' ? 'Der Fortschritt liegt als Datei auf deinem PC, unter %APPDATA%\\Rochade. Im Ordner „Sicherungen“ daneben liegt der Stand der letzten sieben Tage.' : saveStatus === 'cloud' ? 'Der Fortschritt ist privat bei dieser Seite gespeichert.' : saveStatus === 'local' && WEB ? 'Der Fortschritt liegt nur auf diesem Gerät.' : saveStatus === 'local' ? 'Der Fortschritt liegt nur in diesem Browser. Starte Rochade über das Startprogramm, um ihn als Datei zu speichern.' : 'Der Fortschritt konnte zuletzt nicht gespeichert werden.'}</p>
        <div className="actions"><button className="btn" onClick={save}>Sicherung speichern</button><button className="btn" onClick={() => file.current?.click()}>Sicherung laden</button>{old.length > 0 && <select aria-label="Früheren Stand laden" value="" onChange={(e) => { const x = old.find((y) => y.key === e.target.value); if (x) void goBack(x) }}><option value="">Früherer Stand …</option>{old.map((x) => <option key={x.key} value={x.key}>{x.key === 'vor' ? 'Vor der letzten Änderung' : date(x.key.slice(4))}</option>)}</select>}<button className="btn quiet danger" onClick={() => void wipe()}>Fortschritt löschen</button></div>
        <p className="muted small">{st.backup ? `Letzte Sicherungsdatei: ${date(st.backup)}.` : 'Du hast noch keine Sicherungsdatei gespeichert.'} {old.some((x) => x.key !== 'vor') && 'Zusätzlich hebt Rochade auf diesem Gerät den Stand der letzten sieben Trainingstage auf.'} {st.games.length > 0 && `Gespeichert sind ${size(st)}. Rochade löscht davon nie etwas von selbst.`}</p>
        <input ref={file} type="file" accept=".json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = '' }} />{msg && <p role="status">{msg}</p>}</section>
      <section><h2>Verwendete Software und Daten</h2><p className="muted small">Stockfish 19 (GPL-3.0), chess.js (BSD-2), React (MIT), Eröffnungsnamen von lichess-org/chess-openings (CC0), Aufgaben und Partiestatistik aus der offenen Lichess-Datenbank (CC0), Figuren von Colin M. L. Burnett und Armando Hernandez Marroquin (GPL-2.0+), Alexis Luengas (Apache-2.0), Maurizio Monge (MIT), RhosGFX (CC0) und Maxime Chupin (GPL-3.0+), alle übrigen Figuren, Bretter und Bilder eigens gemacht, Geräusche von shaack.com (CC BY 4.0), Frank Wen (CC BY 3.0) und Wyzowl (CC0), bearbeitet, Schriften Figtree und Gabarito (OFL), Symbole von Phosphor (MIT). <button className="link" onClick={() => void fetch(asset('LIZENZEN.txt')).then((r) => r.text()).then(setLic).catch(() => setLic('Nicht verfügbar.'))}>Lizenztexte</button></p></section>
    </div></div>
    {lic && <Dialog title="Lizenztexte" onClose={() => setLic('')}><pre className="lic">{lic}</pre></Dialog>}
  </>
}

/** Zustand der Fassung für den Home-Bildschirm. */
function AppState() {
  const [safe, setSafe] = useState<boolean | null>(null); useEffect(() => { void guarded().then(setSafe) }, [])
  const off = useOffline(), app = installed(), dot = off === 'bereit' || off === 'neu' ? 'good' : off === 'fehler' ? 'bad' : 'warn'
  return <section><h2>App auf diesem Gerät</h2>
    <p className="lead" role="status"><i className={'state ' + dot} />{off === 'laedt' ? 'Wird für offline geladen …' : off === 'fehler' ? 'Offline noch nicht bereit' : off === 'neu' ? 'Neue Fassung geladen' : 'Offline bereit'}</p>
    <p className="muted small">{off === 'laedt' ? 'Lass die App geöffnet, bis hier „Offline bereit“ steht. Es sind etwa 12 MB.' : off === 'fehler' ? 'Das Laden wurde unterbrochen. Mit Internet geht es dort weiter, wo es aufgehört hat.' : off === 'neu' ? 'Sie erscheint beim nächsten Start. Dein Fortschritt bleibt erhalten.' : 'Alle Bereiche funktionieren jetzt ohne Internet.'}</p>
    {safe !== null && <p className="muted small">{safe ? 'Das Gerät schützt deine Daten vor automatischem Löschen.' : 'Bei Platzmangel darf das Gerät Daten von Webseiten löschen. Speichere deshalb ab und zu eine Sicherung.'}</p>}
    {off === 'fehler' && <div className="actions"><button className="btn" onClick={retry}>Noch einmal laden</button></div>}
    {off === 'neu' && <div className="actions"><button className="btn" onClick={() => location.reload()}>Jetzt neu starten</button></div>}
    {!app && <p>{iphone() ? <>So kommt Rochade auf den Home-Bildschirm: In Safari unten auf <b>Teilen</b> tippen, dann <b>Zum Home-Bildschirm</b>. Öffne die App danach einmal mit Internet, denn sie speichert getrennt von Safari.</> : 'Du kannst Rochade über das Menü deines Browsers als App installieren.'}</p>}
  </section>
}
