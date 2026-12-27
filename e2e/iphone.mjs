// Prüft die Fassung für den Home-Bildschirm: installieren, Netz trennen, neu starten, spielen. Aufruf: node e2e/iphone.mjs
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
const pw = createRequire(import.meta.url)('playwright'), { devices } = pw, engine = pw[process.env.BROWSER ?? 'chromium']
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webp': 'image/webp', '.wav': 'audio/wav', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
let next = 0, seen = []
const start = readFileSync(new URL('../dist-iphone/index.html', import.meta.url), 'utf8'), sha = (x) => createHash('sha256').update(x).digest('hex').slice(0, 16)
const srv = createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname.replace('/rochade/', '/'); seen.push(u); try { const f = readFileSync(new URL('../dist-iphone' + (u === '/' ? '/index.html' : u), import.meta.url)); r.setHeader('content-type', TYPE[extname(u) || '.html']); r.end(!next ? f : u === '/' || u === '/index.html' ? f + '\n'.repeat(next) : u === '/sw.js' ? String(f).replace(sha(start), sha(start + '\n'.repeat(next))).replace(/VERSION = '\w+'/, `VERSION = 'neu${next}'`) : f) } catch { r.statusCode = 404; r.end() } }).listen(0)
await new Promise((f) => srv.on('listening', f)); const url = `http://127.0.0.1:${srv.address().port}/rochade/`, ok = (x, w) => { if (!x) throw new Error(w) }
const b = await engine.launch(), c = await b.newContext(devices['iPhone 13']), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message))
let code = 0
try {
  await p.goto(url); await p.locator('.plan-list a').first().waitFor()
  const man = await p.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'), m = await (await fetch(l.href)).json(); return { m, icon: (await fetch(document.querySelector('link[rel=apple-touch-icon]').href)).status, icons: await Promise.all(m.icons.map(async (i) => (await fetch(i.src)).status)) } })
  ok(man.m.display === 'standalone' && man.icon === 200 && man.icons.every((x) => x === 200), 'Manifest oder Symbole')
  await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; if (r.active.state !== 'activated') await new Promise((f) => r.active.addEventListener('statechange', () => r.active.state === 'activated' && f())) })
  await p.locator('.tabs a', { hasText: 'Mehr' }).tap(); await p.locator('main a', { hasText: 'Einstellungen' }).first().tap(); await p.locator('p.lead[role=status]', { hasText: /^Offline bereit$/ }).waitFor(); await p.getByText('Zum Home-Bildschirm').waitFor(); await p.locator('.tabs a', { hasText: 'Start' }).tap(); await p.waitForTimeout(900)
  // Neue Fassung: wird im Hintergrund geladen, gemeldet und lässt den Fortschritt stehen.
  await p.evaluate(() => { const s = JSON.parse(localStorage.rochade ?? 'null'); localStorage.marke = String(s?.savedAt ?? 0) }); next = 1; seen = []; await p.evaluate(() => { const t = Date.now; Date.now = () => t() + 3e4; document.dispatchEvent(new Event('visibilitychange')) }); await p.locator('.banner', { hasText: 'Eine neue Fassung ist da' }).waitFor(); await p.locator('.tabs a', { hasText: 'Mehr' }).tap(); await p.locator('main a', { hasText: 'Einstellungen' }).first().tap(); await p.locator('text=Neue Fassung geladen').waitFor(); await p.getByText('Jetzt neu starten').tap(); await p.locator('.plan-list a').first().waitFor()
  ok(!seen.some((u) => /wasm|puzzles|explorer|eco/.test(u)), 'unveränderte Dateien noch einmal geladen: ' + seen.join())
  ok((await p.evaluate(() => caches.keys())).filter((k) => k.startsWith('rochade-')).length === 1, 'alte Fassung entfernt'); ok(await p.evaluate(() => JSON.parse(localStorage.rochade).savedAt >= +localStorage.marke), 'Fortschritt nach Aktualisierung')
  // Kurz nach dem Öffnen, noch ohne Berührung: Die neue Fassung erscheint von selbst.
  next = 2; await p.reload(); await p.evaluate(() => { window.alt = true }); await p.waitForFunction(() => !window.alt); await p.locator('.plan-list a').first().waitFor(); ok(await p.evaluate(() => JSON.parse(localStorage.rochade).savedAt >= +localStorage.marke), 'Fortschritt nach selbsttätiger Aktualisierung')
  // Server ganz aus: Ab hier kommt alles vom Gerät.
  srv.closeAllConnections(); await new Promise((f) => srv.close(f)); await c.setOffline(true); await p.reload(); await p.locator('.plan-list a').first().waitFor(); await p.locator('#splash').waitFor({ state: 'detached' }); if (await p.evaluate(() => fetch('./sounds/holz.wav').then(async (r) => (await r.arrayBuffer()).byteLength)) < 1e6) throw new Error('Töne fehlen ohne Netz')
  await p.locator('.tabs a', { hasText: 'Eröffnungen' }).tap(); await p.locator('.seg button', { hasText: 'Explorer' }).tap(); await p.locator('.xtable button').first().waitFor()
  await p.locator('.tabs a', { hasText: 'Training' }).tap(); await p.locator('main a', { hasText: 'Taktik' }).first().tap(); await p.getByText('Aufgaben lösen').tap(); await p.getByText('Finde den besten Zug').waitFor(); await p.getByRole('button', { name: 'Zurück', exact: true }).tap()
  await p.locator('.tabs a', { hasText: 'Spielen' }).tap(); await p.locator('.botgrid button', { hasText: 'Mika' }).tap(); await p.locator('.seg button', { hasText: 'Weiß' }).tap(); await p.getByText('Partie starten').tap()
  const bx = await p.locator('.board').boundingBox(), q = bx.width / 8, tap = (x, y) => p.touchscreen.tap(bx.x + (x + 0.5) * q, bx.y + (7.5 - y) * q), fen = () => p.locator('.board').getAttribute('data-fen')
  await tap(4, 1); await tap(4, 3); for (let i = 0; !/ w .* 2$/.test(await fen()); i++) { ok(i < 150, 'kein Gegenzug ohne Netz'); await p.waitForTimeout(100) }
  const f = await fen(); await p.waitForTimeout(900); await p.reload(); await p.getByText('Weiterspielen').tap(); ok(await fen() === f, 'Partie nach Neustart'); ok(!errs.length, errs.join())
  console.log('ok     iphone: Symbol, Aktualisierung, ohne Internet starten, Explorer, Taktik, Partie gegen Stockfish, Spielstand')
} catch (e) { code = 1; console.log('FEHLER', e.message.split('\n')[0]) }
await b.close(); process.exit(code)
