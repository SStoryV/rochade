import { useState } from 'react'
import { Dialog } from './common.tsx'

let open: ((q: { text: string; ok: string; done: (v: boolean) => void } | null) => void) | null = null
/** Rückfrage als Blatt innerhalb der App. */
export const ask = (text: string, ok: string) => new Promise<boolean>((done) => { if (open) open({ text, ok, done }); else done(false) })
export function AskHost() {
  const [q, set] = useState<{ text: string; ok: string; done: (v: boolean) => void } | null>(null); open = set
  if (!q) return null
  const end = (v: boolean) => { q.done(v); set(null) }
  return <Dialog key={q.text} title={q.text} onClose={() => end(false)}><div className="stack"><button className="btn main big" onClick={() => end(true)}>{q.ok}</button><button className="btn big" onClick={() => end(false)}>Abbrechen</button></div></Dialog>
}
