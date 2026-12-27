import { Component, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Empty } from './ui.tsx'

/** Ein Fehler auf einer Seite lässt Navigation und Spielstand unberührt. */
export class Guard extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' }
  static getDerivedStateFromError(e: Error) { return { error: e.message || 'Unbekannter Fehler' } }
  render() {
    return this.state.error ? <Empty icon={TriangleAlert} title="Diese Seite konnte nicht angezeigt werden" text={`Dein Fortschritt ist gespeichert. Technische Meldung: ${this.state.error}`}><button className="btn main" onClick={() => this.setState({ error: '' })}>Noch einmal versuchen</button><a className="btn" href="#/start">Zum Start</a></Empty> : this.props.children
  }
}
