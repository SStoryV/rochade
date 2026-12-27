// Schreibt docs/PRUEFLISTE.md aus denselben Texten, die die App unter „App-Prüfung“ zeigt.
import { writeFileSync } from 'node:fs'
import { checklist } from '../src/content/checks.ts'

const [pc, ...rest] = checklist('pc'), [phone] = checklist('iphone')
const part = (p, title) => `## ${title}\n\n` + p.steps.map((s) => `- [ ] **${s.title}**\n  - So geht es: ${s.how}\n  - Richtig ist: ${s.good}\n${s.bad ? `  - Klappt es nicht? ${s.bad}\n` : ''}`).join('')
writeFileSync(new URL('../docs/PRUEFLISTE.md', import.meta.url), `# Checkliste

Zum Ausdrucken oder Abhaken am Bildschirm, etwa 15 Minuten je Gerät. Programmierkenntnisse brauchst du nicht. Dieselbe Liste steht in der App unter „App-Prüfung“. Dort prüft ein Knopf zusätzlich Speicher, Stockfish, Inhalte, eine ganze Partie, Ton und Stimme von selbst.

Das iPhone braucht einmal eine Adresse mit https. Wie du sie bekommst, steht in VEROEFFENTLICHEN.md. Unter Windows brauchst du nichts davon.

${part(pc, 'Nur Windows: installieren und starten')}
${part(phone, 'Nur iPhone: installieren und starten')}
${rest.map((p) => part(p, `Beide Geräte: ${p.title}`)).join('\n')}`)
