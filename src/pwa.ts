import { useSyncExternalStore } from 'react'

/** Fassung für den Home-Bildschirm. Nur ihre Startseite trägt diese Kennung. */
export const APP = typeof document !== 'undefined' && !!document.querySelector('meta[name="rochade-app"]')
export const installed = () => typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone)
export const iphone = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

/** Ob das Gerät zugesagt hat, die Daten nicht von selbst zu löschen. Safari entscheidet das ohne Rückfrage. */
export const guarded = async () => { try { return await navigator.storage.persisted() || await navigator.storage.persist() } catch { return false } }
export type Offline = 'laedt' | 'bereit' | 'neu' | 'fehler'
let state: Offline = 'laedt'
const subs = new Set<() => void>(), set = (s: Offline) => { state = s; subs.forEach((f) => f()) }
export const useOffline = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)

export async function startApp() {
  if (!APP) return
  if (!('serviceWorker' in navigator)) return set('fehler')
  let had = !!navigator.serviceWorker.controller
  // Eine neue Fassung liegt vollständig bereit, sobald sie übernimmt. Direkt nach dem Öffnen erscheint sie von selbst, sonst über den Hinweis oben auf der Seite.
  let used = false; for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { used = true }, { once: true, capture: true })
  navigator.serviceWorker.addEventListener('controllerchange', () => { set(had ? 'neu' : 'bereit'); if (had && !used) location.reload(); had = true })
  // War das Netz beim ersten Laden weg, geht es weiter, sobald es wieder da ist.
  addEventListener('online', () => { if (state === 'fehler') { set('laedt'); void startAgain() } })
  try {
    const r = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    void navigator.storage?.persist?.().catch(() => {})
    const wait = r.installing; wait?.addEventListener('statechange', () => { if (wait.state === 'redundant' && !r.active) set('fehler') })
    void navigator.serviceWorker.ready.then(async () => { if (state === 'laedt' || state === 'bereit') set(await complete() ? 'bereit' : 'fehler') })
    // iOS hält die App oft tagelang im Hintergrund. Gesucht wird deshalb bei jeder Rückkehr und alle fünf Minuten.
    let last = Date.now(); const look = (ms: number) => { if (state !== 'neu' && document.visibilityState === 'visible' && Date.now() - last > ms) { last = Date.now(); void r.update().catch(() => {}) } }
    document.addEventListener('visibilitychange', () => look(2e4)); setInterval(() => look(3e5), 6e4)
  } catch { set(had ? 'bereit' : 'fehler') }
}
/** Fragt nach, ob wirklich alle Dateien auf dem Gerät liegen. iOS räumt selten benutzte Seiten manchmal auf. */
async function complete() {
  const w = (await navigator.serviceWorker.ready).active; if (!w) return false
  return new Promise<boolean>((res) => { const c = new MessageChannel(); c.port1.onmessage = (e) => res(!e.data.fehlt); setTimeout(() => res(true), 4000); w.postMessage('vollständig?', [c.port2]) })
}
async function startAgain() {
  try {
    // Fehlen Dateien einer fertigen Fassung, wird sie abgemeldet und neu geladen. Der Fortschritt liegt woanders und bleibt.
    const had = await navigator.serviceWorker.getRegistration(); if (had?.active && !await complete()) await had.unregister()
    const r = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }), w = r.installing ?? r.waiting; if (r.active && await complete()) return set('bereit')
    void navigator.serviceWorker.ready.then(async () => set(await complete() ? 'bereit' : 'fehler')); w?.addEventListener('statechange', () => { if (w.state === 'redundant' && !r.active) set('fehler') })
  } catch { set('fehler') }
}
/** Laden noch einmal versuchen, ohne die App neu zu öffnen. Schon geladene Dateien bleiben erhalten. */
export const retry = () => { set('laedt'); void startAgain() }
