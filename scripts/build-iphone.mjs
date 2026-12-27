// Baut dist-iphone/: die Web-Fassung als App für den Home-Bildschirm, mit Symbol, Vollbild und Betrieb ohne Internet.
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
if (!process.argv.includes('--fertig')) execSync('node scripts/build-web.mjs', { stdio: 'inherit' })
const out = 'dist-iphone'
rmSync(out, { recursive: true, force: true }); cpSync('dist-web', out, { recursive: true })
for (const n of [180, 192, 512]) cpSync(`scripts/iphone/icon-${n}.png`, `${out}/icon-${n}.png`)
writeFileSync(out + '/manifest.webmanifest', JSON.stringify({ name: 'Rochade', short_name: 'Rochade', description: 'Schach spielen, üben und verstehen', lang: 'de', start_url: './', scope: './', display: 'standalone', background_color: '#121416', theme_color: '#121416', icons: [192, 512].map((n) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' })) }))
const html = readFileSync(out + '/index.html', 'utf8')
  .replace('initial-scale=1', 'initial-scale=1, viewport-fit=cover').replace(/\s*<meta name="claude:search"[^>]*>/, '')
  .replace('</title>', `</title>
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="apple-touch-icon" href="./icon-180.png" />
    <meta name="rochade-app" content="1" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Rochade" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />`)
if (!html.includes('apple-touch-icon') || !html.includes('rochade-app') || !html.includes('viewport-fit=cover')) throw new Error('index.html hat nicht die erwartete Form')
writeFileSync(out + '/index.html', html)
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`])), files = walk(out).sort(), hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync(f))
writeFileSync(out + '/sw.js', readFileSync('scripts/iphone/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(Object.fromEntries(files.map((f) => ['.' + f.slice(out.length), createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16)])))))
console.log(`${out}: ${files.length + 1} Dateien`)
