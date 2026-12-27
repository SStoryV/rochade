// Zeichnet das Logo (public/icon.svg) aus dem eigenen Turmumriss und daraus die Bilder für Home-Bildschirm und Windows.
// Das Symbol der Windows-Datei steckt in server/rsrc_windows_amd64.syso. Neu erzeugen, im Ordner server:
// go-winres simply --arch amd64 --icon ../scripts/windows/icon-256.png --manifest gui --product-name Rochade --file-description Rochade --product-version 1.2.0 --file-version 1.2.0
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
// Rechte Hälften der Teile, x = 50 ist die Mitte. Dieselben Umrisse wie in scripts/figuren/umrisse.py, etwas kräftiger für kleine Größen.
const HALF = {
  body: 'M50 37H64.5C64.5 51 66.5 63 70 73H50', foot: 'M50 70.5H66C70.5 70.5 74.500 74.500 75 81H50', base: 'M50 78.500H76.500C80 78.500 82 80.700 82 83.500V87.500C82 90.300 80 92.500 76.500 92.500H50',
  head: 'M50 11.500H55.600C56.900 11.500 57.800 12.400 57.800 13.700V20.500H63.600V13.700C63.600 12.400 64.500 11.500 65.800 11.500H77.400C79 11.500 80 12.700 79.800 14.200L78.500 27.500C78 33.500 74.300 37 68.500 37H50', band: 'M50 34.500H69C72.600 34.500 74.500 36.500 74.500 39C74.500 41.500 72.600 43.500 69 43.500H50',
}
const both = (d) => `<path d="${d}Z"/><path d="${d}Z" transform="matrix(-1 0 0 1 100 0)"/>`
const part = (id, fill) => `<g fill="${fill}">${both(HALF[id])}</g>`
export const svg = (round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><radialGradient id="f" cx=".78" cy=".05" r="1.25"><stop offset="0" stop-color="#3f9470"/><stop offset=".42" stop-color="#24694f"/><stop offset="1" stop-color="#123528"/></radialGradient><linearGradient id="e" x1="0" x2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".46" stop-color="#f4ead2"/><stop offset="1" stop-color="#cdb98f"/></linearGradient></defs><rect width="128" height="128"${round ? ' rx="29"' : ''} fill="url(#f)"/><g transform="translate(8 5.500) scale(1.12)"><g fill="#0a1f17" opacity=".38" transform="translate(0 3.200)">${Object.values(HALF).map(both).join('')}</g><g>${['foot', 'body', 'base', 'head', 'band'].map((id) => part(id, 'url(#e)')).join('')}</g><path d="M35 44.500H65M29.500 71.800H70.500M25 79.700H75" stroke="#8d7748" stroke-width="1.500" stroke-linecap="round" opacity=".55"/></g></svg>`
writeFileSync(new URL('../public/icon.svg', import.meta.url), svg(true) + '\n')
const b = await chromium.launch()
for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg(false)}`); await p.screenshot({ path: new URL(`iphone/icon-${n}.png`, import.meta.url).pathname }); await p.close() }
{ const p = await b.newPage({ viewport: { width: 256, height: 256 } }); await p.setContent(`<style>*{margin:0;background:none}svg{display:block;width:100vw;height:100vh}</style>${svg(true)}`); mkdirSync(new URL('windows/', import.meta.url), { recursive: true }); await p.screenshot({ path: new URL('windows/icon-256.png', import.meta.url).pathname, omitBackground: true }) }
const p = await b.newPage({ viewport: { width: 700, height: 200 } }); if (process.argv[2]) { await p.setContent(`<body style="display:flex;gap:20px;align-items:end;background:#ddd">${[160, 96, 48, 32, 20].map((n) => `<div style="width:${n}px;height:${n}px">${svg(true)}</div>`).join('')}`); await p.screenshot({ path: process.argv[2] }) }
await b.close()
