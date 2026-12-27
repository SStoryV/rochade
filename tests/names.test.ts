import { expect, test } from 'vitest'
import { titleOf } from '../src/chess/course.ts'
import { germanName } from '../src/chess/names.ts'
import eco from '../public/data/eco.json'

test('Kurstitel verlieren nur den Zusatz in Klammern', () => {
  expect(titleOf({ title: 'Italienische Partie (Italian Game)' })).toBe('Italienische Partie'); expect(titleOf({ title: 'London-System' })).toBe('London-System')
})
test('Bekannte Eröffnungen heißen auf Deutsch', () => {
  expect(germanName('Italian Game')).toBe('Italienische Partie'); expect(germanName('Sicilian Defense')).toBe('Sizilianische Verteidigung'); expect(germanName('Queen\'s Gambit Declined')).toBe('Abgelehntes Damengambit')
})
test('Kein Eröffnungsname der Datenbank wird leer oder verliert seine Variante', () => {
  const names = [...new Set(JSON.stringify(eco).match(/"[A-Z][^"]{3,}"/g)!.map((x) => JSON.parse(x) as string))]; expect(names.length).toBeGreaterThan(2000)
  for (const n of names) { const g = germanName(n); expect(g.trim(), n).not.toBe(''); expect(/undefined|NaN|  |,\s*$|:\s*$/.test(g), `${n} wurde ${g}`).toBe(false); expect(g.split(':').length, n).toBe(n.split(':').length) }
})
