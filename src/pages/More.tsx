import { Search } from 'lucide-react'
import { Head } from '../components/common.tsx'
import { Row, Section } from '../components/ui.tsx'
import { PLACES } from '../nav.ts'

export default function More() {
  const part = (g: string) => <div className="rows-card">{PLACES.filter((p) => p.group === g && !p.hidden).map((p) => <Row key={p.id} icon={p.icon} title={p.title} text={p.text} href={p.id} />)}</div>
  return <><Head title="Mehr"><button className="icon" aria-label="Suche" onClick={() => dispatchEvent(new Event('suche'))}><Search size={21} /></button></Head><Section title="Auswerten">{part('auswerten')}</Section><Section title="App">{part('app')}</Section></>
}
