// Gefüllter Spielstand für die Bedientests: Mit leerem Stand bleiben Fehler verborgen, die erst nach Wochen des Trainings auftreten.
import { readFileSync } from 'node:fs'
import { parseCourse } from '../src/chess/course.ts'

const day = 864e5, key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const lines = (id) => { const c = parseCourse(readFileSync(new URL(`../content/courses/${id}.md`, import.meta.url), 'utf8')); return c.lines.map((l) => `line:${c.id}/${l.id}`) }
const OPEN = ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4', 'e2e4 e7e6 d2d4 d7d5 b1c3 f8b4 e4e5 c7c5', 'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5']

export function voll(now = Date.now()) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const s = { v: 1, savedAt: now + 1e6, settings: { look: 2 }, games: [], srs: {}, lines: {}, time: {}, days: {}, trend: {}, endgames: {}, masters: {}, stages: {}, daily: {}, mistakes: {} }
  for (let k = 0; k < 32; k++) s.games.push({ id: 'x' + k, date: now - k * 1.7 * day, moves: OPEN[k % 5].split(' '), result: ['1-0', '0-1', '1-0', '1/2-1/2', '0-1', '1-0'][k % 6], reason: ['Aufgabe', 'Zeit', 'Schachmatt', 'Remis vereinbart', 'Aufgabe', 'Schachmatt'][k % 6], color: k % 2 ? 'b' : 'w', level: 'l' + (1 + k % 5), time: ['5+0', '10+0', '3+2', '1+0'][k % 4], mode: k % 9 === 4 ? 'trainer' : 'bot', accuracy: { w: 62 + Math.round(rnd() * 32), b: 60 + Math.round(rnd() * 30) } })
  // Heute und an vielen Tagen davor ist das Tagesziel erreicht.
  for (let d = 0; d < 120; d++) if (rnd() > 0.28 || d < 6) { const k = key(new Date(now - d * day)); s.time[k] = { taktik: 900 + Math.round(rnd() * 500), eroeffnungen: Math.round(rnd() * 900), spielen: rnd() > .5 ? 700 : 0, lernen: rnd() > .7 ? 300 : 0 }; s.days[k] = { aufgaben: Math.round(rnd() * 14), partien: 1, varianten: 2 } }
  let t = 1002, b = 806; for (let d = 60; d >= 0; d--) { t += Math.round((rnd() - .42) * 22); b += Math.round((rnd() - .44) * 18); s.trend[key(new Date(now - d * day))] = { taktik: t, blitz: b, schnell: b + 60 } }
  s.puzzles = { rating: t, solved: 412, failed: 138, streak: 4, best: 19, themes: { fork: [62, 17], pin: [40, 21], mateIn1: [58, 3], endgame: [15, 18], deflection: [6, 9] }, recent: [], done: [] }
  s.ratings = { bullet: { value: 790, games: 5 }, blitz: { value: b, games: 24 }, schnell: { value: b + 60, games: 16 }, frei: { value: 800, games: 0 } }
  lines('alien-gambit').forEach((x, j) => { s.lines[x] = { guided: 2, tests: 2, perfect: 1 }; s.srs[x] = { box: 3 + j % 3, due: now + day * (j - 2), reps: 5, lapses: 0, last: now - day * j } })
  lines('italian-game').slice(0, 5).forEach((x, j) => { s.lines[x] = { guided: 2, tests: 1, perfect: j < 3 ? 1 : 0 }; s.srs[x] = { box: j % 3, due: now - day, reps: 2, lapses: j % 2, last: now - day * 2 } })
  lines('stafford-gambit').slice(0, 6).forEach((x, j) => { s.lines[x] = { guided: 1, tests: j % 2, perfect: j % 2 } })
  s.repertoire = ['alien-gambit', 'italian-game', 'stafford-gambit']; s.lessons = { regeln: { done: [0, 1, 2, 3, 4], finished: true }, matt: { done: [0, 1], finished: false } }
  for (const [i, e] of ['zwei-tuerme', 'dame', 'turm', 'lucena'].entries()) s.endgames[e] = { tries: 2, wins: i % 2 ? 1 : 0, best: 14 }
  s.masters = { oper: { runs: 1, best: 72 }, unsterbliche: { runs: 2, best: 58 } }; for (let k = 1; k <= 14; k++) s.stages[k] = 1 + k % 3
  s.runs = { 'sprint-3': { best: 17, last: [{ at: now, score: 14 }] }, voraus: { best: 8, last: [{ at: now, score: 6 }] }, urteil: { best: 15, last: [{ at: now, score: 13 }] }, 'felder-w': { best: 24, last: [{ at: now, score: 20 }] }, karten: { best: 9, last: [{ at: now, score: 8 }] } }
  s.blind = { 1: { games: 3, wins: 2, peeks: 4 } }; for (let d = 1; d < 9; d++) s.daily[key(new Date(now - d * day))] = d % 3 !== 0
  return s
}
