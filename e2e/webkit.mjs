// Bedient die iPhone-Fassung mit WebKit, der Technik von Safari. Das ist kein Safari und kein iPhone, zeigt aber Unterschiede der Engine.
// Der Testbrowser läuft im privaten Modus. Dauerhaften Speicher und harte Neustarts prüft e2e/webkit_neustart.py.
// Braucht Linux mit webkit2gtk-driver und xvfb. Aufruf: node e2e/webkit.mjs [Ordner für Bilder]
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
const shots = process.argv[2], bin = ['webkit2gtk-4.1', 'webkitgtk-6.0'].map((d) => `/usr/lib/x86_64-linux-gnu/${d}/MiniBrowser`).find(existsSync)
if (!bin) { console.log('MiniBrowser fehlt, bitte webkit2gtk-driver installieren'); process.exit(2) }
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webp': 'image/webp', '.wav': 'audio/wav', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const srv = createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname.replace('/rochade/', '/'), f = u === '/' ? '/index.html' : u; try { const b = readFileSync(new URL('../dist-iphone' + f, import.meta.url)); r.setHeader('content-type', TYPE[extname(f)]); r.end(b) } catch { r.statusCode = 404; r.end() } }).listen(0)
await new Promise((f) => srv.on('listening', f)); const url = `http://127.0.0.1:${srv.address().port}/rochade/`
const num = 60 + (process.pid % 30), port = 4700 + num, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), x = spawn('Xvfb', [':' + num, '-screen', '0', '1500x1100x24'], { stdio: 'ignore' })
const drv = spawn('WebKitWebDriver', ['--port=' + port], { stdio: 'ignore', env: { ...process.env, DISPLAY: ':' + num, WEBKIT_DISABLE_COMPOSITING_MODE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1' } }); await sleep(1500)
let base = `http://127.0.0.1:${port}`, code = 0
const w = async (m, p, b) => { const r = (await (await fetch(base + p, { method: m, body: b && JSON.stringify(b) })).json()).value; if (r?.error) throw new Error(`${r.error}: ${r.message}`); return r }
const ok = (v, t) => { if (!v) throw new Error(t) }, done = (t) => console.log('ok     ' + t)
try {
  const ses = await w('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: bin, args: ['--automation'] } } } }); base += '/session/' + ses.sessionId
  const js = (script, ...args) => w('POST', '/execute/sync', { script, args }), wait = async (script, what, ms = 20000, ...args) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = await js(script, ...args).catch(() => null); if (v) return v; await sleep(80) } throw new Error('Zeitüberschreitung: ' + what) }
  const size = async (width, height) => { await w('POST', '/window/rect', { width, height, x: 0, y: 0 }); await sleep(250); const [a, b] = await js('return [innerWidth, innerHeight]'); await w('POST', '/window/rect', { width: width + width - a, height: height + height - b, x: 0, y: 0 }); await sleep(250) }
  const tapAt = async (px, py) => { await w('POST', '/actions', { actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(px), y: Math.round(py) }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }) }
  const tap = async (sel, text = '') => { const p = await wait('const e = [...document.querySelectorAll(arguments[0])].find((x) => x.textContent.includes(arguments[1]) && x.offsetParent); if (!e || e.disabled) return null; e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]', `${sel} ${text}`, 20000, sel, text); await sleep(120); await tapAt(...await js('const e = [...document.querySelectorAll(arguments[0])].find((x) => x.textContent.includes(arguments[1]) && x.offsetParent), b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]', sel, text)); await sleep(150); return p }
  const text = (t, ms) => wait('return document.body.innerText.includes(arguments[0])', t, ms, t), shot = async (n) => { if (shots) writeFileSync(`${shots}/webkit-${n}.png`, Buffer.from(await w('GET', '/screenshot'), 'base64')) }
  await w('POST', '/url', { url }); await wait('return !!document.querySelector(".plan-list a") && !document.querySelector("#splash")', 'Startseite'); await size(390, 760); await shot('start')
  // Ton: erst nach einem Tippen, danach auch nach einer Unterbrechung.
  await js('const A = AudioContext; window.ctxs = []; window.AudioContext = class extends A { constructor(o) { super(o); window.ctxs.push(this) } }')
  await tap('.tabs a', 'Mehr'); await tap('main a', 'Einstellungen'); await text('Offline bereit', 40000); await shot('einstellungen')
  const run = 'return ctxs.at(-1)?.state === "running"'; await wait(run, 'Ton nach dem ersten Tippen'); await js('ctxs.at(-1).suspend()'); await wait('return ctxs.at(-1).state === "suspended"', 'Unterbrechung'); await tap('.tabs a', 'Start'); await wait(run, 'Ton nach der Unterbrechung')
  await js('const c = ctxs.at(-1); c.resume = () => new Promise(() => {}); c.suspend()'); await wait('return ctxs.at(-1).state === "suspended"', 'zweite Unterbrechung'); for (let i = 0; i < 4; i++) { await tap('.tabs a', i % 2 ? 'Start' : 'Training'); await sleep(800) } ok(await js('return ctxs.length') === 2, 'kein neuer Tonausgang'); await wait(run, 'Ton über den neuen Ausgang'); done('webkit: Ton kommt nach Unterbrechungen zurück')
  // Server aus, neu starten, spielen, wieder neu starten.
  srv.closeAllConnections(); await new Promise((f) => srv.close(f)); await w('POST', '/refresh', {}); await wait('return !!document.querySelector(".plan-list a") && !document.querySelector("#splash")', 'Start ohne Server')
  await tap('.tabs a', 'Eröffnungen'); await tap('.seg button', 'Explorer'); await wait('return !!document.querySelector(".xtable button")', 'Explorer'); await shot('explorer'); await tap('.tabs a', 'Spielen'); await tap('.botgrid button', 'Mika'); await tap('.seg button', 'Weiß'); await tap('button', 'Partie starten')
  const sq = async (s) => { const b = await js('const b = document.querySelector(".board").getBoundingClientRect(); return [b.x, b.y, b.width]'), q = b[2] / 8; await tapAt(b[0] + (s.charCodeAt(0) - 96.5) * q, b[1] + (8.5 - +s[1]) * q) }, fen = () => js('return document.querySelector(".board").dataset.fen')
  await wait('return !!document.querySelector(".board")', 'Brett'); await js('document.querySelector("main").scrollTo(0, 0)'); await sq('e2'); await sq('e4'); await wait('return / w .* 2$/.test(document.querySelector(".board").dataset.fen)', 'Gegenzug von Stockfish', 30000); await sleep(300); const f = await fen(); await shot('partie')
  await w('POST', '/refresh', {}); await wait('return !!document.querySelector("main") && !document.querySelector("#splash")', 'Neustart'); await tap('button', 'Weiterspielen'); await wait('return !!document.querySelector(".board")', 'Brett nach Neustart'); ok(await fen() === f, 'Partie nach Neustart'); done('webkit: ohne Server starten, Explorer, Partie gegen Stockfish, Neustart mitten in der Partie')
  const st = await wait('const s = JSON.parse(localStorage.rochade); return s.live && s.live.moves.length', 'Stand'); ok(st === 2, 'gespeicherte Züge')
} catch (e) { code = 1; console.log('FEHLER', e.message.split('\n')[0]) }
await w('DELETE', '').catch(() => {}); drv.kill(); x.kill(); process.exit(code)
