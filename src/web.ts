/** Fassung für eine gehostete Seite: relative Pfade, keine Adresszeile, Speichern über den Seitenspeicher statt über das Startprogramm. */
export const WEB = import.meta.env?.MODE === 'web'
export const asset = (path: string) => (WEB ? './' : '/') + path

/** Gerenderte Sätze sind Bilder, gezeichnete sind SVG. */
const RENDERED = ['metall', 'gold', 'rosegold', 'furnier', 'glas', 'neon', 'klub', 'staunton', 'messing', 'marmor'], CODES = ['w', 'b'].flatMap((c) => [...'KQRBNP'].map((k) => c + k))
let drawn: Record<string, string> = {}, loading: Promise<void> | undefined
/** Die gezeichneten Sätze liegen dort in einer Datei. Gebraucht wird sie am Start nur, wenn einer davon gewählt ist. */
export const loadDrawn = () => (loading ??= !WEB ? Promise.resolve() : fetch(asset('pieces.json')).then((r) => r.json()).then((all: Record<string, string>) => { drawn = Object.fromEntries(Object.entries(all).map(([k, svg]) => [k, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))])) }).catch(() => { loading = undefined }))
const fileOf = (set: string, code: string) => drawn[`${set}/${code}`] ?? asset(`pieces/${set}/${code}.${RENDERED.includes(set) ? 'webp' : 'svg'}`)
export const pieceUrl = (set: string, code: string) => `url(${fileOf(set, code)})`
/** Lädt Figuren und Brett, bevor sie gebraucht werden. So erscheint das Brett nie halb. Nach kurzer Zeit geht es auch ohne weiter. */
export async function preload(set: string, ...urls: string[]) {
  const all = (async () => { if (!RENDERED.includes(set)) await loadDrawn(); await Promise.all([...CODES.map((c) => fileOf(set, c)), ...urls].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}) })) })()
  await Promise.race([all, new Promise((r) => setTimeout(r, 2500))])
}

interface Snap { id: string; data(): Record<string, unknown> | undefined }
interface Col { doc(id: string): { set(d: Record<string, unknown>): Promise<void> }; onSnapshot(f: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, e: (x: unknown) => void): () => void }
type Host = { use(n: string): Promise<any> }
const host = () => (globalThis as { claude?: Host }).claude

export const downloads = async (filename: string, data: string, type = 'application/json') => { const d = await host()?.use('downloads'); if (!d) throw new Error('Speichern ist hier nicht möglich.'); await d.save({ filename, data: new Blob([data], { type }) }) }

/** Speichert eine Datei: am PC als Download, in der gehosteten Fassung über deren Speicherdialog. */
export async function saveFile(name: string, text: string, type: string) {
  if (WEB && host()) return downloads(name, text, type)
  // Als App auf dem Home-Bildschirm kennt iOS keine Downloads, dort öffnet sich das Teilen-Fenster mit „In Dateien sichern“.
  const f = new File([text], name, { type }), home = (navigator as { standalone?: boolean }).standalone
  if (home && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] })
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

const GAMES = 100
/** So viele Partien passen in den Seitenspeicher der gehosteten Fassung. */
export const CLOUD_GAMES = 3 * GAMES
export const SHARDS = 4
/** Zugbewertungen liegen getrennt von den Partien. Die Nummer hängt nur an der Partie, damit neue Partien alte Dokumente nicht umschichten. */
export const shardOf = (id: string) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % SHARDS
/** Teilt den Stand auf Dokumente auf, die einzeln gültig bleiben und unter der Größengrenze von 256 KiB liegen. */
export function split(s: Record<string, any>): Record<string, Record<string, unknown>> {
  const { games: every, srs, mistakes, studies = [], cards = {}, ...kern } = s, all = every.slice(0, CLOUD_GAMES), games = all.map(({ review: _, ...g }: any) => g), docs: Record<string, Record<string, unknown>> = {}
  for (let i = 0; i < SHARDS; i++) docs['bewertung' + i] = { reviews: Object.fromEntries(all.filter((g: any) => g.review && shardOf(g.id) === i).map((g: any) => [g.id, g.review])) }
  return { partien0: { games: games.slice(0, GAMES) }, partien1: { games: games.slice(GAMES, 2 * GAMES) }, partien2: { games: games.slice(2 * GAMES, 3 * GAMES) }, karten: { srs }, fehler: { mistakes }, studien: { studies }, ...Object.fromEntries((['w', 'b'] as const).map((c) => ['stellungen' + c, { cards: Object.fromEntries(Object.entries(cards).filter(([k]) => k[0] === c)) }])), ...docs, kern }
}
export function join(docs: Record<string, Record<string, any> | undefined>) {
  const reviews = Object.assign({}, ...[...Array(SHARDS)].map((_, i) => docs['bewertung' + i]?.reviews ?? {}))
  return docs.kern ? { ...docs.kern, srs: docs.karten?.srs ?? {}, mistakes: docs.fehler?.mistakes ?? {}, studies: docs.studien?.studies ?? [], cards: { ...docs.stellungenw?.cards, ...docs.stellungenb?.cards }, games: [0, 1, 2].flatMap((i) => docs['partien' + i]?.games ?? []).map((g: any) => (reviews[g.id] ? { ...g, review: reviews[g.id] } : g)) } : null
}

/** Verbindet den Seitenspeicher. Meldet den bestätigten Stand, erst danach darf geschrieben werden. */
export async function openCloud(): Promise<{ stored: unknown; write(s: object): Promise<void> } | null> {
  const [db, user] = await Promise.all([host()?.use('db'), host()?.use('user')]), id = await user?.id()
  if (!db || !id) return null
  const col = db.collection('data/users/' + id) as Col, sent: Record<string, string> = {}
  const docs = await new Promise<Record<string, Record<string, unknown> | undefined>>((res, rej) => { let off = () => {}; off = col.onSnapshot((q) => { if (q.metadata.fromCache) return; res(Object.fromEntries(q.docs.map((d) => [d.id, d.data()]))); setTimeout(() => off()) }, rej) })
  for (const [k, v] of Object.entries(docs)) sent[k] = JSON.stringify(v)
  return { stored: join(docs), write: async (s) => { for (const [k, v] of Object.entries(split(JSON.parse(JSON.stringify(s))))) { const j = JSON.stringify(v); if (j === sent[k]) continue; await col.doc(k).set(v); sent[k] = j } } }
}
