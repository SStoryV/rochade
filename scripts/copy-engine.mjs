// Legt die Stockfish-Dateien aus dem npm-Paket in public/engine ab.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
const src = new URL('../node_modules/stockfish/bin/', import.meta.url), dst = new URL('../public/engine/', import.meta.url)
mkdirSync(dst, { recursive: true })
for (const f of ['stockfish-19-lite.js', 'stockfish-19-lite.wasm', 'stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  const to = new URL(f, dst)
  if (!existsSync(to) || statSync(to).size !== statSync(new URL(f, src)).size) copyFileSync(new URL(f, src), to)
}
copyFileSync(new URL('../node_modules/stockfish/Copying.txt', import.meta.url), new URL('LICENSE.txt', dst))
