import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Stockfish braucht für mehrere Threads SharedArrayBuffer, und den gibt es nur mit diesen Kopfzeilen.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' }

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: { headers },
  preview: { headers },
  build: { target: 'es2022', chunkSizeWarningLimit: 700, ...(mode === 'web' ? { rolldownOptions: { output: { codeSplitting: false } }, modulePreload: false } : {}) },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
}))
