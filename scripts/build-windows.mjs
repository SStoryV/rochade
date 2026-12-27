// Bettet dist/ in das Startprogramm ein und erzeugt release/Rochade.exe.
import { cpSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), srv = root + 'server'
rmSync(srv + '/dist', { recursive: true, force: true }); cpSync(root + 'dist', srv + '/dist', { recursive: true }); mkdirSync(root + 'release', { recursive: true })
const env = { ...process.env, GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0' }
execFileSync('go', ['build', '-trimpath', '-ldflags', '-s -w -H=windowsgui', '-o', root + 'release/Rochade.exe', '.'], { cwd: srv, env, stdio: 'inherit' })
console.log(`release/Rochade.exe, ${(statSync(root + 'release/Rochade.exe').size / 1048576).toFixed(1)} MB`)
