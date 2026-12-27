import { useState } from 'react'
import { Check as Tick, CircleAlert, ClipboardCheck, LoaderCircle, Printer } from '../components/icons.tsx'
import { Chess } from 'chess.js'
import { Bar, Head, Seg } from '../components/common.tsx'
import { Section } from '../components/ui.tsx'
import { engine } from '../chess/engine.ts'
import { endOf, START_FEN } from '../chess/tree.ts'
import { checklist } from '../content/checks.ts'
import { courses, loadData, type PuzzleSet } from '../data.ts'
import type { Judged } from '../chess/urteil.ts'
import { APP, iphone, useOffline } from '../pwa.ts'
import { audible } from '../sound/player.ts'
import { canSpeak, speak, unlockSpeech } from '../sound/speech.ts'
import { get, hydrate, update, useStore, verifySaving } from '../state/store.ts'
import { plural, sound } from '../ui.ts'
import { REASON } from '../components/GameList.tsx'

type Mark = 'ok' | 'fehler' | 'hinweis'
interface Out { mark: Mark; text: string }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const mate = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'

/** Der Selbsttest benutzt dieselben Wege wie die App, nichts davon ist gespielt. */
const TESTS: { id: string; title: string; run: (say: (t: string) => void) => Promise<Out> }[] = [
  { id: 'speichern', title: 'Speichern und wieder einlesen', run: async () => (await verifySaving() ? { mark: 'ok', text: 'Der Stand wurde geschrieben und unverändert wieder eingelesen.' } : { mark: 'fehler', text: 'Der Stand kam nicht unverändert zurück. Speichere unter Einstellungen eine Sicherung.' }) },
  { id: 'sicherung', title: 'Sicherungsdatei', run: async () => { const a = get(), b = hydrate(JSON.parse(JSON.stringify(a))); return b && JSON.stringify(b.games) === JSON.stringify(a.games) && b.puzzles.rating === a.puzzles.rating ? { mark: 'ok', text: `Eine Sicherung enthält ${plural(a.games.length, 'Partie', 'Partien')} und lässt sich wieder laden.` } : { mark: 'fehler', text: 'Die Sicherung wäre unvollständig.' } } },
  { id: 'inhalte', title: 'Aufgaben und Eröffnungen', run: async () => { const [p, u, e, x] = await Promise.all([loadData<PuzzleSet>('puzzles'), loadData<Judged>('urteile'), loadData('eco'), loadData('explorer')]), n = courses().reduce((a, c) => a + c.lines.length, 0); return p && u && e && x ? { mark: 'ok', text: `${p.puzzles.length.toLocaleString('de-DE')} Aufgaben, ${n} Varianten und ${u.positions.length} Stellungen zum Einschätzen sind da.` } : { mark: 'fehler', text: 'Ein Teil der Inhalte fehlt. Öffne die App noch einmal mit Internet.' } } },
  { id: 'stockfish', title: 'Stockfish', run: async () => { const t = performance.now(), a = await engine.search(mate, { depth: 10 }); return a.best === 'd1d8' ? { mark: 'ok', text: `Findet das Matt nach ${((performance.now() - t) / 1000).toFixed(1).replace('.', ',')} Sekunden, ${engine.multi ? plural(get().settings.threads, 'Kern', 'Kerne') : 'ein Kern'}.` } : { mark: 'fehler', text: 'Stockfish hat das einzügige Matt nicht gefunden.' } } },
  { id: 'partie', title: 'Ganze Partie', run: async (say) => {
    const c = new Chess(), moves: string[] = []; let end = endOf(c)
    while (!end && moves.length < 400) { const a = await engine.search(START_FEN, { moves, depth: 4 }); if (!a.best) return { mark: 'fehler', text: `Nach ${moves.length} Halbzügen kam kein Zug mehr.` }; c.move({ from: a.best.slice(0, 2), to: a.best.slice(2, 4), promotion: a.best[4] }); moves.push(a.best); end = endOf(c); if (moves.length % 10 === 0) say(`Zug ${moves.length / 2} …`) }
    return end ? { mark: 'ok', text: `Stockfish hat gegen sich selbst ${Math.ceil(moves.length / 2)} Züge gespielt, Ende ${REASON[end.reason]}.` } : { mark: 'fehler', text: 'Die Partie kam zu keinem Ende.' } } },
  { id: 'ton', title: 'Töne', run: async () => { if (!get().settings.sound || !get().settings.volume) return { mark: 'hinweis', text: 'Der Ton ist in den Einstellungen ausgeschaltet.' }; sound('move'); await wait(500); return audible() ? { mark: 'ok', text: 'Ein Ton wurde abgespielt. Hast du nichts gehört, prüfe Lautstärke und Stummschalter.' } : { mark: 'hinweis', text: 'Der Ton ist noch nicht bereit. Tippe noch einmal auf „Alles prüfen“.' } } },
  { id: 'stimme', title: 'Deutsche Stimme', run: async () => { for (let i = 0; i < 6 && !canSpeak(); i++) await wait(250); return canSpeak() && speak('Springer f 3') ? { mark: 'ok', text: 'Gefunden. Sie sagt gerade „Springer f 3“.' } : { mark: 'hinweis', text: 'Keine deutsche Stimme auf diesem Gerät. Ansagen bleiben stumm, alles andere funktioniert.' } } },
]

