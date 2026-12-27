/** Datenbank des Geräts (IndexedDB). Der Stand liegt in einem Eintrag, jede Partie in einem eigenen. */
const DB = 'rochade', STAND = 'stand', PARTIEN = 'partien', KEEP = 7
let open: Promise<IDBDatabase | null> | null = null
const db = () => (open ??= new Promise((res) => {
  try {
    const r = indexedDB.open(DB, 2), t = setTimeout(() => res(null), 4000), end = (x: IDBDatabase | null) => { clearTimeout(t); res(x) }
    r.onupgradeneeded = () => { for (const n of [STAND, PARTIEN]) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n) }
    // iOS trennt die Verbindung manchmal im Hintergrund. Dann wird beim nächsten Zugriff neu verbunden.
    r.onsuccess = () => { const lost = () => { open = null }; r.result.onversionchange = () => { r.result.close(); lost() }; r.result.onclose = lost; end(r.result) }; r.onerror = () => end(null)
  } catch { res(null) }
}))
async function tx<T>(mode: IDBTransactionMode, f: (stand: IDBObjectStore, games: IDBObjectStore) => T, again = true): Promise<T> {
  const d = await db(); if (!d) throw new Error('kein Gerätespeicher')
  let t: IDBTransaction
  try { t = d.transaction([STAND, PARTIEN], mode) } catch (e) { open = null; if (again) return tx(mode, f, false); throw e }
  return new Promise((res, rej) => { const out = f(t.objectStore(STAND), t.objectStore(PARTIEN)); t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error ?? new Error('abgebrochen')) })
}

/** Alles, was auf dem Gerät liegt. Ohne Datenbank kommt null zurück. */
export async function readDisk(): Promise<{ stand?: string; games: [string, string][] } | null> {
  try { const r = await tx('readonly', (s, g) => [s.get('stand'), g.getAllKeys(), g.getAll()] as const); return { stand: r[0].result, games: r[1].result.map((k, i) => [String(k), r[2].result[i]]) } } catch { return null }
}
/** Schreibt Stand und geänderte Partien in einem Zug: entweder alles oder nichts. */
export const writeDisk = (stand: string, put: [string, string][], drop: string[]) => tx('readwrite', (s, g) => { s.put(stand, 'stand'); for (const [id, x] of put) g.put(x, id); for (const id of drop) g.delete(id) }).then(() => true, () => false)

export type Snapshot = { key: string; body: string }
/** Welche Tagesstände weichen: Es bleiben die neuesten. */
export const outdated = (keys: string[]) => keys.filter((k) => k.startsWith('tag:')).sort().slice(0, -KEEP)
export async function keepDay(day: string, body: string) {
  try {
    const r = await tx('readonly', (s) => s.getAllKeys()), keys = r.result.map(String); if (keys.includes('tag:' + day)) return
    await tx('readwrite', (s) => { s.put(body, 'tag:' + day); for (const k of outdated([...keys, 'tag:' + day])) s.delete(k) })
  } catch { /* ohne Datenbank gibt es keine früheren Stände */ }
}
/** Vollständiger Stand vor einem Eingriff wie Laden oder Löschen. */
export const keepBefore = (body: string) => tx('readwrite', (s) => { s.put(body, 'vor') }).then(() => true, () => false)
export const keepBroken = (body: string) => tx('readwrite', (s) => { s.put(body, 'defekt') }).then(() => true, () => false)
/** Der Stand vor dem letzten Eingriff zuerst, dann die Tage vom neuesten zum ältesten. */
export async function snapshots(): Promise<Snapshot[]> {
  try { const r = await tx('readonly', (s) => [s.getAllKeys(), s.getAll()] as const); return r[0].result.map((k, i) => ({ key: String(k), body: String(r[1].result[i]) })).filter((x) => x.key === 'vor' || x.key.startsWith('tag:')).sort((a, b) => (a.key === 'vor' ? -1 : b.key === 'vor' ? 1 : b.key.localeCompare(a.key))) } catch { return [] }
}
