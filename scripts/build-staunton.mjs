// Rendert den Figurensatz "Staunton" (eigene 3D-Modelle, gedrehtes Holz) nach public/pieces/staunton und die Holzbretter nach public/boards.
// Die fertigen Bilder liegen im Projekt. Nur wer die Modelle ändert, braucht: npm i --no-save three@0.170 esbuild playwright
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const from = createRequire(process.env.TOOLS ? process.env.TOOLS + '/x.js' : import.meta.url), { buildSync } = from('esbuild'), { chromium } = createRequire(import.meta.url)('playwright')
const js = buildSync({ entryPoints: [fileURLToPath(new URL('staunton/scene.js', import.meta.url))], bundle: true, write: false, format: 'iife', nodePaths: process.env.TOOLS ? [process.env.TOOLS + '/node_modules'] : [] }).outputFiles[0].text
const out = new URL('../public/pieces/staunton/', import.meta.url), size = 240; mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error(e)); p.on('console', (m) => m.type() === 'error' && console.error(m.text()))
await p.setContent('<body></body>'); await p.addScriptTag({ content: js })
for (const c of 'wb') for (const k of process.argv[2] ?? 'KQRBNP') {
  const url = await p.evaluate(([k, c, s]) => window.render(k, c, s), [k, c, size])
  writeFileSync(new URL(c + k + '.svg', out), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><image width="${size}" height="${size}" href="${url}"/></svg>\n`)
}
mkdirSync(new URL('../public/boards/', import.meta.url), { recursive: true })
for (const [n, l, d] of [['walnuss', '#e2c193', '#8a5a37'], ['ahorn', '#ecd6b0', '#b67b46']]) writeFileSync(new URL(`../public/boards/${n}.webp`, import.meta.url), Buffer.from((await p.evaluate(([l, d]) => window.board(l, d, 960), [l, d])).split(',')[1], 'base64'))
await b.close()