export default function Check() {
  const s = useStore(), [dev, setDev] = useState<'pc' | 'iphone'>(iphone() ? 'iphone' : 'pc'), [busy, setBusy] = useState(''), [res, setRes] = useState<Record<string, Out>>({}), [live, setLive] = useState(''), off = useOffline()
  const parts = checklist(dev), steps = parts.flatMap((p) => p.steps), done = steps.filter((x) => s.checks[x.id]).length, bad = Object.values(res).filter((x) => x.mark === 'fehler').length, ran = Object.keys(res).length === TESTS.length && !busy
  const all = async () => {
    unlockSpeech(); setRes({})
    for (const t of TESTS) { setBusy(t.id); setLive(''); let o: Out; try { o = await t.run(setLive) } catch (e) { o = { mark: 'fehler', text: (e as Error).message } } setRes((r) => ({ ...r, [t.id]: o })) }
    setBusy('')
  }
  return <><Head title="App-Prüfung" text="In fünf Minuten sicher, dass alles läuft"><button className="btn wide-n" onClick={() => print()}><Printer size={16} />Drucken</button></Head>
    <section className="panel test"><div className="sec"><div><h2>Selbsttest</h2><p>{ran ? (bad ? `${plural(bad, 'Punkt braucht', 'Punkte brauchen')} deine Aufmerksamkeit.` : 'Alles in Ordnung.') : 'Prüft Speicher, Stockfish, Inhalte, eine ganze Partie und den Ton auf diesem Gerät.'}</p></div><button className="btn main" disabled={!!busy} onClick={() => void all()}><ClipboardCheck size={17} />{ran ? 'Noch einmal prüfen' : busy ? 'Prüft …' : 'Alles prüfen'}</button></div>
      <ul className="tests" aria-live="polite">{TESTS.map((t) => { const r = res[t.id], run = busy === t.id; return <li key={t.id} className={r?.mark ?? (run ? 'run' : '')}><span className="dot">{r ? r.mark === 'ok' ? <Tick size={16} /> : <CircleAlert size={16} /> : run ? <LoaderCircle size={16} /> : null}</span><span className="row-t"><b>{t.title}</b><small>{r?.text ?? (run ? live || 'Läuft …' : 'Noch nicht geprüft')}</small></span></li> })}
        {APP && <li className={off === 'bereit' || off === 'neu' ? 'ok' : off === 'fehler' ? 'fehler' : 'hinweis'}><span className="dot">{off === 'bereit' || off === 'neu' ? <Tick size={16} /> : <CircleAlert size={16} />}</span><span className="row-t"><b>Offline</b><small>{off === 'bereit' || off === 'neu' ? 'Alle Dateien liegen auf dem Gerät.' : off === 'laedt' ? 'Wird noch geladen. Lass die App geöffnet.' : 'Unvollständig. Unter Einstellungen kannst du das Laden wiederholen.'}</small></span></li>}</ul></section>
    <div className="sec"><div><h2>Checkliste</h2><p>{done} von {steps.length} abgehakt</p></div><Seg label="Gerät" value={dev} onChange={setDev} items={[{ id: 'pc', title: 'Windows' }, { id: 'iphone', title: 'iPhone' }]} /></div><Bar value={done / steps.length} />
    {parts.map((p) => <Section key={p.title} title={p.title}><div className="rows-card checks">{p.steps.map((x) => { const on = !!s.checks[x.id]; return <div key={x.id} className={'step' + (on ? ' on' : '')}><button className="tick" role="checkbox" aria-checked={on} aria-label={`${x.title} erledigt`} onClick={() => update((y) => { if (on) delete y.checks[x.id]; else y.checks[x.id] = Date.now() })}>{on && <Tick size={17} />}</button><div><b>{x.title}</b><p>{x.how}</p><p className="should">{x.good}</p>{x.bad && <p className="help">Klappt es nicht? {x.bad}</p>}</div>{x.href && <a className="btn small" href={'#/' + x.href}>Öffnen</a>}</div> })}</div></Section>)}
  </>
}
