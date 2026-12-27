// Baut dist-web/: relative Pfade, ein Skript, alle gezeichneten Figuren in einer Datei, Stockfish mit einem Kern.
import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
execSync('node scripts/copy-engine.mjs && node scripts/build-eco.mjs && npx tsc --noEmit && npx vite build --mode web --base ./ --outDir dist-web --emptyOutDir', { stdio: 'inherit' })
const pieces = {}
for (const set of readdirSync('public/pieces')) for (const f of readdirSync('public/pieces/' + set)) if (f.endsWith('.svg')) pieces[`${set}/${f.slice(0, -4)}`] = readFileSync(`public/pieces/${set}/${f}`, 'utf8')
for (const set of readdirSync('public/pieces')) if (readdirSync('public/pieces/' + set).some((f) => f.endsWith('.svg'))) rmSync('dist-web/pieces/' + set, { recursive: true })
writeFileSync('dist-web/pieces.json', JSON.stringify(pieces))
for (const f of ['.js', '.wasm']) rmSync('dist-web/engine/stockfish-19-lite' + f)
const about = 'Schach-Trainingsapp zum Spielen und Lernen: Partien gegen acht Computergegner mit Stockfish, Trainer, Taktikaufgaben, Eröffnungskurse, Endspiele, Lektionen, Partieauswertung und Analyse. Schach, chess, puzzles, openings.'
writeFileSync('dist-web/index.html', readFileSync('dist-web/index.html', 'utf8').replace(', viewport-fit=cover', '').replaceAll(' crossorigin', '').replaceAll('"/pieces/', '"./pieces/').replaceAll('"/icon.svg', '"./icon.svg').replace('</title>', `</title>\n    <meta name="claude:search" content="${about}" />`))
