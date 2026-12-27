import { ChevronRight, Flame, Search } from '../components/icons.tsx'
import { Head } from '../components/common.tsx'
import { Row, Section } from '../components/ui.tsx'
import { PLACES } from '../nav.ts'
import { APP, useOffline } from '../pwa.ts'
import { streakOf } from '../state/rank.ts'
import { useStore } from '../state/store.ts'
import { BOARDS, fmtDuration, PIECES, plural } from '../ui.ts'
import { pieceUrl } from '../web.ts'

export default function More() {
  const s = useStore(), off = useOffline(), streak = streakOf(s.time), set = s.settings, total = Object.values(s.time).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + (y ?? 0), 0), 0)
  const open = s.games.filter((g) => g.moves.length > 1 && !g.accuracy).length, since = s.backup ? Math.floor((Date.now() - s.backup) / 864e5) : -1
  /** Wo es etwas Eigenes zu sagen gibt, steht das statt der allgemeinen Beschreibung. */
  const live: Record<string, string> = {
    ...(s.games.length && { partien: plural(s.games.length, 'Partie', 'Partien') + (open ? `, ${open} noch nicht ausgewertet` : ', alle ausgewertet') }),
    ...(s.studies.length && { analyse: `${plural(s.studies.length, 'gespeicherte Analyse', 'gespeicherte Analysen')}, PGN und FEN` }),
    design: `${PIECES[set.pieces]?.title ?? 'Figuren'} auf ${BOARDS[set.board]?.title ?? 'Brett'}`,
    einstellungen: since < 0 ? 'Ziele, Stockfish und Sicherung' : since ? `Letzte Sicherung vor ${plural(since, 'Tag', 'Tagen')}` : 'Heute gesichert',
  }
  const part = (g: string) => <div className="rows-card">{PLACES.filter((p) => p.group === g && !p.hidden).map((p) => <Row key={p.id} icon={p.icon} title={p.title} text={live[p.id] ?? p.text} href={p.id} />)}</div>
  return <><Head title="Mehr"><button className="icon" aria-label="Suche" onClick={() => dispatchEvent(new Event('suche'))}><Search size={21} /></button></Head>
    <a className="me-card" href="#/fortschritt"><i className="av" style={{ backgroundImage: pieceUrl(set.pieces, 'wK') }} /><span><b>{s.puzzles.rating}</b><small>Taktikwertung</small></span><span><b>{streak > 0 && <Flame size={17} solid className="lit" />}{streak}</b><small>{streak === 1 ? 'Tag' : 'Tage'} in Folge</small></span><span><b>{total < 36e3 ? fmtDuration(total) : `${Math.round(total / 3600)} h`}</b><small>trainiert</small></span><ChevronRight size={18} className="chev" /></a>
    <Section title="Auswerten">{part('auswerten')}</Section><Section title="App">{part('app')}</Section>
    {APP && <p className="muted small off-l" role="status"><i className={'state ' + (off === 'bereit' || off === 'neu' ? 'good' : off === 'fehler' ? 'bad' : 'warn')} />{off === 'bereit' ? 'Offline bereit' : off === 'neu' ? 'Neue Fassung geladen, sie erscheint beim nächsten Start' : off === 'fehler' ? 'Offline noch nicht bereit' : 'Wird für offline geladen …'}</p>}
  </>
}
