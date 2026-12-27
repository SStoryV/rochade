// Bedientest im echten Browser gegen das laufende Startprogramm. Aufruf: node e2e/app.mjs [Name ...]
import { createRequire } from 'node:module'
import { AsyncLocalStorage } from 'node:async_hooks'
import { Chess } from 'chess.js'
import { readFileSync } from 'node:fs'
import { epd, parseCourse } from '../src/chess/course.ts'
import { bookOf } from '../src/chess/praxis.ts'
import { deckOf } from '../src/chess/cards.ts'
import { shortest, stage } from '../src/chess/springer.ts'
import { voll } from './stand.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const BASE = process.env.ROCHADE_URL ?? 'http://127.0.0.1:47615', only = process.argv.slice(2)
const italian = bookOf(parseCourse(readFileSync(new URL('../content/courses/italian-game.md', import.meta.url), 'utf8')))
const course = (id) => parseCourse(readFileSync(new URL(`../content/courses/${id}.md`, import.meta.url), 'utf8'))
const fail = [], browser = await chromium.launch()
const has = (n) => { try { readFileSync(new URL(`../dist/data/${n}.json`, import.meta.url)); return true } catch { return false } }

// Jeder Test räumt seine Fenster weg, sonst geht bei langen Läufen der Arbeitsspeicher aus.
const scope = new AsyncLocalStorage()
async function page(isolated = true, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport }), p = await ctx.newPage(); scope.getStore()?.push(ctx); ctx.setDefaultTimeout(12000)
  p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); p.on('dialog', (d) => d.accept())
  if (isolated) await p.route('**/api/state', (r) => r.abort())
  p.open = async (r) => { await p.goto(BASE + '/#/' + r); await p.waitForSelector('main'); await p.waitForSelector('#splash', { state: 'detached' }) }
  p.fen = () => p.locator('.board').first().getAttribute('data-fen')
  p.xy = async (sq) => { const b = await p.locator('.board').first().boundingBox(), flip = (await p.locator('.board .co.file').first().textContent()) === 'h', f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return [b.x + ((flip ? 7 - f : f) + 0.5) * b.width / 8, b.y + ((flip ? r : 7 - r) + 0.5) * b.height / 8] }
  p.click2 = async (u) => { await p.mouse.click(...await p.xy(u.slice(0, 2))); await p.mouse.click(...await p.xy(u.slice(2, 4))) }
  p.drag2 = async (u) => { await p.mouse.move(...await p.xy(u.slice(0, 2))); await p.mouse.down(); await p.mouse.move(...await p.xy(u.slice(2, 4)), { steps: 6 }); await p.mouse.up() }
  p.until = async (f, what, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return; await p.waitForTimeout(40) } throw new Error('Zeitüberschreitung: ' + what) }
  p.board = (part) => p.until(async () => (await p.fen()).startsWith(part), 'Stellung ' + part)
  return p
}
/** Ganzer Stand: Seitenspeicher und einzeln gespeicherte Partien. */
const stand = (p) => p.evaluate(async () => {
  const s = JSON.parse(localStorage.rochade), d = await new Promise((r) => { const o = indexedDB.open('rochade'); o.onsuccess = () => r(o.result) }), q = d.transaction('partien').objectStore('partien').getAll(), all = await new Promise((r) => { q.onsuccess = () => r(q.result.map((x) => JSON.parse(x))) }); d.close()
  const m = new Map(all.map((g) => [g.id, g])); for (const id of s.gone ?? []) m.delete(id); for (const g of s.games) m.set(g.id, g); return { ...s, pending: s.games.length, games: [...m.values()].sort((a, b) => b.date - a.date) }
})
const eq = (a, b, w) => { if (a !== b) throw new Error(`${w}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`) }
const ok = (x, w) => { if (!x) throw new Error(w) }
const uci = (fen, san) => { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion ?? '') }
/** Ein sicherer Patzer: stellt die wertvollste mögliche Figur ungedeckt ein, egal was der Gegner vorher gespielt hat. */
const blunder = (fen) => {
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, bad = new Chess(fen).moves({ verbose: true }).map((m) => { const c = new Chess(m.after), reply = Math.max(0, ...c.moves({ verbose: true }).filter((r) => r.to === m.to).map((r) => V[m.piece] - (new Chess(r.after).moves({ verbose: true }).some((x) => x.to === m.to) ? V[r.piece] : 0))); return [m.from + m.to, reply - (m.captured ? V[m.captured] : 0)] }).sort((a, b) => b[1] - a[1])[0]
  ok(bad[1] >= 3, 'kein Patzer möglich'); return bad[0]
}
const place = (f) => f.split(' ').slice(0, 2).join(' ')

