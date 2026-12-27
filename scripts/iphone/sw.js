// Legt die ganze App beim ersten Öffnen auf dem Gerät ab. Danach läuft sie ohne Internet.
// Jede Datei wird mit ihrer Prüfsumme abgelegt: Unveränderte Dateien lädt eine neue Fassung nicht noch einmal, ein abgebrochener Download geht dort
// weiter, wo er war, und Dateien aus verschiedenen Fassungen mischen sich nie.
const VERSION = '__VERSION__', CACHE = 'rochade-dateien', FILES = __FILES__
const url = (path) => new URL(path, self.registration.scope).href, key = (path) => `${url(path)}?v=${FILES[path]}`
const sum = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')
let cache = null
/** Eine einzige Verbindung: Im privaten Modus verwirft WebKit den Speicher, sobald niemand ihn mehr hält. */
const box = () => (cache ??= caches.open(CACHE))
const missing = async () => { const c = await box(), have = new Set((await c.keys()).map((r) => r.url)); return Object.keys(FILES).filter((p) => !have.has(key(p))).length }
async function store(path) {
  const c = await box(); if (await c.match(key(path))) return
  const r = await fetch(url(path), { cache: 'reload' }); if (!r.ok) throw new Error(`${path}: ${r.status}`)
  const buf = await r.arrayBuffer(); if (await sum(buf) !== FILES[path]) throw new Error(`${path}: andere Fassung`)
  await c.put(key(path), new Response(buf, { headers: { 'Content-Type': r.headers.get('Content-Type') ?? 'application/octet-stream' } }))
}
async function install() {
  const todo = Object.keys(FILES); let failed = null
  // Zu viert, damit ein schwaches Netz nicht an vielen gleichzeitigen Downloads scheitert. Was klappt, bleibt liegen.
  await Promise.all([1, 2, 3, 4].map(async () => { for (let p; (p = todo.shift());) try { await store(p) } catch { try { await store(p) } catch (e) { failed = e } } }))
  if (failed) throw failed
  if (await missing()) throw new Error('Dateien wurden nicht behalten')
  await self.skipWaiting()
}
async function activate() {
  const c = await box(), keep = new Set(Object.keys(FILES).map(key)); for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r)
  for (const n of await caches.keys()) if (n.startsWith('rochade-') && n !== CACHE) await caches.delete(n)
  await self.clients.claim()
}
async function answer(req) {
  const u = new URL(req.url), base = new URL(self.registration.scope).pathname, path = req.mode === 'navigate' ? './index.html' : './' + decodeURIComponent(u.pathname.slice(base.length))
  if (FILES[path]) { const hit = await (await box()).match(key(path)); if (hit) return hit }
  return fetch(req)
}
self.addEventListener('install', (e) => e.waitUntil(install()))
self.addEventListener('activate', (e) => e.waitUntil(activate()))
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(answer(e.request)) })
self.addEventListener('message', (e) => { if (e.data === 'vollständig?') e.waitUntil(missing().then((n) => e.ports[0]?.postMessage({ fehlt: n, fassung: VERSION }))) })
