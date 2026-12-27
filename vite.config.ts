import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { parseCourse } from './src/chess/course.ts'
import { pack } from './src/chess/pack.ts'

// Stockfish braucht für mehrere Threads SharedArrayBuffer, und den gibt es nur mit diesen Kopfzeilen.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' }

/** Kursdateien gleich beim Bauen lesen und jeden Zug prüfen. Ein Fehler in einem Kurs bricht den Bau ab, statt erst in der App aufzufallen. */
const kurse = { name: 'kurse', load(id: string) { const f = id.match(/^(.*\.md)\?kurs$/)?.[1]; if (f) { this.addWatchFile(f); return `export default JSON.parse(${JSON.stringify(JSON.stringify(pack(parseCourse(readFileSync(f, 'utf8')))))})` } } } satisfies Plugin

export default defineConfig(({ mode }) => ({
  plugins: [kurse, react()],
  server: { headers },
  preview: { headers },
  build: { target: 'es2022', chunkSizeWarningLimit: 700, ...(mode === 'web' ? { rolldownOptions: { output: { codeSplitting: false } }, modulePreload: false } : {}) },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
}))