const tests = {
  async einschaetzen() {
    const p = await page(), all = JSON.parse(readFileSync(new URL('../dist/data/urteile.json', import.meta.url), 'utf8')).positions, by = new Map(all.map((x) => [x[0], x])); await p.open('training'); await p.locator('main a', { hasText: 'Stellung einschätzen' }).click(); await p.getByText('Runde starten').click()
    const verdict = (v) => (v >= 2 ? 0 : v >= 0.5 ? 1 : v > -0.5 ? 2 : v > -2 ? 3 : 4), seen = new Set(); let sum = 0
    for (let i = 0; i < 10; i++) {
      await p.waitForSelector(`text=Stellung ${i + 1} von 10`); const fen = await p.fen(), x = by.get(fen); ok(x, 'Stellung stammt nicht aus den Daten'); seen.add(fen); const k = verdict(x[1]), pick = i === 0 ? (k + 1) % 5 : k; sum += Math.max(0, 2 - Math.abs(pick - k))
      if (i % 2) await p.keyboard.press(String(pick + 1)); else await p.locator('.judge button').nth(pick).click()
      await p.waitForSelector('.judge [data-ok]'); eq(await p.locator('.judge button').evaluateAll((b) => b.findIndex((y) => y.dataset.ok)), k, 'Urteil'); ok(await p.locator('.clues li').count(), 'Merkmale fehlen'); await p.keyboard.press('Enter')
    }
    eq(seen.size, 10, 'Stellungen'); await p.waitForSelector(`text=${sum} von 20`); await p.waitForTimeout(900); eq((await stand(p)).runs.urteil.best, sum, 'Bestwert')
    return p
  },
  async lesen() {
    const p = await page(); await p.open('analyse/fen/4k3/8/8/3n4/8/8/6B1/4K3 w - - 0 1'); await p.getByLabel('Stellung lesen').click()
    await p.waitForSelector('text=Angegriffen und ungedeckt: Springer d5.'); await p.waitForSelector('text=Schwarz dafür einen Springer.'); const n = await p.locator('.board .tint').count(); ok(n > 15, 'Feldkontrolle fehlt: ' + n)
    await p.click2('g2d5'); await p.until(async () => !(await p.locator('.clues').innerText()).includes('ungedeckt'), 'Merkmale folgen dem Zug'); await p.keyboard.press('k'); await p.until(async () => !(await p.locator('.board .tint').count()), 'ausgeschaltet')
    return p
  },
  async pruefung() {
    const p = await page(false); await p.open('pruefung'); await p.getByRole('button', { name: 'Alles prüfen' }).click(); await p.waitForSelector('text=Noch einmal prüfen', { timeout: 50000 })
    eq(await p.locator('.tests .fehler').count(), 0, 'Selbsttest: ' + await p.locator('.tests').innerText()); eq(await p.locator('.tests li').count(), 7, 'Punkte')
    await p.getByRole('checkbox', { name: 'Zugtöne erledigt' }).click(); await p.getByRole('radio', { name: 'iPhone' }).click(); await p.waitForSelector('text=Auf den Home-Bildschirm'); await p.waitForTimeout(900); await p.reload(); await p.waitForSelector('main')
    await p.until(async () => (await p.getByRole('checkbox', { name: 'Zugtöne erledigt' }).getAttribute('aria-checked')) === 'true', 'Haken bleibt'); await p.getByRole('checkbox', { name: 'Zugtöne erledigt' }).click(); await p.waitForTimeout(900)
    return p
  },
  async navigation() {
    const p = await page(); await p.open('start')
    for (const n of ['Spielen', 'Training', 'Taktik', 'Eröffnungen', 'Endspiele', 'Lektionen', 'Meine Fehler', 'Analyse', 'Partien', 'Fortschritt', 'Design und Töne', 'Einstellungen', 'Start']) { await p.locator('.side-list').getByRole('link', { name: n, exact: true }).click(); await p.waitForSelector('.side-list a.on:has-text("' + n + '")'); await p.waitForSelector(n === 'Start' ? 'main .hero' : `main h1:text-is("${n}")`) }
    // Unterseite mit Weg zurück, Suche per Tastatur, direkter Einstieg auf einer Unterseite.
    await p.open('training'); await p.locator('main a', { hasText: 'Koordinaten' }).click(); await p.waitForSelector('h1:text-is("Koordinaten")'); await p.locator('.crumb').click(); await p.waitForSelector('h1:text-is("Training")')
    await p.keyboard.press('Control+k'); await p.getByLabel('Alles durchsuchen').fill('lucena'); await p.waitForSelector('.hits button:has-text("Endspiel")'); await p.keyboard.press('Enter'); await p.waitForSelector('text=Ziel: Gewinn')
    await p.goto('about:blank'); await p.open('taktik/sprint'); await p.getByRole('button', { name: 'Zurück', exact: true }).click(); await p.waitForSelector('h1:text-is("Taktik")')
    return p
  },
  async ueben() {
    const p = await page(); await p.open('eroeffnungen/kurs/alien-gambit'); await p.getByText('Jetzt üben').click()
    await p.waitForSelector('text=Du bist am Zug'); await p.click2('g1f3') // legal, aber falsch
    await p.waitForSelector('text=ist hier nicht richtig'); await p.until(async () => !(await p.locator('.coach').innerText()).includes('prüft den Zug'), 'Erklärung')
    const text = await p.locator('.coach').innerText(); ok(/Stockfish|Variante/.test(text), 'Erklärung fehlt: ' + text); eq(place(await p.fen()), place(new Chess().fen()), 'Stellung bleibt nach Fehler')
    const c = new Chess()
    for (const s of ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Nf6', 'Ng5', 'h6']) { if (c.turn() === 'w') await (c.moveNumber() % 2 ? p.click2(uci(c.fen(), s)) : p.drag2(uci(c.fen(), s))); c.move(s); await p.board(place(c.fen())) }
    await p.getByRole('button', { name: 'Tipp' }).click(); await p.waitForSelector('.board .hint'); await p.getByRole('button', { name: 'Zug zeigen' }).click(); await p.waitForSelector('.ar.hint')
    await p.click2('g5f7'); await p.board(place((c.move('Nxf7'), c.move('Kxf7'), c.fen()))); return p
  },
  async skript() {
    // Der Gegner folgt dem Skript: Er zieht von selbst, und solange er dran ist, zeigt das Brett keinen Pfeil.
    const p = await page()
    for (const [id, side] of [['stafford-gambit', 'b'], ['italian-game', 'w']]) {
      const l = course(id).lines[0]; await p.open('eroeffnungen/kurs/' + id)
      await p.evaluate((side) => { window.seen = []; clearInterval(window.watch); window.watch = setInterval(() => { const b = document.querySelector('.board'); if (b) window.seen.push([b.dataset.fen.split(' ')[1] === side, !!b.querySelector('.ar')]) }, 15) }, side)
      const first = side === 'b' ? 1 : 0; await p.board(place(l.fens[first])); await p.waitForSelector('.board .ar')
      for (let i = first; i < 9; i += 2) { await p.getByRole('button', { name: 'Einen Zug vor' }).click(); await p.board(place(l.fens[Math.min(i + 2, l.sans.length)])) }
      const said = await p.locator('.said').allInnerTexts(); eq(said.length, 2, 'eigener Zug und Antwort'); ok(said[0].startsWith('Du') && said[1].startsWith('Gegner'), 'Beschriftung')
      const seen = await p.evaluate(() => window.seen); ok(seen.filter(([mine]) => !mine).length > 20, 'Gegner war dran'); eq(seen.filter(([mine, arrow]) => !mine && arrow).length, 0, 'Pfeil beim Gegner'); ok(seen.some(([mine, arrow]) => mine && arrow), 'eigener Pfeil')
      const at = await p.fen(); await p.getByRole('button', { name: 'Einen Zug zurück' }).click(); await p.waitForTimeout(900); ok(await p.fen() !== at && (await p.fen()).split(' ')[1] === side, 'zurück auf den eigenen Zug')
    }
    await p.getByText('Pfeil ausblenden').click(); await p.waitForTimeout(100); eq(await p.locator('.board .ar').count(), 0, 'Pfeil abgeschaltet'); await p.getByText('Pfeil einblenden').click(); await p.waitForSelector('.board .ar')
    // Abspielen läuft bis zum Ende, ein Sprung in der Zugliste bleibt stehen.
    await p.locator('.moves .mv').nth(4).click(); const f = await p.fen(); await p.waitForTimeout(900); eq(await p.fen(), f, 'Sprung bleibt stehen'); return p
  },
  async karten() {
    // Zehn Karten: eine falsch, eine mit Tipp, acht aus dem Kopf. Die falsche kommt am Ende noch einmal. Wiederholungsplan und Bestwert stimmen.
    const p = await page(), deck = deckOf([course('italian-game')]), by = new Map(deck.map((c) => [c.fen, c])); await p.open('eroeffnungen/karten/italian-game'); eq(await p.locator('select[aria-label="Karten aus"]').inputValue(), 'italian-game', 'Kurs gewählt'); await p.getByText('Runde starten').click()
    const card = async () => { await p.waitForSelector('text=Wie geht es weiter?'); const c = by.get(await p.fen()); ok(c, 'Stellung aus dem Kurs'); return c }; let missed
    for (let i = 0; i < 10; i++) {
      await p.waitForSelector(`text=Karte ${i + 1} von 10`); const c = await card()
      if (i === 1) { await p.getByRole('button', { name: 'Tipp' }).click(); await p.waitForSelector('.board .hint'); await p.getByText('Zug zeigen').click(); await p.waitForSelector('.board .ar.hint') }
      if (i) { await p.click2(c.answers[0].uci); await p.waitForSelector('.turn:has-text("Richtig")') } else { missed = c.key; const bad = new Chess(c.fen).moves({ verbose: true }).find((m) => !m.promotion && !c.answers.some((a) => a.uci === m.from + m.to)); await p.click2(bad.from + bad.to); await p.waitForSelector('text=Im Kurs steht'); await p.waitForSelector('.way'); await p.keyboard.press('Enter') }
    }
    await p.waitForSelector('text=Noch einmal, 1 von 1'); const c = await card(); eq(c.key, missed, 'verpasste Karte kommt wieder'); await p.click2(c.answers[0].uci)
    await p.waitForSelector('text=9 von 10 richtig'); await p.waitForTimeout(800); const st = await stand(p); eq(st.runs.karten.best, 9, 'Bestwert'); eq(Object.keys(st.cards).length, 10, 'Plan'); eq(st.cards[missed].lapses, 1, 'Aussetzer gemerkt'); eq(Object.values(st.cards).filter((x) => x.box === 1).length, 8, 'aus dem Kopf')
    await p.getByText('Nächste Runde').click(); await p.waitForSelector('text=Karte 1 von 10'); await p.getByRole('button', { name: 'Beenden' }).click(); await p.waitForSelector('text=Stand je Eröffnung'); ok((await p.locator('.stat', { hasText: 'Im Aufbau' }).innerText()).includes('10'), 'Stand'); await p.open('eroeffnungen'); await p.locator('.ccard.rot[href$="/italian-game"]').waitFor(); return p
  },
  async kartenzeit() {
    // Zeitlauf: richtig und falsch gehen von selbst weiter, Abbruch zählt als Ergebnis.
    const p = await page(), by = new Map(deckOf([course('italian-game')]).map((c) => [c.fen, c])); await p.open('eroeffnungen/karten/italian-game'); await p.locator('.seg button', { hasText: 'Auf Zeit' }).click(); await p.getByText('Zeitlauf starten').click(); await p.waitForSelector('text=Wie geht es weiter?'); let last = ''
    for (let i = 0; i < 4; i++) { await p.until(async () => (await p.locator('.turn').innerText()).includes('am Zug') && (await p.fen()) !== last, 'nächste Karte'); last = await p.fen(); const c = by.get(last), u = i === 2 ? (() => { const m = new Chess(c.fen).moves({ verbose: true }).find((m) => !m.promotion && !c.answers.some((a) => a.uci === m.from + m.to)); return m.from + m.to })() : c.answers[0].uci; await p.click2(u); await p.waitForTimeout(60) }
    await p.waitForSelector('text=3 richtig, 1 daneben'); eq(await p.getByRole('button', { name: 'Tipp' }).count(), 0, 'kein Tipp auf Zeit'); await p.getByRole('button', { name: 'Beenden' }).click(); await p.waitForSelector('text=3 Karten in zwei Minuten'); return p
  },
  async springer() {
    // Drei Ziele auf dem kürzesten Weg, dazu ein verbotenes Feld, das Zeit kostet.
    const p = await page(true, { width: 390, height: 800 }); await p.open('springer/zeit/mittel'); await p.getByText('Lauf starten').click(); await p.waitForTimeout(500); let tried = false
    const tap = async (sq) => p.mouse.click(...await p.xy(sq)), look = async () => { const foes = [], g = new Map(); (await p.fen()).split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { const sq = 'abcdefgh'[f++] + (8 - r); if (ch === 'N') g.set('at', sq); else foes.push({ sq, piece: ch.toUpperCase() }) } } }); return { at: g.get('at'), foes } }
    for (let i = 0; i < 3; i++) {
      const { at, foes } = await look(), to = await p.evaluate(() => { const b = document.querySelector('.board .hint').style; return 'abcdefgh'[parseFloat(b.left) / 12.5] + (8 - parseFloat(b.top) / 12.5) }), way = shortest(at, to, foes); ok(way && way.length > 3, 'Aufgabe lösbar')
      if (!tried) { tried = true; const f = await p.fen(); await tap(foes[0].sq); await p.waitForTimeout(80); eq(await p.fen(), f, 'verbotenes Feld') }
      for (const sq of way.slice(1)) { await tap(sq); await p.waitForTimeout(90) }
      await p.waitForSelector(`.stat b:text-is("${(i + 1) * 2}")`)
    }
    return p
  },
  async stufen() {
    // Stufe 1: mit Tipp gibt es zwei Sterne, beim zweiten Versuch ohne Hilfe drei. Die Lösung allein bringt keine.
    const p = await page(true, { width: 390, height: 800 }), t = stage(1), way = shortest(t.from, t.to, t.foes), run = async () => { for (const sq of way.slice(1)) { await p.mouse.click(...await p.xy(sq)); await p.waitForTimeout(90) } }, stars = () => p.locator('.note .stars').getAttribute('aria-label')
    await p.open('springer'); await p.locator('.stages a').first().click(); await p.waitForSelector('h1:text-is("Stufe 1")')
    await p.getByRole('button', { name: 'Lösung' }).click(); await p.waitForSelector('.ar.best'); eq(await p.locator('.stars').count(), 0, 'Lösung ohne Sterne'); await p.getByText('Selbst spielen').click()
    await p.getByRole('button', { name: 'Tipp' }).click(); await p.waitForSelector('.ar.hint'); await p.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await run(); eq(await stars(), '2 von 3 Sternen', 'mit Tipp')
    await p.getByText('Noch einmal').click(); await p.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await run(); eq(await stars(), '3 von 3 Sternen', 'ohne Hilfe'); await p.getByText('Nächste Stufe').click(); await p.waitForSelector('h1:text-is("Stufe 2")')
    await p.waitForTimeout(800); await p.open('springer'); await p.waitForSelector('text=3 von 90 Sternen'); await p.waitForSelector('.stages a.next:has-text("2")'); return p
  },
  async blind() {
    // Stufe 3 verbirgt alles. Züge gehen per Feld und per Eingabe, Unmögliches wird erklärt, ein Blick wird gezählt, der Stand übersteht einen Neustart.
    const p = await page(), op = (n) => p.locator('.board .pc').nth(n).evaluate((e) => getComputedStyle(e).opacity); await p.open('blind'); await p.locator('.blinds .mode').nth(2).click(); await p.getByText('Blindpartie starten').click()
    await p.waitForSelector('.board.b3'); eq(await op(0), '0', 'unsichtbar'); ok(!(await p.locator('.board').getAttribute('aria-label')).includes('König'), 'Beschreibung verrät nichts')
    await p.click2('e4e5'); await p.waitForSelector('text=Auf e5 steht keine deiner Figuren.'); await p.click2('e2e5'); await p.waitForSelector('text=Von e2 nach e5 geht es nicht.')
    await p.click2('e2e4'); await p.until(async () => / w /.test(await p.fen()) && (await p.fen()).includes('4P3'), 'Antwort'); await p.waitForSelector('.bubble b')
    await p.getByLabel('Zug eingeben').fill('Dh9'); await p.keyboard.press('Enter'); await p.waitForSelector('text=kein eindeutiger, möglicher Zug'); await p.getByLabel('Zug eingeben').fill('Sf3'); await p.keyboard.press('Enter'); await p.until(async () => / w /.test(await p.fen()) && (await p.fen()).includes('N'), 'zweite Antwort'); ok((await p.fen()).split(' ')[0].split('/')[5].includes('N'), 'Springer auf f3')
    await p.getByText('Blick (5)').click(); await p.waitForTimeout(200); eq(await op(0), '1', 'Blick zeigt Figuren'); await p.waitForSelector('.board.b3', { timeout: 5000 }); await p.waitForTimeout(700)
    await p.reload(); await p.waitForSelector('.board.b3'); await p.waitForSelector('text=Blick (4)'); await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.waitForSelector('text=Du hast verloren'); eq(await p.locator('.board.blind').count(), 0, 'nach dem Ende sichtbar'); await p.waitForTimeout(800)
    eq(JSON.stringify((await stand(p)).blind), '{"3":{"games":1,"wins":0,"peeks":1}}', 'Statistik'); return p
  },
  async merken() {
    // Drei Figuren einprägen und richtig setzen, dann kommen vier. Zwei Fehlversuche beenden den Lauf.
    const p = await page(), spots = async () => { const l = []; (await p.fen()).split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) if (/\d/.test(ch)) f += +ch; else l.push(['abcdefgh'[f++] + (8 - r), (ch === ch.toUpperCase() ? 'Weiß' : 'Schwarz'), { K: 'König', Q: 'Dame', R: 'Turm', B: 'Läufer', N: 'Springer', P: 'Bauer' }[ch.toUpperCase()]]) }); return l }
    const put = async (l) => { await p.getByText('Ich habe sie').click(); for (const [sq, side, name] of l) { await p.locator('.tray').getByLabel(`${name}, ${side}`).click(); await p.mouse.click(...await p.xy(sq)) } await p.getByRole('button', { name: 'Prüfen' }).click() }
    await p.open('blind/merken'); await p.getByText('Lauf starten').click(); await p.waitForSelector('text=Einprägen'); const a = await spots(); eq(a.length, 3, 'drei Figuren'); await put(a); await p.waitForSelector('text=Alles sitzt.'); await p.keyboard.press('Enter')
    for (const left of [1, 0]) { await p.waitForSelector('text=Einprägen'); const b = await spots(); eq(b.length, 4, 'vier Figuren'); await put([[b[1][0], ...b[0].slice(1)], [b[0][0], ...b[1].slice(1)], ...b.slice(2)]); await p.waitForSelector(left ? 'text=Noch nicht ganz.' : 'text=Neuer Rekord: 3 Figuren'); if (left) await p.keyboard.press('Enter') }
    return p
  },
  async ansehen() {
    // Der Fall aus der Praxis: legaler, aber falscher Zug (e2-e3 statt e2-e4) in allen drei Trainingsarten.
    const p = await page(), start = place(new Chess().fen()), mode = (n) => p.locator('.seg button', { hasText: n }).click()
    await p.open('eroeffnungen/kurs/alien-gambit')
    for (const n of ['Ansehen', 'Üben', 'Prüfen']) {
      await mode(n); await p.board(start); await p.click2('e2e3'); await p.waitForSelector('text=ist hier nicht richtig'); eq(await p.locator('.right b').innerText(), '1. e4', n + ': richtige Zugfolge'); await p.waitForSelector('.board .ar'); await p.waitForTimeout(700)
      eq(place(await p.fen()), start, n + ': falscher Zug zurückgenommen'); ok((await p.evaluate(() => location.hash)).includes('kurs/alien-gambit'), n + ': im Kurs geblieben')
      await p.click2('e7e5'); await p.waitForTimeout(150); eq(place(await p.fen()), start, n + ': fremde Figur bewegt')
      await p.click2('e2e4'); await p.board('rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w') // Gegner antwortet von selbst
      await p.drag2('d2d3'); await p.waitForSelector('.right'); ok(/1\. e4 c6 2\. d4/.test((await p.locator('.right').innerText()).replace(/\s+/g, ' ')), n + ': Zugfolge im zweiten Zug'); await p.drag2('d2d4'); await p.board('rnbqkbnr/pp2pppp/2p5/3p4/3PP3')
    }
    const st = await stand(p); ok(Object.values(st.mistakes).every((m) => m.count === 2), 'Ansehen darf keine Fehler zählen')
    // Schwarzer Kurs: Weiß beginnt von selbst, danach spielt der Nutzer nur Schwarz.
    await p.open('eroeffnungen/kurs/stafford-gambit'); await mode('Üben'); await p.board('rnbqkbnr/pppppppp/8/8/4P3'); await p.click2('e7e6'); await p.waitForSelector('.right'); await p.click2('e7e5'); await p.board('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2'); return p
  },
  async pruefen() {
    const p = await page(); await p.open('eroeffnungen/kurs/fried-liver'); await p.locator('.seg button', { hasText: 'Prüfen' }).click()
    // Linie aus dem Kurs lesen und mit genau einem Fehler durchspielen
    const src = readFileSync(new URL('../content/courses/fried-liver.md', import.meta.url), 'utf8'), body = src.split('## Linie ')[1].split('\n').filter((l) => /^1\. /.test(l))[0].replace(/\{[^}]*\}|\[\?[^\]]*\]/g, ''), line = body.match(/(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?/g)
    await p.waitForSelector('text=Du bist am Zug'); await p.click2('a2a3'); await p.waitForSelector('text=Die Erklärung bekommst du am Ende')
    const c = new Chess(); for (const s of line) { const u = uci(c.fen(), s); if (c.turn() === 'w') await p.click2(u); c.move(s); await p.board(place(c.fen())) }
    await p.waitForSelector('text=1 Stelle zum Wiederholen'); await p.waitForTimeout(800)
    const st = await stand(p), k = Object.keys(st.srs)[0]
    ok(k.startsWith('line:fried-liver/'), 'Wiederholungskarte fehlt'); eq(st.srs[k].lapses, 1, 'Fehlerzähler'); eq(Object.values(st.mistakes)[0].played, 'a3', 'Fehlerliste')
    // fällig machen, dann Wiederholung öffnen
    await p.evaluate((k) => { const s = JSON.parse(localStorage.rochade); s.srs[k].due = 1; s.savedAt = Date.now() + 1e6; localStorage.rochade = JSON.stringify(s) }, k)
    await p.goto('about:blank'); await p.open('start'); await p.locator('.plan-list a', { hasText: 'Fällige Wiederholungen' }).click(); await p.waitForSelector('h1:text-is("Wiederholen")')
    await p.waitForSelector('text=Du bist am Zug'); const d = new Chess(); for (const s of line) { const u = uci(d.fen(), s); if (d.turn() === 'w') await p.click2(u); d.move(s); await p.board(place(d.fen())) }
    await p.waitForSelector('text=Fehlerfrei gespielt'); await p.getByRole('button', { name: 'Abschließen' }).click(); await p.waitForSelector('text=1 von 1 Aufgabe auf Anhieb richtig'); return p
  },
  async gemischt() { const p = await page(); await p.open('eroeffnungen/kurs/stafford-gambit/gemischt'); await p.waitForSelector('text=Der Gegner wählt seine Antworten'); await p.board('rnbqkbnr/pppppppp/8/8/4P3'); await p.click2('e7e5'); await p.until(async () => (await p.fen()).split(' ')[1] === 'b', 'Gegnerantwort'); return p },
  async explorer() {
    const p = await page(); await p.open('eroeffnungen/explorer'); await p.waitForSelector('.xtable button'); await p.locator('.xtable button', { hasText: 'd4' }).first().click(); await p.board('rnbqkbnr/pppppppp/8/8/3P4'); await p.click2('g8f6'); await p.waitForSelector('.pv')
    await p.open('eroeffnungen/alle'); await p.getByLabel('Eröffnung suchen').fill('trompowsky'); await p.waitForSelector('.eco-list a:has-text("Trompowsky")'); await p.locator('.eco-list a').first().click(); await p.waitForSelector('text=Grundlinie')
    await p.open('eroeffnungen'); await p.getByText('Eigenen Kurs hinzufügen').click(); await p.locator('dialog input').first().fill('Trompowsky'); await p.locator('dialog textarea').fill('1. d4 Nf6 2. Bg5 {Trompowsky.} Ne4 (2... d5 3. Bxf6 exf6) 3. Bf4'); await p.getByText('Kurs speichern').click(); await p.waitForSelector('h1:has-text("Trompowsky")'); eq(await p.locator('.line-list button').count(), 2, 'Linien aus PGN')
    await p.getByRole('button', { name: 'Kurs löschen' }).click(); await p.locator('dialog').getByRole('button', { name: 'Kurs löschen' }).click(); await p.waitForSelector('h1:has-text("Eröffnungen")'); return p
  },
  async partie() {
    const p = await page(); await p.open('spielen'); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.locator('.seg button', { hasText: 'Weiß' }).click(); await p.locator('.time').click(); await p.getByRole('button', { name: '5 min', exact: true }).click(); await p.getByText('Partie starten').click()
    for (let i = 0; i < 4; i++) { await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'Computerzug'); const f = await p.fen(), m = new Chess(f).moves({ verbose: true }).find((x) => x.piece === 'p' && !x.captured) ?? new Chess(f).moves({ verbose: true })[0]; await p.click2(m.from + m.to); await p.until(async () => (await p.fen()) !== f, 'eigener Zug') }
    await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'Computerzug'); const before = await p.fen(); await p.waitForTimeout(900)
    ok((await p.locator('.player time').last().innerText()) !== '5:00', 'Uhr läuft nicht')
    await p.goto('about:blank'); await p.open('spielen'); eq(await p.fen(), before, 'Partie nach Neustart')
    await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.until(async () => +(await p.fen()).split(' ')[5] === 4, 'Rücknahme')
    await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.waitForSelector('text=Du hast verloren'); await p.getByText('Partie analysieren').click(); await p.waitForSelector('.acc', { timeout: 30000 }); ok(/\d %/.test(await p.locator('.acc').innerText()), 'Genauigkeit fehlt'); return p
  },
  async bewertung() {
    // Zu zweit bis zum Matt, danach läuft die Auswertung ohne weiteres Zutun.
    const p = await page(); await p.open('spielen'); await p.locator('.seg button', { hasText: 'Zu zweit' }).click(); await p.getByText('Partie starten').click(); for (const m of ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'f1c4', 'c8g4', 'b1c3', 'g7g6', 'f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5']) await p.click2(m)
    await p.waitForSelector('text=Weiß gewinnt'); await p.waitForSelector('.tally', { timeout: 30000 }); ok(/^1/.test((await p.locator('.tally tr', { hasText: 'Brillant' }).innerText()).trim()), 'Brillant fehlt')
    await p.locator('dialog').getByRole('button', { name: 'Partie ansehen' }).click(); eq(await p.locator('.moves .mv .vi').count(), 13, 'Zeichen an jedem Zug'); await p.locator('.moves .mv').nth(8).click(); await p.waitForSelector('.mdlg .mcard.v-brillant'); await p.waitForSelector('.mdlg .badge.v-brillant'); await p.locator('.mdlg').getByLabel('Einen Zug vor').click(); await p.waitForSelector('.mdlg .mcard.v-patzer'); await p.getByRole('button', { name: 'Besseren Zug zeigen' }).click(); await p.waitForSelector('.mdlg .ar.best')
    await p.waitForTimeout(800); const g = (await stand(p)).games[0]; eq(g.review.length, 13, 'gespeicherte Bewertungen'); eq(g.tally.w.brillant, 1, 'gespeicherte Zählung')
    await p.goto('about:blank'); await p.open('analyse/partie/' + g.id); await p.waitForSelector('.tally', { timeout: 2500 }); return p
  },
  async review() {
    // Gespeicherte Partie ohne Bewertung: nachträgliche Analyse, Besprechung, Chancen, Eröffnung und Aufgabe daraus.
    const p = await page(), moves = JSON.parse(readFileSync(new URL('../tests/reviews.json', import.meta.url), 'utf8')).einsteller.ucis
    await p.open('start'); await p.waitForTimeout(900); await p.evaluate((moves) => { const s = JSON.parse(localStorage.rochade ?? '{"v":1}'); s.v = 1; s.savedAt = Date.now() + 1e6; s.games = [{ id: 'alt', date: 1, moves, result: '1-0', reason: 'aufgabe', color: 'w', level: 'l3', time: '5+0' }]; localStorage.rochade = JSON.stringify(s) }, moves)
    await p.goto('about:blank'); await p.open('spielen'); await p.locator('.grow').first().click(); await p.waitForSelector('text=Ich sehe mir jeden Zug an'); await p.waitForSelector('.gr-over .acc', { timeout: 50000 })
    for (const t of ['Was habe ich gut gemacht?', 'Was habe ich falsch gemacht und warum?', 'Was muss ich trainieren?', 'Größter Wendepunkt', 'Stärkste Phase', 'Verpasste Taktik']) await p.waitForSelector(`text=${t}`)
    const tab = (n) => p.locator('.gr .head .seg button', { hasText: n }).click(), view = (n) => p.locator('.scene .seg button', { hasText: n }).click()
    await p.locator('.point', { hasText: '12.' }).first().click(); await p.waitForSelector('.gr-moves .mcard'); const text = await p.locator('.mcard').innerText(); ok(/Dame auf b2 ungedeckt/.test(text) && /Was passiert ist[\s\S]*Warum[\s\S]*besser war[\s\S]*Wie schwer war das\?[\s\S]*Merke: Ungedeckte Figur/.test(text), 'Erklärung unvollständig: ' + text)
    const after = await p.fen(); await view('Davor'); await p.until(async () => (await p.fen()) !== after, 'Stellung davor'); ok(await p.locator('.ar.best').count() === 1 && await p.locator('.ar.bad').count() === 1, 'Pfeile'); ok(await p.locator('.sq.mark').count() >= 1, 'Markierung'); await view('Besser'); await p.until(async () => new Chess(await p.fen()).get('b2')?.type === 'b', 'bester Zug auf dem Brett')
    await p.getByLabel('Folge abspielen').click(); await p.waitForSelector('.pvline .mv.on:nth-of-type(4)', { timeout: 6000 }); await view('Davor'); await p.click2('e5b2'); await p.waitForSelector('text=Du probierst selbst aus'); await p.waitForSelector('.engine .pv', { timeout: 20000 }); await p.getByText('Zurück zur Partie').click(); eq(await p.fen(), after, 'Rückkehr zur Partie')
    await tab('Chancen'); await p.waitForSelector('.chances article:has-text("Ungedeckte Figur")'); await tab('Eröffnung'); await p.waitForSelector('text=Wo die Theorie endete'); await p.waitForSelector('a:has-text("trainieren")')
    await tab('Training'); await p.getByText('Fehler dieser Partie üben').click(); await p.waitForSelector('text=Findest du den besseren Zug?'); await p.click2('d2f3'); await p.waitForSelector('text=war schon in der Partie der Fehler', { timeout: 15000 }); await p.click2('e5b2'); await p.waitForSelector('text=Geschafft, mit Umweg'); await p.waitForTimeout(800)
    let st = await stand(p); const k = Object.keys(st.mistakes).find((x) => x.endsWith('|Nf3')); ok(k && st.srs['fehler:' + k].lapses === 1, 'Wiederholungskarte'); eq(st.mistakes[k].count, 1, 'Zähler')
    await p.evaluate((k) => { const s = JSON.parse(localStorage.rochade); s.srs = { ['fehler:' + k]: { ...s.srs['fehler:' + k], due: 1 } }; s.savedAt = Date.now() + 2e6; localStorage.rochade = JSON.stringify(s) }, k); await p.goto('about:blank'); await p.open('training'); eq(await p.locator('.due a[href="#/fehler"] b').innerText(), '1', 'fällige Fehler'); await p.open('start'); await p.locator('main a[href="#/wiederholen"]').first().click(); await p.click2('e5b2'); await p.waitForSelector('text=Diesmal richtig'); await p.waitForTimeout(800)
    st = await stand(p); ok(st.srs['fehler:' + k].due > Date.now() + 8e7, 'nächste Wiederholung'); await p.getByText('In der Partie ansehen').click(); await p.waitForSelector('.gr-moves .mcard.v-' + st.mistakes[k].task.verdict); return p
  },
  async schwarz() { const p = await page(); await p.open('spielen/gegner'); await p.locator('.botgrid button', { hasText: 'Stockfish' }).click(); await p.locator('.seg button', { hasText: 'Schwarz' }).click(); await p.getByText('Partie starten').click(); await p.until(async () => (await p.fen()).split(' ')[1] === 'b', 'erster Zug'); return p },
  async analyse() {
    const p = await page(); await p.open('analyse'); await p.getByRole('button', { name: 'Importieren' }).click(); await p.locator('dialog textarea').fill('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'); await p.getByRole('button', { name: 'Öffnen' }).click()
    await p.board('r1b1kbnr/pppp1Npp/8/8/4q3/5n2'); await p.getByText('Ganze Partie analysieren').click(); await p.waitForSelector('.acc', { timeout: 40000 }); const w = await p.locator('.tally tr', { hasText: 'Patzer' }).innerText(); ok(/^[1-9]/.test(w.trim()), 'Patzer nicht erkannt: ' + w); await p.locator('.moves .mv', { hasText: 'xe5' }).first().click(); await p.waitForSelector('.mcard'); await p.waitForSelector('.board .badge'); ok(/Gespielt[\s\S]*Beste Wahl[\s\S]*Objektiv/.test(await p.locator('.mcard').innerText()), 'Zugkarte unvollständig'); eq(await p.locator('.moves .mv .vi').count(), 14, 'Zeichen an jedem Zug'); await p.getByLabel('Zum Ende').click(); ok(await p.locator('.graph i').count() > 0, 'Fehlerpunkte fehlen')
    await p.getByRole('button', { name: 'Stellung aufbauen' }).click(); await p.getByRole('button', { name: 'Leeren' }).click(); await p.waitForSelector('text=genau einen König')
    for (const [l, s] of [['Weiß K', 'g1'], ['Schwarz K', 'h8'], ['Weiß R', 'a1'], ['Weiß Q', 'b2']]) { await p.getByLabel(l, { exact: true }).click(); await p.mouse.click(...await p.xy(s)) }
    await p.waitForSelector('text=steht im Schach'); await p.drag2('b2b1'); await p.locator('.actions .btn.main').click(); await p.waitForSelector('.pv b:has-text("M")'); return p
  },
  async umwandlung() { const p = await page(); await p.open('analyse/fen/' + encodeURIComponent('8/P6k/8/8/8/8/8/K7 w - - 0 1')); await p.click2('a7a8'); await p.waitForSelector('.promo'); await p.locator('.promo button').nth(1).click(); await p.until(async () => /^[RBNQ]7\//.test(await p.fen()), 'Umwandlung'); await p.open('analyse/fen/' + encodeURIComponent('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')); await p.click2('e1g1'); await p.board('r3k2r/8/8/8/8/8/8/R4RK1'); return p },
  async lektion() {
    const p = await page(); await p.open('lernen'); await p.waitForSelector('.cat a'); const n = await p.locator('.cat a').count(); ok(n >= 20, 'zu wenige Lektionen')
    await p.locator('.cat a', { hasText: 'Verlorene Partien retten' }).click(); await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForSelector('text=Gib Dauerschach')
    await p.click2('h5h7').catch(() => 0); await p.click2('h5g5'); await p.waitForSelector('text=löst die Aufgabe nicht'); await p.click2('h5e8'); await p.board('4Q3/6pk'); await p.click2('e8h5'); await p.board('6k1/6p1/8/7Q'); await p.click2('h5e8'); await p.waitForSelector('text=Dreimalige'); await p.getByRole('button', { name: 'Weiter' }).click()
    await p.waitForSelector('text=Patt-Trick'); await p.click2('b7g7'); await p.waitForSelector('text=patt, also remis'); await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForSelector('text=Halte mit Schwarz'); await p.board('4k3'); await p.click2('e8e7'); await p.until(async () => (await p.fen()).split(' ')[1] === 'b' && !(await p.fen()).startsWith('4k3'), 'Antwort der Engine'); return p
  },
  async taktik() {
    if (!has('puzzles')) return console.log('  übersprungen: keine Aufgabendatei'), page()
    const p = await page(), d = JSON.parse(readFileSync(new URL('../dist/data/puzzles.json', import.meta.url))), by = new Map(d.puzzles.map((x) => [place(x[1]), x])); await p.open('taktik/fork/leicht'); await p.waitForSelector('text=Finde den besten Zug')
    const solve = async (bad) => {
      let f, q; f = await p.fen(); q = by.get(place(f)); if (!q) { await p.waitForTimeout(100); for (const x of d.puzzles) { const c = new Chess(x[1]), m = x[2].split(' ')[0]; c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); if (place(c.fen()) === place(f)) { q = x; break } } } ok(q, 'Aufgabe unbekannt')
      const c = new Chess(q[1]), ms = q[2].split(' ')
      for (const [i, m] of ms.entries()) { if (i % 2) { await p.board(place(c.fen())); if (bad && i === 1) { const w = c.moves({ verbose: true }).find((x) => x.from + x.to !== m.slice(0, 4) && !x.san.includes('#') && !x.promotion); await p.click2(w.from + w.to); await p.waitForSelector('text=ist nicht die Lösung') } await p.click2(m); if (m[4]) await p.locator('.promo button').nth('qnrb'.indexOf(m[4])).click() } c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }) }
    }
    const so = (n) => p.waitForFunction((n) => document.querySelector('.sofar')?.innerText.startsWith(n + ' von '), n)
    await so(0); await solve(false); await p.waitForSelector('text=Richtig gelöst'); await so(1); ok((await p.locator('.sofar').innerText()).includes('insgesamt 1 von ' + d.puzzles.length.toLocaleString('de-DE')), 'Gesamtzahl'); await p.getByRole('button', { name: 'Nächste Aufgabe' }).click(); await p.waitForTimeout(100); await solve(true); await p.waitForSelector('text=Geschafft, mit Umweg'); await so(2); await p.getByRole('button', { name: 'Nächste Aufgabe' }).click(); await p.waitForSelector('text=Finde den besten Zug'); await p.waitForTimeout(700); await p.getByRole('button', { name: 'Hinweis' }).click(); await p.waitForSelector('.board .hint'); await p.getByRole('button', { name: 'Lösung' }).click(); await p.waitForSelector('text=So geht die Lösung'); await so(2)
    await p.waitForTimeout(800); const s = (await stand(p)).puzzles; eq(s.solved, 1, 'gelöst'); eq(s.failed, 2, 'nicht gelöst'); eq(s.done.length, 2, 'einzeln gezählt'); await p.open('taktik'); await p.locator('.podium', { hasText: `2 von ${d.puzzles.length.toLocaleString('de-DE')} gelöst` }).waitFor()
    for (const [r, t] of [['endspiele/lucena', 'Endspielen'], ['meister/unsterbliche', 'Meisterpartien'], ['springer/stufe/1', 'Stufen'], ['taktik/tag', 'Taktikaufgaben']]) { await p.open(r); await p.locator('.sofar', { hasText: t }).waitFor() } return p
  },
  async speichern() {
    const p = await page(false), pick = async (q, n) => { await q.open('design'); await q.getByRole('tab', { name: 'Brett' }).click(); if (n) await q.getByRole('button', { name: n, exact: true }).click() }, on = (q, n) => q.waitForSelector(`.pick[aria-pressed=true][aria-label="${n}"]`)
    await pick(p, 'Nussbaum'); await p.getByRole('tab', { name: 'Anzeige' }).click(); await p.locator('.seg button', { hasText: 'Sf3' }).click(); await p.waitForTimeout(1200); await p.open('einstellungen'); await p.waitForSelector('text=%APPDATA%')
    const q = await page(false); await pick(q); await on(q, 'Nussbaum'); await q.open('einstellungen')
    const [dl] = await Promise.all([q.waitForEvent('download'), q.getByText('Sicherung speichern').click()]), f = await dl.path(); await pick(q, 'Moos'); await on(q, 'Moos'); await q.open('einstellungen'); await q.locator('input[accept=".json"]').setInputFiles(f); await q.locator('dialog').getByRole('button', { name: 'Sicherung laden' }).click(); await q.waitForSelector('text=Sicherung geladen'); await pick(q); await on(q, 'Nussbaum'); return q
  },
  async speicher() {
    // Viele Partien: keine geht verloren, keine liegt doppelt, und auch beschädigte Einträge lassen sich retten.
    const p = await page(), n = 350, seed = { v: 1, savedAt: Date.now() + 1e6, settings: { look: 2 }, games: [...Array(n)].map((_, i) => ({ id: 'g' + i, date: 1.7e12 + i * 1e6, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], result: '1-0', reason: 'aufgabe', color: 'w', level: 'l3', time: '5+0' })) }
    await p.open('start'); await p.waitForTimeout(900); await p.evaluate((x) => { localStorage.rochade = JSON.stringify(x) }, seed); await p.goto('about:blank'); await p.open('partien'); await p.getByText(`${n} gespeichert`).waitFor()
    await p.open('einstellungen'); for (const g of ['45', '30']) { await p.locator('.seg button', { hasText: g + ' Min.' }).click(); await p.waitForTimeout(900) }
    let st = await stand(p); eq(st.games.length, n, 'Partien'); eq(st.pending, 0, 'doppelt gespeicherte Partien'); ok(await p.evaluate(() => localStorage.rochade.length) < 20000, 'Seitenspeicher bleibt klein')
    // Eine gelöschte Partie kommt nicht zurück, auch wenn die App sofort danach endet.
    await p.open('partien'); await p.getByText('Auswählen').click(); await p.locator('[data-game]').first().click(); await p.getByRole('button', { name: 'Löschen' }).click(); await p.locator('dialog').getByRole('button', { name: 'Löschen' }).click(); await p.waitForTimeout(700); await p.reload(); await p.getByText(`${n - 1} gespeichert`).waitFor()
    // Sicherung, löschen, zurückholen, löschen, Sicherung laden.
    await p.open('einstellungen'); const [dl] = await Promise.all([p.waitForEvent('download'), p.getByText('Sicherung speichern').click()]), f = await dl.path(); eq(JSON.parse(readFileSync(f, 'utf8')).games.length, n - 1, 'Partien in der Sicherung')
    const wipe = async () => { await p.getByText('Fortschritt löschen').click(); await p.locator('dialog').getByRole('button', { name: 'Alles löschen' }).click(); await p.waitForSelector('text=Fortschritt gelöscht'); eq((await stand(p)).games.length, 0, 'gelöscht') }
    await wipe(); await p.getByLabel('Früheren Stand laden').selectOption('vor'); await p.locator('dialog').getByRole('button', { name: 'Zurücksetzen' }).click(); await p.waitForSelector('text=Änderung geladen'); eq((await stand(p)).games.length, n - 1, 'zurückgeholt')
    await wipe(); await p.locator('input[accept=".json"]').setInputFiles(f); await p.locator('dialog', { hasText: `${n - 1} Partien` }).getByRole('button', { name: 'Sicherung laden' }).click(); await p.waitForSelector('text=Sicherung geladen'); await p.waitForTimeout(300)
    await p.locator('input[accept=".json"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"games"') }); await p.waitForSelector('text=keine gültige'); eq((await stand(p)).games.length, n - 1, 'defekte Datei ändert nichts')
    // Beide Einträge beschädigt.
    await p.evaluate(async () => { localStorage.rochade = '{"v":1,"sav'; const d = await new Promise((r) => { const o = indexedDB.open('rochade'); o.onsuccess = () => r(o.result) }), t = d.transaction('stand', 'readwrite'); t.objectStore('stand').put('kaputt', 'stand'); await new Promise((r) => { t.oncomplete = r }); d.close() })
    await p.goto('about:blank'); await p.open('partien'); await p.waitForSelector('text=Der letzte Stand war beschädigt'); await p.getByText(`${n - 1} gespeichert`).waitFor(); await p.getByText('Verstanden').click(); eq(await p.getByText('war beschädigt').count(), 0, 'Hinweis bleibt weg')
    // Kein Speicher nimmt etwas an: deutlicher Hinweis statt stillem Verlust.
    await p.open('einstellungen'); await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('voll') }; IDBObjectStore.prototype.put = () => { throw new DOMException('voll', 'QuotaExceededError') } }); await p.locator('.seg button', { hasText: '45 Min.' }).click(); await p.waitForSelector('text=lässt sich gerade nicht speichern'); return p
  },
  async matt() {
    // Eine ganze Partie bis zum Matt. Stockfish spielt in Node für Weiß, die App den Gegner. Danach sind Ergebnis, Wertung und Review auch nach einem Neustart da.
    let cb = () => {}; const sf = createRequire(import.meta.url)('stockfish')('lite-single', (l) => cb(l)), best = (moves) => new Promise((r) => { cb = (l) => { if (l.startsWith('bestmove')) r(l.split(' ')[1]) }; sf.processCommand('position startpos moves ' + moves.join(' ')); sf.processCommand('go depth 9') })
    const p = await page(); await p.open('spielen'); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.locator('.seg button', { hasText: 'Weiß' }).click(); await p.getByText('Partie starten').click()
    // Stockfish kennt den Verlauf und vermeidet so Remis durch Wiederholung.
    const live = () => p.evaluate(() => JSON.parse(localStorage.rochade ?? '{}').live?.moves ?? [])
    for (let i = 0; i < 90; i++) {
      await p.until(async () => (await p.fen()).split(' ')[1] === 'w' || new Chess(await p.fen()).isGameOver(), 'Computerzug').catch(async (e) => { throw new Error(e.message + ': ' + (await p.locator('main').innerText()).slice(0, 200)) }); const f = await p.fen(); if (new Chess(f).isGameOver()) break
      const u = await best(await live()); await p.click2(u); if (u[4]) await p.locator('.promo button').first().click(); await p.until(async () => (await p.fen()) !== f, 'eigener Zug ' + u); if (new Chess(await p.fen()).isGameOver()) break
    }
    const f = await p.fen(); ok(new Chess(f).isCheckmate(), 'kein Matt: ' + f); await p.waitForSelector('text=Du hast gewonnen'); await p.waitForSelector('text=+'); await p.waitForTimeout(500)
    const g = (await stand(p)).games[0], c = new Chess(); for (const m of g.moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); eq(g.result, '1-0', 'Ergebnis'); eq(c.fen(), f, 'gespeicherte Züge')
    await p.goto('about:blank'); await p.open('review/' + g.id); await p.waitForSelector('.acc', { timeout: 60000 }); await p.until(async () => (await stand(p)).games[0].accuracy?.w != null, 'Genauigkeit gespeichert', 60000); await p.open('fortschritt'); return p
  },
  async partieende() {
    // Jede Art von Partieende in der App: Ergebnis, gespeicherte Züge, kein weiterer Computerzug, Neustart, Review.
    const u = (t) => t.split(' '), K = [
      ['wiederholung', '1/2-1/2', { moves: u('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8') }, 'g1f3', 'Remis'],
      ['patt', '1/2-1/2', { fen: '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1' }, 'g5g6', 'Remis'],
      ['material', '1/2-1/2', { fen: '7k/8/8/8/8/8/4rK2/8 w - - 0 1' }, 'f2e2', 'Remis'],
      ['50zuege', '1/2-1/2', { fen: '7k/8/8/8/8/8/R4K2/8 w - - 99 80' }, 'a2a3', 'Remis'],
      ['matt', '0-1', { moves: u('f2f3 e7e5'), level: 'l8' }, 'g2g4', 'Du hast verloren'],
      ['matt', '1-0', { moves: u('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6') }, 'h5f7', 'Du hast gewonnen'],
    ]
    let last; const one = async ([reason, result, live, move, text]) => {
      const p = last = await page(), id = 'ende-' + reason + result.length; await p.addInitScript((l) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), games: [], live: l }) }, { id, moves: [], color: 'w', level: 'l1', base: 300, inc: 0, clock: { w: 200, b: 200 }, mode: 'bot', ...live })
      await p.open('spielen'); await p.click2(move); await p.locator('.result h2', { hasText: text }).first().waitFor({ timeout: 25000 }); const f = await p.fen(); await p.waitForTimeout(1500); eq(await p.fen(), f, reason + ': Zug nach dem Ende')
      const g = (await stand(p)).games.find((x) => x.id === id), c = new Chess(live.fen); for (const m of g.moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); eq(g.reason, reason, 'Grund'); eq(g.result, result, reason + ': Ergebnis'); eq(c.fen(), f, reason + ': Züge')
      await p.locator('dialog').getByRole('button', { name: 'Zurück zum Hauptmenü' }).click(); await p.waitForFunction(() => location.hash === '#/start'); await p.waitForTimeout(500); eq((await stand(p)).live ?? null, null, reason + ': Partie hängt noch')
      await p.goto('about:blank'); await p.open('spielen'); await p.getByText('Partie starten').waitFor(); eq((await stand(p)).games.filter((x) => x.id === id).length, 1, reason + ': doppelt gespeichert')
      await p.open('review/' + id); await p.waitForSelector('.acc', { timeout: 40000 }); await p.locator('.gr').getByText('Züge', { exact: true }).first().click(); if (p.errors.length) throw new Error(reason + ': ' + p.errors.join(' | '))
    }
    const queue = [...K]; await Promise.all([0, 1].map(async () => { for (let x; (x = queue.shift());) await one(x) })); return last
  },
  async rennen() {
    // Dinge, die gleichzeitig passieren: Rückfragen, Neustarts und kaputte Antworten dürfen keinen Zug kosten.
    const seed = (p, l) => p.addInitScript((x) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), games: [], live: x }) }, { id: 'r', moves: [], color: 'w', level: 'l8', base: 300, inc: 0, clock: { w: 300, b: 300 }, mode: 'bot', ...l }), ply = async (p) => { const f = (await p.fen()).split(' '); return (+f[5] - 1) * 2 + (f[1] === 'b' ? 1 : 0) }
    // Der Gegner zieht, während die Frage zum Aufgeben offen ist.
    let p = await page(); await seed(p, {}); await p.open('spielen'); await p.click2('e2e4'); await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.until(async () => await ply(p) === 2, 'Zug bei offener Frage'); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.waitForSelector('text=Du hast verloren'); await p.waitForTimeout(400); eq((await stand(p)).games[0].moves.length, 2, 'Gegenzug fehlt in der gespeicherten Partie')
    // Neustart, während der Gegner rechnet: Er rechnet danach weiter. Mehrmals hintereinander.
    p = await page(); await seed(p, {}); await p.open('spielen'); await p.click2('e2e4'); for (let i = 0; i < 3; i++) { await p.waitForTimeout(250); await p.goto('about:blank'); await p.open('spielen') } await p.until(async () => await ply(p) === 2, 'Zug nach Neustarts', 25000)
    // Weg von der Seite und zurück, während er rechnet.
    const m = new Chess(await p.fen()).moves({ verbose: true })[0]; await p.click2(m.from + m.to); for (let i = 0; i < 4; i++) { await p.locator('.side-list').getByRole('link', { name: i % 2 ? 'Spielen' : 'Taktik', exact: true }).click(); await p.waitForTimeout(150) } if (!await p.locator('.board').count()) await p.open('spielen'); await p.until(async () => await ply(p) === 4, 'Zug nach Seitenwechsel', 25000)
    // Rücknahme, während er rechnet.
    const n = new Chess(await p.fen()).moves({ verbose: true })[0]; await p.click2(n.from + n.to); await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(2500); eq(await ply(p), 4, 'Zug trotz Rücknahme'); await p.click2(n.from + n.to); await p.until(async () => await ply(p) === 6, 'Zug nach Rücknahme', 25000)
    // Stockfish antwortet einmal ohne Zug.
    p = await page(); await p.addInitScript(() => { const W = Worker; let first = true; window.Worker = class extends W { postMessage(x, ...r) { if (first && String(x).startsWith('go')) { first = false; window.leer = true; this.onmessage({ data: 'bestmove (none)' }); return } super.postMessage(x, ...r) } } }); await seed(p, { level: 'l4' }); await p.open('spielen'); await p.click2('e2e4'); await p.until(async () => await ply(p) === 2, 'Zug nach leerer Antwort', 25000); ok(await p.evaluate(() => window.leer), 'Prüfung greift nicht')
    return p
  },
  async pause() {
    // Zeitspiele stehen, solange die App im Hintergrund ist.
    const p = await page(), see = (v) => p.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, v)
    const left = async () => +(await p.locator('.statgrid').innerText()).match(/(\d+) s\b/)[1]
    for (const [r, b] of [['springer/zeit/leicht', 'Lauf starten'], ['koordinaten', 'Lauf starten']]) { await p.open(r); await p.getByRole('button', { name: b }).click(); await p.waitForTimeout(300); const a = await left(); await see('hidden'); await p.waitForTimeout(3500); await see('visible'); await p.waitForTimeout(250); ok(a - await left() <= 1, r + ' lief im Hintergrund weiter'); await p.waitForTimeout(1800); ok(await left() < a, r + ' läuft danach nicht weiter') }
    return p
  },
  async stumm() {
    // Der erste Stockfish antwortet nie. Die App startet ihn neu, und die Partie geht weiter.
    const p = await page(); await p.addInitScript(() => { const W = Worker; let n = 0; window.Worker = class extends W { constructor(...a) { super(...a); this.mute = !n++; window.workers = n } postMessage(m, ...r) { if (this.mute && String(m).startsWith('go')) return; super.postMessage(m, ...r) } } })
    await p.open('spielen'); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.locator('.seg button', { hasText: 'Weiß' }).click(); await p.getByText('Partie starten').click(); await p.click2('a2a3'); await p.until(async () => / w .* 2$/.test(await p.fen()), 'Gegenzug nach Neustart der Engine', 40000); ok(await p.evaluate(() => window.workers) >= 2, 'kein Neustart')
    // Lässt sich Stockfish gar nicht laden, erklärt die App das, und ein neuer Versuch genügt.
    const q = await page(); await q.route('**/engine/*.js', (r) => r.abort()); await q.open('spielen'); await q.locator('.botgrid button', { hasText: 'Mika' }).click(); await q.locator('.seg button', { hasText: 'Weiß' }).click(); await q.getByText('Partie starten').click(); await q.click2('a2a3'); await q.locator('.error').waitFor({ timeout: 40000 }); await q.unroute('**/engine/*.js'); await q.getByRole('button', { name: 'Noch einmal' }).click(); await q.until(async () => / w .* 2$/.test(await q.fen()), 'Gegenzug nach neuem Versuch', 40000); eq(await q.locator('.error').count(), 0, 'Meldung weg'); return p
  },
  async unterbrechung() {
    // Die Uhr steht im Hintergrund, jeder Zug ist sofort gesichert, und eine beendete Partie gilt nicht als laufend.
    const p = await page(), see = (v) => p.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, v), mine = async () => { const t = (await p.locator('.player time').last().textContent()).split(':'); return +t[0] * 60 + +t[1] }
    await p.open('spielen'); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.locator('.seg button', { hasText: 'Weiß' }).click(); await p.getByText('Partie starten').click(); await p.click2('e2e4'); await p.until(async () => / w .* 2$/.test(await p.fen()), 'Gegenzug')
    const a = await mine(); await see('hidden'); await p.waitForTimeout(3500); await see('visible'); await p.waitForTimeout(150); ok(a - await mine() <= 1, 'Uhr lief im Hintergrund weiter')
    const u = new Chess(await p.fen()).moves({ verbose: true }).find((m) => m.piece === 'n'), n = await p.context().newPage(); await p.click2(u.from + u.to); eq(await p.evaluate(() => JSON.parse(localStorage.rochade).live.moves.length) >= 3, true, 'Zug sofort gesichert'); await p.close({ runBeforeUnload: false })
    Object.assign(n, { errors: [] }); await n.route('**/api/state', (r) => r.abort()); await n.goto(BASE + '/#/start'); await n.getByText('Weiterspielen').click(); await n.locator('.board').waitFor(); await n.getByRole('button', { name: 'Aufgeben' }).click(); await n.getByRole('button', { name: 'Partie aufgeben' }).click(); await n.waitForSelector('text=Wertung')
    await n.locator('dialog').getByRole('button', { name: 'Zurück zum Hauptmenü' }).click(); await n.getByText('Schnelle Partie').waitFor(); eq(await n.getByText('Laufende Partie').count(), 0, 'beendete Partie'); await n.goto('about:blank'); await n.goto(BASE + '/#/spielen'); await n.getByText('Partie starten').waitFor()
    // Eine ungespeicherte Analyse ist nach dem Neustart noch da.
    await n.goto(BASE + '/#/analyse/zuege/e2e4,c7c5,g1f3'); await n.locator('.tree, .moves').first().waitFor(); await n.waitForTimeout(400); await n.goto('about:blank'); await n.goto(BASE + '/#/analyse'); await n.getByRole('button', { name: 'Fortsetzen' }).click(); await n.waitForFunction(() => document.querySelector('.board').dataset.fen.startsWith('rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2')); return n
  },
  async geraetespeicher() {
    // Geht der Seitenspeicher verloren oder ist voll, kommt der Stand aus dem Gerätespeicher zurück. Beim Verlassen wird sofort gespeichert.
    const p = await page(); await p.open('einstellungen'); await p.locator('.seg button', { hasText: '45 Min.' }).click()
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }); await p.waitForTimeout(150); eq((await stand(p)).settings.goal, 45, 'sofort gespeichert')
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.seg button.on:has-text("45 Min."), .seg [aria-checked=true]:has-text("45 Min."), .seg [aria-pressed=true]:has-text("45 Min.")')
    await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('voll') } }); await p.locator('.seg button', { hasText: '30 Min.' }).click(); await p.waitForTimeout(900); eq(await p.locator('.save-err').count(), 0, 'Gerätespeicher genügt'); await p.reload(); await p.waitForSelector('.seg [aria-checked=true]:has-text("30 Min."), .seg [aria-pressed=true]:has-text("30 Min.")')
    // Der Tagesstand lässt sich zurückholen.
    await p.waitForSelector('select[aria-label="Früheren Stand laden"]'); await p.getByLabel('Früheren Stand laden').selectOption({ index: 1 }); await p.locator('dialog').getByRole('button', { name: 'Zurücksetzen' }).click(); await p.waitForSelector('text=geladen.'); return p
  },
  async trainer() {
    const p = await page(); await p.open('spielen/trainer'); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.locator('.seg button', { hasText: 'Weiß' }).click(); await p.getByText('Partie starten').click(); await p.click2('f2f3')
    await p.until(async () => /Ungenauigkeit|Fehler|Patzer|Theoriezug/.test(await p.locator('.bubble').innerText()), 'Urteil zu f3'); await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'Antwort')
    await p.waitForSelector('.moves .mv .vi'); await p.getByRole('button', { name: 'Hinweis' }).click(); await p.waitForSelector('.ar.hint'); return p
  },
  async zuzweit() {
    const p = await page(); await p.open('spielen'); await p.locator('.seg button', { hasText: 'Zu zweit' }).click(); await p.getByText('Partie starten').click(); for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) await p.click2(m)
    await p.waitForSelector('text=Schwarz gewinnt'); await p.waitForTimeout(700); const s = await stand(p); eq(s.games[0].mode, 'zwei', 'Modus'); eq(s.ratings.blitz.games, 0, 'zählt nicht für die Wertung'); return p
  },
  async wertung() {
    const p = await page(); await p.open('spielen'); await p.getByText('Partie starten').click(); await p.until(async () => (await p.locator('.gamebar').innerText()).includes('Hinweis'), 'Partie')
    await p.waitForTimeout(300); const flip = (await p.locator('.board .co.file').first().textContent()) === 'h', mine = flip ? 'b' : 'w'
    for (let i = 0; i < 2; i++) { await p.until(async () => (await p.fen()).split(' ')[1] === mine, 'am Zug'); const f = await p.fen(), m = new Chess(f).moves({ verbose: true }).find((x) => x.piece === 'p' && !x.captured); await p.click2(m.from + m.to); await p.until(async () => (await p.fen()) !== f, 'Zug') }
    await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.waitForSelector('text=Wertung'); await p.waitForTimeout(700); const r = (await stand(p)).ratings.blitz; eq(r.games, 1, 'gewertet'); ok(r.value < 800, 'Wertung sinkt'); return p
  },
  async pfade() {
    const p = await page(); await p.open('taktik'); await p.getByRole('button', { name: 'Aufgaben lösen' }).click(); await p.waitForSelector('text=Finde den besten Zug'); await p.getByRole('button', { name: 'Zurück', exact: true }).click(); await p.waitForSelector('.modes')
    const tag = async (x) => { await x.open('taktik/tag'); await x.waitForSelector('text=Finde den besten Zug'); await x.waitForTimeout(1500) }, q = await page(); await Promise.all([tag(p), tag(q)]); const f = await p.fen(); eq(place(await q.fen()), place(f), 'gleiches Tagesrätsel')
    await p.open('lernen'); const g = p.locator('.cat .rowx').nth(2), n = await g.locator('b').innerText(); await g.click(); await p.waitForSelector(`h1:text-is("${n}")`); return p
  },
  async handy() {
    const p = await page(true, { width: 390, height: 800 })
    for (const r of ['start', 'spielen', 'training', 'taktik', 'taktik/sprint', 'taktik/sprint/3', 'taktik/voraus', 'endspiele', 'endspiele/lucena', 'meister', 'meister/unsterbliche', 'meister/unsterbliche/ansehen', 'koordinaten', 'springer', 'springer/stufe/30', 'springer/zeit/schwer', 'blind', 'blind/merken', 'eroeffnungen/karten', 'fehler', 'partien', 'wiederholen', 'eroeffnungen/repertoire', 'taktik/tag', 'lernen', 'lernen/mattbilder', 'eroeffnungen', 'eroeffnungen/alle', 'eroeffnungen/explorer', 'eroeffnungen/kurs/italian-game', 'analyse', 'fortschritt', 'einstellungen', 'design', 'mehr']) {
      await p.open(r); await p.waitForTimeout(350); const o = await p.evaluate(() => [document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth, document.documentElement.scrollHeight - innerHeight]); ok(o[0] <= 0 && o[1] <= 0, r + ' läuft über: ' + o); ok(await p.locator('main h1').first().evaluate((e) => e.clientWidth >= Math.min(e.scrollWidth, 90)), r + ': Titel zerquetscht')
    }
    await p.open('mehr'); for (const n of ['Analyse', 'Partien', 'Fortschritt', 'Design und Töne', 'Einstellungen']) ok(await p.locator('main a', { hasText: n }).count(), n + ' fehlt'); return p
  },
  async sprint() {
    // Zwei richtige und drei falsche Lösungen: Zähler, Rekord, Liste der Fehler, Taktikwertung bleibt.
    const p = await page(), d = JSON.parse(readFileSync(new URL('../dist/data/puzzles.json', import.meta.url))), by = new Map(d.puzzles.map((x) => { const c = new Chess(x[1]), m = x[2].split(' ')[0]; c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return [place(c.fen()), x] }))
    await p.open('taktik/sprint'); await p.getByText('Überleben').click()
    let was; for (const good of [true, true, false, false, false]) {
      let q; await p.until(async () => { q = by.get(place(await p.fen())); return q && q !== was }, 'nächste Aufgabe'); was = q; const c = new Chess(q[1]), ms = q[2].split(' ')
      for (const [i, m] of ms.entries()) { if (i % 2) { await p.board(place(c.fen())); await p.waitForSelector('.board.live'); if (!good) { const w = c.moves({ verbose: true }).find((x) => x.from + x.to !== m.slice(0, 4) && !x.san.includes('#') && !x.promotion); await p.click2(w.from + w.to); break } await p.click2(m); if (m[4]) await p.locator('.promo button').nth('qnrb'.indexOf(m[4])).click() } c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }) }
    }
    await p.waitForSelector('text=Neuer Rekord'); eq(await p.locator('.stat b').first().innerText(), '2', 'gelöst'); eq(await p.locator('.ecard').count(), 3, 'Fehlerliste'); await p.waitForTimeout(700)
    const st = await stand(p); eq(st.runs['sprint-x'].best, 2, 'Rekord'); eq(st.puzzles.rating, 1000, 'Taktikwertung bleibt'); await p.getByText('Noch ein Lauf').click(); await p.waitForSelector('.lives'); return p
  },
  async koordinaten() {
    const p = await page(); await p.open('koordinaten'); await p.locator('.seg button', { hasText: 'Schwarz' }).click(); await p.getByText('Lauf starten').click()
    const tap = async (sq) => { const b = await p.locator('.board').boundingBox(), f = 7 - (sq.charCodeAt(0) - 97), r = +sq[1] - 1; await p.mouse.click(b.x + (f + 0.5) * b.width / 8, b.y + (r + 0.5) * b.height / 8) }, want = () => p.locator('.board').getAttribute('data-target')
    for (let i = 0; i < 6; i++) await tap(await want()); const t = await want(); await tap(t === 'a1' ? 'h8' : 'a1'); eq(await want(), t, 'Feld bleibt nach Fehler'); eq(await p.locator('.stat b').first().innerText(), '6', 'Treffer'); await p.waitForSelector('text=1 daneben')
    await p.waitForSelector('text=Neuer Rekord: 6 Felder', { timeout: 35000 }); await p.waitForTimeout(700); eq((await stand(p)).runs['felder-b'].best, 6, 'gespeichert'); return p
  },
  async meister() {
    // Eine Meisterpartie ganz mitraten: Treffer, eigener Zug mit Bewertung, Hinweis und Auflösen.
    const p = await page(); await p.open('meister'); await p.locator('.ecard', { hasText: 'Matt in elf' }).click(); await p.getByRole('button', { name: 'Anfangen' }).click()
    await p.click2('d3d2'); await p.waitForSelector('text=Dein Zug', { timeout: 20000 }); ok(await p.locator('.note .vtag').count() === 1, 'Der eigene Zug wird bewertet'); await p.getByRole('button', { name: 'Weiter' }).click()
    await p.board('rnb1kb1r/pp3ppp/2p2n2/4q3'); await p.click2('e1c1'); await p.waitForSelector('text=Genau so'); await p.getByRole('button', { name: 'Weiter' }).click()
    await p.board('rnb1kb1r/pp3ppp/2p5/4q3/4n3'); await p.getByRole('button', { name: 'Hinweis' }).click(); await p.getByRole('button', { name: 'Zug zeigen' }).click(); await p.click2('d3d8'); await p.waitForSelector('text=+1'); await p.getByRole('button', { name: 'Weiter' }).click()
    await p.board('rnbk1b1r'); await p.getByRole('button', { name: 'Auflösen' }).click(); await p.waitForSelector('.lead:has-text("Réti spielte")'); await p.getByRole('button', { name: 'Weiter' }).click()
    await p.board('rnb2b1r'); await p.click2('g5d8'); await p.waitForSelector('text=% getroffen'); eq(await p.locator('.stat', { hasText: 'Gleicher Zug' }).locator('b').textContent(), '3/5', 'Treffer')
    await p.waitForTimeout(900); const st = (await stand(p)).masters['reti-tartakower']; eq(st.runs, 1, 'Lauf gespeichert'); ok(st.best >= 46 && st.best <= 60, 'Ergebnis ' + st.best)
    await p.getByRole('button', { name: 'Analysieren' }).click(); await p.waitForSelector('text=Damenopfer zieht'); await p.open('meister/unsterbliche/ansehen'); await p.getByRole('button', { name: 'Abspielen' }).click(); await p.until(async () => (await p.fen()).includes('4P3'), 'Partie läuft'); return p
  },
  async voraus() {
    // Der gesuchte Zug steht für den Test am Brett. Danach bis zum dritten Fehler weiterspielen.
    const p = await page(); await p.open('taktik/voraus'); await p.getByRole('button', { name: 'Lauf starten' }).click(); const goal = () => p.locator('.tap').getAttribute('data-goal'), next = () => p.getByRole('button', { name: /^(Weiter|Zum Ergebnis)$/ }).click()
    const before = await p.fen(); await p.click2(await goal()); await p.waitForSelector('text=Richtig gesehen'); ok(await p.fen() !== before, 'Nach der Antwort zeigt das Brett die Folge'); await p.getByLabel('Zum Anfang').click(); eq(await p.fen(), before, 'Zurück zur Ausgangsstellung'); await next()
    for (let i = 0; i < 3; i++) { const g = await goal(), to = ['a1', 'h8', 'a8'].find((x) => x !== g.slice(2) && x !== g.slice(0, 2)); await p.click2(g.slice(0, 2) + to); await p.waitForSelector('text=Gesucht war'); await next() }
    await p.waitForSelector('text=Neuer Rekord'); await p.waitForTimeout(900); eq((await stand(p)).runs.voraus.best, 1, 'Rekord'); return p
  },
  async studio() {
    // Drohung, Zeichen, Kommentar, Speichern, Öffnen und Weiterspielen aus der Analyse.
    const p = await page(); await p.open('analyse/zuege/e2e4,e7e5,d1h5,b8c6,f1c4'); await p.getByLabel('Drohung zeigen').click(); await p.waitForSelector('.threat:has-text("xf7")', { timeout: 20000 }); await p.keyboard.press('x'); ok(await p.locator('.threat').count() === 0, 'Drohung aus')
    await p.getByRole('button', { name: 'Kommentar', exact: true }).click(); await p.getByLabel('Kommentar zu diesem Zug').fill('Droht Matt auf f7'); await p.locator('.nags button', { hasText: '!?' }).click(); await p.waitForSelector('.tree q:has-text("Droht Matt")')
    await p.click2('d7d6'); await p.getByLabel('Einen Zug zurück').click(); await p.click2('g7g6'); await p.getByRole('button', { name: 'Zur Hauptvariante' }).click(); ok(await p.locator('.tree .var').count() === 1, 'Eine Nebenvariante')
    await p.getByRole('button', { name: 'Speichern', exact: true }).click(); await p.getByLabel('Name').fill('Schäfermatt abwehren'); await p.locator('dialog').getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(900)
    await p.open('start'); await p.keyboard.press('Control+k'); await p.getByLabel('Alles durchsuchen').fill('schäfermatt abw'); await p.keyboard.press('Enter'); await p.waitForSelector('.tree q:has-text("Droht Matt")'); eq(await p.locator('.head p').textContent(), 'Schäfermatt abwehren', 'Name')
    await p.board('r1bqkbnr/pppp1p1p/2n3p1/4p2Q'); await p.getByRole('button', { name: 'Ab hier spielen' }).click(); await p.waitForSelector('text=Eigene Stellung'); await p.getByRole('button', { name: 'Partie starten' }).click(); await p.board('r1bqkbnr/pppp1p1p/2n3p1/4p2Q')
    await p.click2('h5f3'); await p.until(async () => (await p.fen()).includes(' w '), 'Bot antwortet', 25000)
    await p.open('analyse'); await p.getByRole('button', { name: 'Gespeichert' }).click(); await p.getByLabel('Schäfermatt abwehren löschen').click(); await p.getByRole('button', { name: 'Löschen', exact: true }).click(); await p.waitForSelector('text=Noch nichts gespeichert'); return p
  },
  async fortschritt() {
    const p = await page(); await p.open('fortschritt'); await p.locator('.cal-g i').first().waitFor(); ok(await p.locator('.cal-g i').count() >= 176, 'Kalender'); eq(await p.locator('.cal-g i.l0').count(), await p.locator('.cal-g i').count(), 'Ohne Training leer')
    await p.locator('.seg').getByText('Training').click(); await p.waitForSelector('.statgrid >> text=Meisterpartien'); await p.waitForSelector('main .filters >> text=Vorausdenken'); await p.locator('.seg').getByText('Partien').click(); await p.waitForSelector('main a[href="#/spielen"]'); return p
  },
  async praxis() {
    // Der ganze Test: Kurszug, eigener Fehler mit Korrektur, acht Züge bis zum Ergebnis, dann der Zugbaum.
    const p = await page(); await p.open('eroeffnungen/kurs/italian-game'); await p.getByText('Praxistest').click(); await p.waitForSelector('text=Praxistest'); let bad = false
    for (let i = 0; i < 8; i++) {
      await p.waitForSelector('.turn:has-text("Du bist am Zug")', { timeout: 20000 }); const hint = p.getByRole('button', { name: 'Kurszug zeigen' }), f = await p.fen()
      if (!bad && i === 1) { bad = true; await p.click2(blunder(f)) } else if (await hint.isEnabled()) { await hint.click(); await p.waitForSelector('.ar.hint'); await p.click2(italian.get(epd(f))[0].uci) } else { const c = new Chess(f), m = c.moves({ verbose: true })[0]; await p.click2(m.from + m.to) }
      await p.until(async () => (await p.fen()) !== f, 'Zug angenommen', 20000); if (i === 1) await p.waitForSelector('text=Besser ist')
      const next = p.getByRole('button', { name: 'Weiter', exact: true }); await p.waitForTimeout(150); if (await next.count()) await next.click()
    }
    await p.waitForSelector('text=Aus dem Kurs'); ok(await p.locator('.rows .two-c').count() >= 1, 'Fehler aufgelistet'); await p.getByRole('button', { name: 'Zum Kurs' }).click(); await p.getByText('Alles als Zugbaum').click(); await p.waitForSelector('.tree .var'); await p.waitForTimeout(700); eq(Object.keys((await stand(p)).lines).filter((x) => x.startsWith('line:italian-game/')).length > 0, true, 'Kurs gilt als angefangen'); return p
  },
  async endspiele() {
    // Zwei Türme gegen Stockfish bis zum Matt: Leiter mit einem kleinen eigenen Rechner.
    const p = await page(); await p.open('endspiele'); await p.locator('.ecard', { hasText: 'Zwei Türme' }).click(); await p.waitForSelector('text=Ziel: Gewinn')
    const ladder = (f) => {
      const c = new Chess(f), k = c.findPiece({ type: 'k', color: 'b' })[0], kf = k.charCodeAt(0) - 97, kr = +k[1], rooks = c.findPiece({ type: 'r', color: 'w' }), legal = c.moves({ verbose: true }), mate = legal.find((m) => m.san.endsWith('#')); if (mate) return mate
      const near = (q) => Math.max(Math.abs(q.charCodeAt(0) - 97 - kf), Math.abs(+q[1] - kr)) < 2, safe = (m) => !near(m.to), hit = rooks.find(near)
      if (hit) return legal.filter((m) => m.from === hit && m.to[1] === hit[1] && safe(m) && !rooks.some((q) => q[0] === m.to[0])).sort((a, b) => Math.abs(b.to.charCodeAt(0) - 97 - kf) - Math.abs(a.to.charCodeAt(0) - 97 - kf))[0]
      const cut = rooks.find((q) => +q[1] === kr - 1), other = rooks.find((q) => q !== cut) ?? rooks[0], want = cut ? kr : kr - 1
      return legal.find((m) => m.from === other && +m.to[1] === want && safe(m)) ?? legal.find((m) => m.piece === 'r' && m.to[1] === m.from[1] && safe(m)) ?? legal.find(safe)
    }
    for (let i = 0; i < 38; i++) {
      await p.until(async () => (await p.fen()).split(' ')[1] === 'w' || await p.getByText('Geschafft in').count() > 0, 'Antwort'); if (await p.getByText('Geschafft in').count()) break
      const f = await p.fen(), best = ladder(f)
      await p.click2(best.from + best.to); await p.until(async () => (await p.fen()) !== f, 'Zug ' + best.san)
    }
    await p.waitForSelector('text=Geschafft in'); await p.waitForTimeout(700); eq(Object.values((await stand(p)).endgames)[0].wins, 1, 'gespeichert'); await p.locator('.actions .btn.main').click(); await p.waitForSelector('h1:text-is("Dame und König")'); return p
  },
  async archiv() {
    const p = await page(), pgn = (n, w, b, r, d, m) => `[Event "Vereinsabend"]\n[Date "${d}"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${r}"]\n[BlackElo "1500"]\n[TimeControl "600+5"]\n\n${m} ${r}\n`
    await p.open('partien'); await p.getByRole('button', { name: 'PGN importieren' }).click()
    await p.locator('dialog textarea').fill([pgn(1, 'Anna', 'Ben', '1-0', '2024.03.01', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#'), pgn(2, 'Carl', 'Anna', '1/2-1/2', '2024.03.02', '1. d4 d5 2. c4 e6 3. Nc3 Nf6'), pgn(3, 'Eva', 'Fritz', '1-0', '2024.03.03', '1. e4 c5')].join('\n')); await p.getByText('Weiter', { exact: true }).click()
    await p.waitForSelector('text=3 Partien gefunden'); eq(await p.locator('dialog select').inputValue(), 'Anna', 'häufigster Name'); await p.waitForSelector('text=2 Partien werden übernommen, 1 ohne dich'); await p.getByRole('button', { name: 'Übernehmen' }).click(); await p.getByRole('button', { name: 'Fertig' }).click()
    eq(await p.locator('.grow').count(), 2, 'Partien'); eq(await p.locator('.grow b').first().innerText(), 'Carl', 'neueste zuerst'); await p.waitForSelector('.grow:has-text("Damengambit")')
    await p.getByRole('button', { name: 'Siege', exact: true }).click(); eq(await p.locator('.grow').count(), 1, 'Filter'); ok((await p.locator('.grow').innerText()).includes('Ben'), 'Sieg gegen Ben'); await p.getByRole('button', { name: 'Alle', exact: true }).click(); await p.getByLabel('Partien durchsuchen').fill('damengambit'); eq(await p.locator('.grow').count(), 1, 'Suche'); await p.getByLabel('Partien durchsuchen').fill('')
    await p.getByRole('button', { name: 'Alle auswerten' }).click(); await p.until(async () => await p.locator('.acc-s b').count() === 2, 'Auswertung beider Partien', 45000)
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Alle als PGN' }).click()]); const t = readFileSync(await dl.path(), 'utf8'); ok(/Qxf7#/.test(t) && /\[White "Carl"\]/.test(t), 'PGN-Ausgabe')
    await p.getByRole('button', { name: 'Auswählen' }).click(); await p.locator('.grow', { hasText: 'Carl' }).click(); await p.getByRole('button', { name: 'Löschen' }).click(); await p.locator('dialog').getByRole('button', { name: 'Löschen' }).click(); await p.until(async () => await p.locator('.grow').count() === 1, 'gelöscht')
    await p.locator('.grow').click(); await p.waitForSelector('text=gegen Ben'); return p
  },
  async repertoire() {
    const p = await page(); await p.open('eroeffnungen/kurs/evans-gambit'); await p.getByRole('button', { name: 'Ins Repertoire' }).click(); await p.waitForSelector('text=Im Repertoire'); await p.open('eroeffnungen/repertoire'); await p.waitForSelector('.rowx:has-text("Evans-Gambit")')
    // Kurs gegen den Bot ausspielen: Die Partie beginnt in der Variante, zählt nicht und das Review nennt die Abweichung.
    await p.open('eroeffnungen/kurs/evans-gambit'); await p.getByText('Gegen Bot ausspielen').click(); await p.locator('.botgrid button', { hasText: 'Mika' }).click(); await p.getByText('Partie starten').click(); await p.until(async () => +(await p.fen()).split(' ')[5] >= 6, 'Startstellung aus dem Kurs')
    await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'am Zug'); await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.waitForTimeout(700); eq((await stand(p)).ratings.blitz.games, 0, 'ungewertet')
    await p.evaluate(() => { const s = JSON.parse(localStorage.rochade); s.savedAt = Date.now() + 1e6; s.games = [{ id: 'abw', date: 1, moves: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 c1g5 h7h6'.split(' '), result: '0-1', reason: 'aufgabe', color: 'w', level: 'l3', time: '5+0' }]; localStorage.rochade = JSON.stringify(s) })
    await p.goto('about:blank'); await p.open('review/abw/eroeffnung'); await p.waitForSelector('text=Dein Repertoire', { timeout: 40000 }); ok(/b4/.test(await p.locator('.note').innerText()), 'erwarteter Zug fehlt'); return p
  },
  async toene() {
    // Schneidet mit, was wirklich in die Tonausgabe geht: jeder Ton einzeln, jedes Brett, Menü, Lautstärke, Partie.
    const p = await page(); await p.addInitScript(() => { window.played = []; window.gains = []; const st = AudioBufferSourceNode.prototype.start, cr = AudioContext.prototype.createGain; AudioContext.prototype.createGain = function () { const g = cr.call(this); window.gains.push(g); return g }; AudioBufferSourceNode.prototype.start = function (...a) { const d = this.buffer.getChannelData(0); let top = 0, sum = 0; for (let i = 0; i < d.length; i++) { top = Math.max(top, Math.abs(d[i])); sum = (sum * 31 + Math.round(d[i] * 1e4)) | 0 } window.played.push({ top, sum, len: d.length, state: this.context.state }); return st.apply(this, a) } })
    const tab = async (name) => { await p.getByRole('tab', { name }).click(); await p.waitForTimeout(120) }, reset = () => p.evaluate(() => { window.played = [] }), got = () => p.evaluate(() => window.played)
    await p.goto('about:blank'); await p.open('design'); await tab('Töne'); const n = await p.locator('.events button').count(); eq(n, 17, 'Tonknöpfe')
    for (const set of ['Mit Filz', 'Schweres Brett', 'Turnierbrett']) {
      await reset(); await p.locator('.tones button', { hasText: set }).click(); await p.until(async () => (await got()).length > 0, 'Hörprobe beim Wechsel'); await p.waitForTimeout(300); await reset()
      for (let i = 0; i < n; i++) await p.locator('.events button').nth(i).click()
      await p.waitForTimeout(100); const g = await got(); eq(g.length, n, set + ': jeder Knopf spielt genau einen Ton'); ok(g.every((x) => x.top > 0.03), set + ': stummer Ton'); eq(new Set(g.map((x) => x.sum)).size, n, set + ': gleiche Töne')
    }
    // Zwanzig Züge: nie zweimal dieselbe Aufnahme hintereinander.
    await reset(); for (let i = 0; i < 20; i++) await p.locator('[data-ton=move]').click(); const m = (await got()).map((x) => x.sum); eq(m.length, 20, 'Zugtöne'); ok(m.every((x, i) => x !== m[i - 1]), 'gleiche Aufnahme hintereinander'); ok(new Set(m).size >= 8, 'zu wenige Fassungen')
    // Lautstärke wirkt schon während des Ziehens.
    const vol = p.locator('.volume input'); await p.locator('[data-ton=win]').click(); await vol.fill('30'); await p.until(async () => Math.abs(await p.evaluate(() => window.gains[0].gain.value) - 0.09) < 0.005, 'Lautstärke wirkt sofort'); await vol.fill('80')
    await p.waitForTimeout(700); eq((await stand(p)).settings.tones, 'holz', 'Klang gespeichert')
    const count = async (f) => { await p.waitForTimeout(200); await reset(); await f(); await p.waitForTimeout(150); return (await got()).length }
    eq(await count(() => p.getByRole('tab', { name: 'Brett' }).click()), 1, 'Menüton'); await tab('Töne'); await p.getByRole('switch', { name: 'Menütöne' }).click(); eq(await count(() => p.getByRole('tab', { name: 'Brett' }).click()), 0, 'Menüton abgeschaltet')
    await tab('Töne'); await p.getByRole('switch', { name: 'Töne abspielen' }).click(); eq(await count(() => p.locator('.events button').first().click()), 1, 'Hörprobe trotz Stummschaltung')
    await p.open('analyse'); eq(await count(() => p.click2('e2e4')), 0, 'stumm im Spiel'); await p.open('design'); await tab('Töne'); await p.getByRole('switch', { name: 'Töne abspielen' }).click(); await p.open('analyse'); eq(await count(() => p.click2('d2d4')), 2, 'Aufnehmen und Zug')
    await p.open('design'); await tab('Töne'); await p.getByRole('switch', { name: 'Aufnehmen hörbar' }).click(); await p.open('analyse'); eq(await count(() => p.click2('g1f3')), 1, 'nur der Zug'); return p
  },
  async zugtoene() {
    // Der richtige Ton zum richtigen Zug, auch wenn der Computer zieht, und nach einer Unterbrechung.
    const T = JSON.parse(readFileSync(new URL('../src/sound/takes.json', import.meta.url))).takes, hook = () => { window.log = []; window.ctxs = []; const A = AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.ctxs.push(this) } }; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.log.push(this.buffer.length); return st.apply(this, a) } }
    const kinds = async (p) => (await p.evaluate(() => window.log)).map((n) => Object.keys(T).filter((k) => T[k].some((x) => x[1] === n))), has = async (p, k) => (await kinds(p)).some((x) => x.includes(k))
    const cases = [['move', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'e2e4'], ['capture', '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5'], ['castle', '4k3/8/8/8/8/8/P7/4K2R w K - 0 1', 'e1g1'], ['check', '4k3/8/8/8/8/8/P7/R3K3 w - - 0 1', 'a1d1', 'd1d8'], ['mate', '7k/6pp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8']]
    const q = await page(); await q.addInitScript(hook); await q.goto('about:blank')
    for (const [k, fen, a] of cases.filter((x) => x[0] !== 'check')) { await q.open('analyse/fen/' + fen); await q.waitForSelector('.board'); await q.evaluate(() => { window.log = [] }); await q.click2(a); await q.until(() => has(q, k), 'Ton ' + k) }
    // Computerzug: schlägt garantiert, weil nur dieser Zug möglich ist.
    const p = await page(); await p.addInitScript(hook); await p.addInitScript((l) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), games: [], live: l }) }, { id: 'ton', moves: [], fen: '6rk/5p1p/7P/8/8/8/6Q1/K7 w - - 0 1', color: 'w', level: 'l2', base: 0, inc: 0, clock: { w: 0, b: 0 }, mode: 'bot' })
    await p.goto('about:blank'); await p.open('spielen'); await p.click2('a1a2'); await p.waitForTimeout(250); await p.evaluate(() => { window.log = [] }); await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'Computerzug', 25000); await p.waitForTimeout(150); ok((await kinds(p)).length >= 1, 'Computerzug stumm'); ok(await has(p, 'move') || await has(p, 'capture') || await has(p, 'check'), 'falscher Ton beim Computerzug')
    // Unterbrechung wie durch einen Anruf.
    await p.evaluate(() => window.ctxs.at(-1).suspend()); await p.until(() => p.evaluate(() => window.ctxs.at(-1).state === 'suspended'), 'Unterbrechung'); await p.evaluate(() => { window.log = [] }); const mv = new Chess(await p.fen()).moves({ verbose: true })[0]; await p.click2(mv.from + mv.to); await p.until(async () => (await p.evaluate(() => window.ctxs.at(-1).state)) === 'running' && (await p.evaluate(() => window.log.length)) > 0, 'Ton nach Unterbrechung')
    // Ein Ladefehler macht nicht dauerhaft stumm.
    const r = await page(); await r.addInitScript(hook); let bad = true; await r.route('**/sounds/holz.wav', (x) => (bad ? x.fulfill({ status: 503, body: '' }) : x.continue())); await r.goto('about:blank'); await r.open('analyse'); await r.click2('e2e4'); await r.waitForTimeout(300); eq(await r.evaluate(() => window.log.length), 0, 'Ladefehler greift nicht'); bad = false; await r.click2('e7e5'); await r.until(() => r.evaluate(() => window.log.length > 0), 'Ton nach Ladefehler'); r.errors.length = 0; return p
  },
  async ausgang() {
    // Eine beendete Partie hält niemanden fest: jeder Ausgang, auf PC und Handy.
    const sizes = [[1366, 768], [390, 844], [320, 568]], seed = (p, l) => p.addInitScript((x) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), games: [], live: x }) }, { id: 'aus', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], color: 'w', level: 'l2', base: 300, inc: 0, clock: { w: 200, b: 200 }, mode: 'bot', ...l })
    const btn = (p, name) => p.locator('dialog').getByRole('button', { name, exact: true }), inside = async (p, b) => { const r = await b.boundingBox(), v = p.viewportSize(); ok(r && r.x >= 0 && r.x + r.width <= v.width && r.y + r.height <= v.height + 1, 'Knopf außerhalb des Bildschirms: ' + JSON.stringify(r)) }
    const lose = { matt: [{ moves: ['f2f3', 'e7e5'], level: 'l8' }, (p) => p.click2('g2g4')], aufgabe: [{}, async (p) => { await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click() }], zeit: [{ clock: { w: 1.2, b: 200 }, base: 60 }, async () => {}] }
    let p; await Promise.all(sizes.map(async ([w, h], i) => {
      for (const [why, [live, act]] of Object.entries(lose)) {
        const x = await page(); if (!i) p = x; await x.setViewportSize({ width: w, height: h }); await seed(x, live); await x.open('spielen'); await act(x)
        await btn(x, 'Zurück zum Hauptmenü').waitFor({ timeout: 25000 }); ok(await x.locator('dialog .result h2', { hasText: 'Du hast verloren' }).count(), why + ': Ergebnis'); const g = (await stand(x)).games; ok(await x.locator('dialog').evaluate((d) => d.scrollHeight <= d.clientHeight + 1), `${w}x${h}: Ergebnis passt nicht ganz auf den Schirm`); eq(g.length, 1, why + ': gespeichert'); eq(g[0].reason, why, 'Grund')
        await btn(x, 'Partie ansehen').click(); await x.waitForTimeout(200); ok(!await x.locator('dialog').count(), 'Fenster noch offen'); if (w < 900) ok(await x.locator('.tabs').isVisible(), why + ': Leiste fehlt nach dem Ende'); await x.keyboard.press('ArrowLeft'); await x.locator('.exits').getByRole('button', { name: 'Zurück zum Hauptmenü' }).click(); await x.waitForFunction(() => location.hash === '#/start'); await x.waitForTimeout(200); eq((await stand(x)).live ?? null, null, why + ': Partie hängt noch')
        await x.open('spielen'); await x.getByText('Partie starten').waitFor(); if (x.errors.length) throw new Error(x.errors[0]); if (x !== p) await x.close()
      }
      // Alle vier Knöpfe direkt aus dem Fenster.
      const x = await page(); await x.setViewportSize({ width: w, height: h }); await seed(x, {}); await x.open('spielen'); const resign = async () => { await x.getByRole('button', { name: 'Aufgeben' }).click(); await x.getByRole('button', { name: 'Partie aufgeben' }).click(); await btn(x, 'Nochmal spielen').waitFor() }
      await resign(); for (const n of ['Partie analysieren', 'Nochmal spielen', 'Partie ansehen', 'Zurück zum Hauptmenü']) { await btn(x, n).scrollIntoViewIfNeeded(); await inside(x, btn(x, n)) }
      await btn(x, 'Nochmal spielen').click(); await x.until(async () => ((await stand(x)).live?.id ?? 'aus') !== 'aus', 'keine neue Partie'); ok(!await x.locator('dialog, .result').count(), 'altes Ergebnis nach Neustart'); const l = (await stand(x)).live; eq(l.color, 'b', 'Farbe gewechselt'); await x.until(async () => (await stand(x)).live.moves.length === 1, 'Lotte zieht in der neuen Partie', 25000)
      const c = new Chess(await x.fen()).moves({ verbose: true })[0]; await x.click2(c.from + c.to); await x.waitForTimeout(300); await resign(); await btn(x, 'Partie analysieren').click(); await x.waitForSelector('.acc', { timeout: 40000 }); eq((await stand(x)).games.length, 2, 'beide Partien im Archiv')
      await x.open('partien'); await x.getByText('Lotte').first().waitFor(); if (x.errors.length) throw new Error(x.errors[0]); await x.close()
    })); return p
  },
  async passt() {
    // Am PC muss das Brett samt Leiste darunter ohne Scrollen ins Fenster passen, und nichts darf seitlich hinausragen.
    const pages = ['analyse', 'taktik/zufall/auto', 'taktik/tag', 'lernen/rettung', 'endspiele/lucena', 'meister/unsterbliche', 'springer/stufe/3', 'einschaetzen', 'eroeffnungen/kurs/italian-game', 'eroeffnungen/kurs/italian-game/gemischt', 'eroeffnungen/explorer', 'eroeffnungen/praxis/italian-game', 'spielen']
    for (const [width, height] of [[1360, 768], [1920, 1080]]) {
      const p = await page(false, { width, height })
      for (const u of pages) {
        await p.open(u); if (u === 'einschaetzen') await p.getByRole('button', { name: /starten/ }).first().click(); await p.waitForSelector('main .board'); await p.waitForTimeout(250)
        const m = await p.evaluate(() => { const b = [...document.querySelectorAll('main .board')].find((x) => x.offsetWidth > 250)?.getBoundingClientRect(), u = document.querySelector('main .under')?.getBoundingClientRect(), M = document.querySelector('main'); return { b: b?.bottom ?? 0, u: u?.bottom ?? 0, w: M.scrollWidth - M.clientWidth } })
        ok(m.b < height - 4 && m.u < height + 2, `${u} ${width}x${height}: Brett endet bei ${Math.round(m.b)}, Leiste bei ${Math.round(m.u)}`); ok(m.w <= 1, `${u} ${width}x${height}: ragt seitlich hinaus`)
      }
      if (p.errors.length) throw new Error(p.errors[0]); if (width === 1920) return p; await p.close()
    }
  },
  async vollbild() {
    // Beim Spielen und Üben am Handy nur Brett und Knöpfe. Hinaus geht es immer, die Wahl bleibt gespeichert, am PC auf Knopfdruck.
    const seed = (p, l) => p.addInitScript((x) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), games: [], live: x }) }, { id: 'v', moves: ['e2e4', 'e7e5'], color: 'w', level: 'l2', base: 300, inc: 0, clock: { w: 200, b: 200 }, mode: 'bot', ...l })
    const fits = async (p, what) => { const v = p.viewportSize(), o = await p.evaluate(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom] }, f = document.querySelector('.vollbild'), seen = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility !== 'hidden' }; return { full: r(f), board: r(f.querySelector('.board')), rest: [...f.querySelectorAll('.player, button:not(.board *)')].filter(seen).map((e) => [e.innerText || e.ariaLabel, r(e)]), tabs: [...document.querySelectorAll('.tabs, .side, .head')].filter(seen).length } })
      eq(o.full.map(Math.round).join(), [0, 0, v.width, v.height].join(), what + ': nicht bildschirmfüllend'); eq(o.tabs, 0, what + ': Menü sichtbar'); for (const [n, [l, t, r, b]] of [['Brett', o.board], ...o.rest]) { ok(l >= -1 && t >= -1 && r <= v.width + 1 && b <= v.height + 1, `${what}: ${n} ragt hinaus`); if (n !== 'Brett') ok(r <= o.board[0] + 1 || l >= o.board[2] - 1 || b <= o.board[1] + 1 || t >= o.board[3] - 1, `${what}: ${n} liegt auf dem Brett`) } return o.board[2] - o.board[0] }
    for (const [w, h] of [[390, 844], [375, 667], [320, 568], [844, 390], [667, 375]]) {
      const p = await page(true, { width: w, height: h }); await seed(p, {}); await p.open('spielen'); await p.locator('.game.vollbild').waitFor(); const size = await fits(p, `Partie ${w}x${h}`); ok(size >= Math.min(w, h) - (h < 600 && w < h ? 20 : 2), `${w}x${h}: Brett nur ${size}`)
      await p.click2('g1f3'); await p.until(async () => (await p.fen()).split(' ')[1] === 'w', 'Gegenzug', 25000)
      if (w === 390) {
        await p.getByRole('button', { name: 'Optionen' }).click(); await p.getByRole('button', { name: 'Remis anbieten' }).click(); await p.locator('.vollbild .bubble', { hasText: 'Remis' }).waitFor(); await fits(p, 'mit Antwort'); await p.locator('.vollbild .bubble').waitFor({ state: 'detached', timeout: 7000 })
        await p.getByRole('button', { name: 'Vollbild verlassen' }).click(); await p.locator('.game:not(.vollbild)').waitFor(); await p.locator('.bubble').waitFor(); await p.waitForTimeout(800); await p.goto('about:blank'); await p.open('spielen'); await p.locator('.board').waitFor(); ok(!await p.locator('.vollbild').count(), 'Wahl nicht gespeichert'); await p.getByRole('button', { name: 'Vollbild', exact: true }).first().click(); await p.locator('.game.vollbild').waitFor()
      }
      await p.getByRole('button', { name: 'Aufgeben' }).click(); await p.getByRole('button', { name: 'Partie aufgeben' }).click(); await p.locator('dialog').getByRole('button', { name: 'Zurück zum Hauptmenü' }).click(); await p.waitForFunction(() => location.hash === '#/start'); ok(!await p.locator('.vollbild').count(), 'Vollbild nach dem Ende')
      await p.open('eroeffnungen/kurs/italian-game'); await p.getByRole('radio', { name: 'Üben' }).click(); await p.locator('.learn.vollbild').waitFor(); await p.waitForSelector('.board.live'); await fits(p, `Üben ${w}x${h}`); await p.click2('a2a3'); await p.locator('.vollbild .talk .lead').waitFor(); await fits(p, `Üben mit Hinweis ${w}x${h}`); await p.getByRole('button', { name: 'Zur Übersicht' }).click(); ok(!await p.locator('.vollbild').count(), 'Übersicht'); await p.locator('.head .back').click(); if (p.errors.length) throw new Error(p.errors[0]); await p.close()
    }
    // Blindschach: Eingabezeile und Ansage bleiben.
    const b = await page(true, { width: 390, height: 844 }); await seed(b, { blind: 3 }); await b.open('spielen'); await b.locator('.game.vollbild .entry').waitFor(); await b.locator('.vollbild .bubble').waitFor(); await fits(b, 'Blindschach')
    // Quer dürfen sich Ansage, Eingabe und Namen nicht überdecken.
    await b.setViewportSize({ width: 844, height: 390 }); await b.waitForTimeout(300); await fits(b, 'Blindschach quer'); const box = await b.locator('.vollbild :is(.player, .bubble, .entry)').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom] }).sort((x, y) => x[0] - y[0])); eq(box.length, 4, 'linke Spalte'); box.slice(1).forEach((x, i) => ok(x[0] >= box[i][1] - 1, 'Blindschach quer: etwas überdeckt sich'))
    const p = await page(); await seed(p, {}); await p.open('spielen'); await p.locator('.board').waitFor(); ok(!await p.locator('.vollbild').count(), 'am PC ungefragt'); await p.getByRole('button', { name: 'Optionen' }).click(); await p.locator('dialog').getByRole('button', { name: 'Vollbild' }).click(); await p.locator('.vollbild').waitFor(); await p.waitForTimeout(400); await fits(p, 'PC'); await p.getByRole('button', { name: 'Vollbild verlassen' }).click(); ok(!await p.locator('.vollbild').count(), 'PC: bleibt'); return p
  },
  async ampel() {
    // Grau neu, rot am Anfang, gelb mittendrin, grün mit Haken. Am Handy wird dabei wirklich gezogen, bis der Kurs geschafft ist.
    const p = await page(true, { width: 390, height: 844 }), card = () => p.locator('.ccard', { hasText: 'Ampelkurs' }), tone = async (t, x) => { await p.open('eroeffnungen'); await p.locator('.ccard').first().waitFor(); const c = await card().getAttribute('class'); eq(c, 'ccard ' + t, 'Ampel'); ok((await card().innerText()).includes(x), `Text „${x}“ fehlt: ${await card().innerText()}`) }
    await p.addInitScript(() => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify({ v: 1, savedAt: Date.now(), custom: ['pgn|w|Ampelkurs\n1. e4 e5 (1... c5 2. Nf3 d6) (1... e6 2. d4 d5) 2. Nf3 Nc6'] }) })
    await tone('neu', 'Noch nicht angefangen'); await card().click(); await p.locator('.cstand').waitFor(); ok(!await p.locator('.vollbild').count(), 'Kursseite sofort im Vollbild'); const n = await p.locator('.line-list button').count(); eq(n, 3, 'Varianten')
    await p.waitForSelector('.board.live'); await p.click2('e2e4'); await p.locator('.learn.vollbild .talk .mascot, .learn.vollbild .talk svg').first().waitFor(); await tone('rot', '0 von 3 geschafft')
    for (let i = 0; i < n; i++) {
      await card().click(); await p.locator('.line-list button').nth(i).click(); await p.locator('.topbar').getByRole('radio', { name: 'Üben' }).click();
      await p.until(async () => (await p.fen()).startsWith('rnbqkbnr/pppppppp/8/8/8/8') , 'Grundstellung'); await p.waitForSelector('.board.live'); await p.click2('e2e4'); await p.until(async () => (await p.fen()).split(' ')[1] === 'w' && (await p.fen()).split(' ')[5] === '2', 'Antwort')
      await p.click2((await p.fen()).startsWith('rnbqkbnr/pppp1ppp/4p3') ? 'd2d4' : 'g1f3'); await p.locator('.talk', { hasText: 'Fehlerfrei gespielt' }).waitFor(); eq(await p.locator('.won').count(), i === n - 1 ? 1 : 0, 'Glückwunsch'); eq(await p.getByRole('button', { name: 'Nächste Variante' }).count(), i === n - 1 ? 0 : 1, 'Weiter-Knopf'); await tone(i === n - 1 ? 'gruen' : 'gelb', i === n - 1 ? 'Geschafft' : `${i + 1} von 3 geschafft`)
    }
    eq(await card().locator('.okay').count(), 1, 'Haken'); await p.waitForTimeout(800); await p.goto('about:blank'); await tone('gruen', 'Geschafft'); return p
  },
  async seiten() {
    // Alle Bereiche mit gefülltem Stand und erreichtem Tagesziel: Menü, Überschrift und Zurück-Knopf bleiben sichtbar, nichts ragt seitlich hinaus.
    const all = ['start', 'spielen', 'training', 'eroeffnungen', 'eroeffnungen/repertoire', 'eroeffnungen/alle', 'eroeffnungen/explorer', 'taktik', 'endspiele', 'lernen', 'meister', 'fehler', 'partien', 'fortschritt', 'design', 'einstellungen', 'analyse', 'pruefung', 'mehr']
    const run = async (w, h, nav) => { const p = await page(true, { width: w, height: h }); await p.addInitScript((x) => { if (location.protocol !== 'about:' && !localStorage.rochade) localStorage.rochade = JSON.stringify(x) }, voll())
      for (const r of all) { await p.open(r); await p.locator('main h1').first().waitFor(); await p.waitForTimeout(150); const o = await p.evaluate((nav) => { const seen = (e) => { const b = e?.getBoundingClientRect(); if (!b?.width || getComputedStyle(e).visibility === 'hidden') return false; const x = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!x && (e.contains(x) || x.contains(e)) }; const m = document.querySelector('main'); return { nav: seen(document.querySelector(nav)), h1: seen(m.querySelector('h1')), wide: m.scrollWidth - m.clientWidth, body: document.documentElement.scrollWidth - innerWidth } }, nav)
        ok(o.nav, `${r} ${w}: Menü verdeckt`); ok(o.h1, `${r} ${w}: Überschrift verdeckt`); ok(o.wide <= 1 && o.body <= 0, `${r} ${w}: ragt ${o.wide || o.body} Punkte hinaus`) }
      return p }
    const [p] = await Promise.all([run(1440, 900, '.side-list a'), run(390, 844, '.tabs a')]); return p
  },
  async figuren() {
    // Jede Auswahl wirkt sofort auf dem Brett, kein Satz und kein Brett sieht aus wie ein anderes, alle Bilder laden wirklich.
    const p = await page(), miss = []; p.on('response', (r) => { if (/pieces|boards/.test(r.url()) && !r.ok()) miss.push(r.url()) }); await p.open('design'); const pick = p.locator('.pick'), src = () => p.locator('.board .pc > i').first().evaluate((e) => e.style.backgroundImage), seen = new Set(), n = await pick.count()
    ok(n >= 19, 'zu wenige Figurensätze'); for (let i = 0; i < n; i++) { await pick.nth(i).click(); eq(await pick.nth(i).getAttribute('aria-pressed'), 'true', 'Auswahl sichtbar'); seen.add(await src()) } eq(seen.size, n, 'Figurensätze auf dem Brett'); eq(await p.locator('.gal[aria-label="3D"] .pick').count(), 4, '3D-Sätze bleiben wählbar')
    await p.getByRole('tab', { name: 'Brett' }).click(); const look = new Set(), b = await pick.count(); for (let i = 0; i < b; i++) { await pick.nth(i).click(); look.add(await p.locator('.board').first().getAttribute('style')) } eq(look.size, b, 'Bretter'); ok(b >= 13, 'zu wenige Bretter'); eq(miss.length, 0, 'fehlende Bilder'); return p
  },
  async tempo() { const p = await page(); const t = Date.now(); await p.open('start'); await p.waitForSelector('.shelf .tile'); const first = Date.now() - t; await p.open('analyse'); await p.waitForSelector('.pv'); const m = await p.evaluate(async () => { const m = await performance.measureUserAgentSpecificMemory?.().catch(() => null); return m ? m.bytes / 1048576 : null }); console.log(`  Start ${first} ms, Speicher ${m?.toFixed(0) ?? '?'} MB`); ok(first < 3000, 'Start zu langsam'); return p },
}
const run = Object.entries(tests).filter(([n]) => !only.length || only.includes(n)), queue = [...run]
await Promise.all([0, 1, 2].map(async () => { for (let t; (t = queue.shift());) { const s = Date.now(), open = []; try { const p = await Promise.race([scope.run(open, t[1]), new Promise((_, r) => setTimeout(() => r(new Error('mehr als 80 s')), 80000))]); if (p.errors.length) throw new Error('Skriptfehler: ' + p.errors[0]); console.log('ok    ', t[0], Date.now() - s, 'ms') } catch (e) { fail.push(t[0]); console.log('FEHLER', t[0], e.message.split('\n').slice(0, 3).join(' | ')) } await Promise.all(open.map((c) => c.close().catch(() => {}))) } }))
await browser.close(); process.exit(fail.length ? 1 : 0)
