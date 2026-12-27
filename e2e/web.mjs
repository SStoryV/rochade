// Bedientest der gehosteten Fassung in einem abgeschotteten Rahmen auf Handygröße. Aufruf: node e2e/web.mjs [Bildordner]
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
const { chromium, devices } = createRequire(import.meta.url)('playwright'), shots = process.argv[2]
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webp': 'image/webp', '.wav': 'audio/wav' }
let blockWorkers = false
const srv = createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname
  if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin allow-forms" style="border:0;width:100vw;height:100vh" src="/a/b/index.html"></iframe>') }
  try { const f = readFileSync(new URL('../dist-web' + u.replace('/a/b', ''), import.meta.url)); r.setHeader('content-type', TYPE[extname(u)]); r.setHeader('content-security-policy', `default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob: ${blockWorkers ? '' : "'self'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:`); r.end(f) } catch { r.statusCode = 404; r.end() }
}).listen(0), url = await new Promise((f) => srv.on('listening', () => f(`http://127.0.0.1:${srv.address().port}/`)))
const b = await chromium.launch(), db = {}, fails = []
const ok = (x, w) => { if (!x) throw new Error(w) }
async function open(cloud) {
  const c = await b.newContext(devices['iPhone 13']), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()) })
  await p.exposeFunction('dbSet', (k, v) => { ok(JSON.stringify(v).length < 262144, 'Dokument zu groß'); db[k] = v }); await p.exposeFunction('dbAll', () => Object.entries(db))
  if (cloud) await p.addInitScript(() => { window.claude = { use: async (n) => n === 'user' ? { id: async () => 'u1' } : n === 'db' ? { collection: () => ({ doc: (id) => ({ set: (v) => window.dbSet(id, v) }), onSnapshot: (f) => { f({ docs: [], metadata: { fromCache: true } }); window.dbAll().then((d) => f({ docs: d.map(([id, v]) => ({ id, data: () => v })), metadata: { fromCache: false } })); return () => {} } }) } : null } })
  await p.goto(url); const f = p.frameLocator('iframe'); await f.locator('.plan-list a').first().waitFor(); await f.locator('#splash').waitFor({ state: 'detached' }); return [p, f]
}
const run = async (n, t) => { const s = Date.now(); try { await t(); console.log('ok    ', n, Date.now() - s, 'ms') } catch (e) { fails.push(n); console.log('FEHLER', n, e.message.split('\n')[0]) } }
await run('partie', async () => {
  const [p, f] = await open(true); if (shots) await p.screenshot({ path: shots + '/w-start.png' })
  await f.locator('.tabs a', { hasText: 'Spielen' }).tap(); await f.locator('.botgrid button', { hasText: 'Mika' }).tap(); await f.locator('.seg button', { hasText: 'Weiß' }).tap(); await f.getByText('Partie starten').tap()
  const bx = await f.locator('.board').boundingBox(), q = bx.width / 8, tap = (x, y) => p.touchscreen.tap(bx.x + (x + 0.5) * q, bx.y + (7.5 - y) * q), fen = () => f.locator('.board').getAttribute('data-fen')
  ok(bx.width === 390, 'Brett nicht randlos'); await tap(4, 1); await tap(4, 3)
  for (let i = 0; !/ w .* 2$/.test(await fen()); i++) { ok(i < 200, 'kein Gegenzug: ' + await fen()); await p.waitForTimeout(100) }
  await f.getByRole('button', { name: 'Hinweis' }).tap(); await f.locator('.ar.hint').waitFor(); if (shots) await p.screenshot({ path: shots + '/w-partie.png' }); ok((await f.locator('.player').last().boundingBox()).y + 30 < (await f.locator('.gamebar').boundingBox()).y, 'Partie passt nicht auf den Bildschirm')
  const o = await fen(); await p.waitForTimeout(3500); ok(db.kern?.live?.moves.length === 2, 'Partie nicht gespeichert')
  const [p2, g] = await open(true); await g.getByText('Weiterspielen').tap(); ok(await g.locator('.board').getAttribute('data-fen') === o, 'Partie auf neuem Gerät'); await g.getByRole('button', { name: 'Aufgeben' }).tap(); await g.getByRole('button', { name: 'Partie aufgeben' }).tap(); await g.locator('dialog').getByRole('button', { name: 'Partie ansehen' }).tap(); await g.locator('.tally').waitFor({ timeout: 40000 }); await g.locator('.moves .mv').first().tap(); await g.locator('.mdlg .mcard').waitFor(); await p2.waitForTimeout(1000); if (shots) await p2.screenshot({ path: shots + '/w-zug.png' }); await p2.waitForTimeout(3000); const revs = Object.assign({}, ...Object.entries(db).filter(([k]) => k.startsWith('bewertung')).map(([, v]) => v.reviews)), first = db.partien0?.games[0]; ok(first && revs[first.id]?.length === first.moves.length, 'Bewertungen nicht gespeichert')
  await g.getByRole('button', { name: 'Schließen' }).tap(); await g.locator('.exits').getByText('Partie analysieren').first().tap(); await g.locator('.gr-over .acc').waitFor(); if (shots) await p2.screenshot({ path: shots + '/w-review.png' }); await g.locator('.gr .seg button', { hasText: 'Züge' }).tap(); await g.locator('.gr-moves .mcard').waitFor(); await g.locator('.gr .seg button', { hasText: 'Eröffnung' }).tap(); await g.getByText('Wo die Theorie endete').waitFor(); ok(!p.errs.length && !p2.errs.length, [...p.errs, ...p2.errs].join())
})
await run('bereiche', async () => {
  const [p, f] = await open(false), tab = (n) => f.locator('.tabs a:visible', { hasText: n }).tap()
  await tab('Training'); await f.locator('main a', { hasText: 'Taktik' }).first().tap(); await f.getByText('Aufgaben lösen').tap(); await f.getByText('Finde den besten Zug').waitFor(); if (shots) await p.screenshot({ path: shots + '/w-taktik.png' })
  await f.getByRole('button', { name: 'Zurück', exact: true }).tap(); await f.locator('.modes').waitFor(); await tab('Training'); await f.locator('main a', { hasText: 'Lektionen' }).tap(); await f.locator('.cat a').first().tap(); await f.getByRole('button', { name: 'Weiter' }).waitFor()
  // In einer Lektion ist die Leiste unten ausgeblendet, hinaus führt der Zurück-Knopf.
  ok(await f.locator('.tabs').isHidden(), 'Leiste beim Üben sichtbar'); await f.getByRole('button', { name: 'Zurück', exact: true }).tap(); await tab('Eröffnungen'); await f.locator('.seg button', { hasText: 'Explorer' }).tap(); await f.locator('.xtable button').first().waitFor(); await tab('Mehr'); await f.locator('main a', { hasText: 'Analyse' }).tap(); await f.locator('.pv').first().waitFor()
  await tab('Mehr'); await f.locator('main a', { hasText: 'Einstellungen' }).tap(); await f.getByText('nur auf diesem Gerät').waitFor(); await f.getByText('Lizenztexte').tap(); await f.locator('.lic', { hasText: 'Stockfish' }).waitFor(); ok(!p.errs.length, p.errs.join())
})
blockWorkers = true
await run('blob-worker', async () => { const [, f] = await open(false); await f.locator('.tabs a:visible', { hasText: 'Mehr' }).tap(); await f.locator('main a', { hasText: 'Analyse' }).tap(); await f.locator('.pv').first().waitFor({ timeout: 40000 }) })
await b.close(); srv.close(); process.exit(fails.length ? 1 : 0)
