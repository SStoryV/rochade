// Letzte Sperre vor dem Veröffentlichen: keine Spielstände, Sicherungen, Zugangsdaten, fremden Pfade oder absoluten Adressen.
// Aufruf: node scripts/check-public.mjs <Ordner>
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const root = process.argv[2] ?? '.', skip = /^(node_modules|\.git|dist|dist-web|dist-iphone|release)$/, bad = []
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (d === root && skip.test(f) ? [] : walk(p)) : [p] })
const files = walk(root), own = /scripts[\\/]check-public\.mjs$/, text = /\.(m?js|ts|tsx|json|html|css|md|txt|yml|webmanifest|go|svg)$/
const RULES = [[/"savedAt":\s*[1-9]\d{9}/, 'Spielstand'], [/(ghp|gho|github_pat)_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY/, 'Zugangsdaten'], [/\/home\/[a-z]+\/|\/Users\/[A-Za-z]+\/|C:\\+Users\\+[A-Za-z]/, 'Pfad eines Rechners']]
for (const f of files) {
  if (/(^|[\\/])(rochade-\d{4}-\d\d-\d\d\.json|fortschritt\.json.*|\.env.*|.*\.log)$/.test(f)) bad.push(`${f}: gehört nicht dazu`)
  if (!text.test(f) || own.test(f) || /[\\/]engine[\\/]/.test(f)) continue
  const t = readFileSync(f, 'utf8')
  for (const [re, name] of RULES) if (re.test(t)) bad.push(`${f}: ${name}`)
  if (!/LIZENZEN|LICENSE|package-lock/.test(f)) for (const m of t.match(/[\w.+-]+@[\w-]+\.(com|de|net|org)\b/g) ?? []) if (!/example|noreply/.test(m)) bad.push(`${f}: Mailadresse`)
}
// Die fertige Seite liegt in einem Unterordner. Alles, was sie lädt, muss dort liegen und relativ angesprochen werden.
if (existsSync(join(root, 'sw.js'))) {
  const html = readFileSync(join(root, 'index.html'), 'utf8'), sw = readFileSync(join(root, 'sw.js'), 'utf8'), list = Object.keys(JSON.parse(sw.match(/FILES = (\{.*?\})/)[1]))
  for (const [, u] of html.matchAll(/(?:src|href)="([^"]+)"/g)) { if (!u.startsWith('./')) { if (!u.startsWith('data:')) bad.push(`index.html: ${u} ist nicht relativ`) } else if (!existsSync(join(root, u))) bad.push(`index.html: ${u} fehlt`) }
  for (const f of list) if (!existsSync(join(root, f))) bad.push(`sw.js: ${f} fehlt`)
  for (const f of files) { const n = './' + f.slice(root.length + 1).replaceAll('\\', '/'); if (n !== './sw.js' && !list.includes(n)) bad.push(`${n} fehlt in der Offline-Liste`) }
}
if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
console.log(`ok     ${files.length} Dateien, nichts Privates gefunden${existsSync(join(root, 'sw.js')) ? ', Pfade und Offline-Liste vollständig' : ''}`)
