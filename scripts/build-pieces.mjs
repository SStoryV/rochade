// Zeichnet den eigenen Figurensatz "Rochade" nach public/pieces/rochade: flach, dunkle Kontur, breiter Sockel, Schatten rechts.
import { mkdirSync, writeFileSync } from 'node:fs'
// Zeichenfläche 100 x 100. Jeder Teil ist ein geschlossener Umriss, spätere liegen über früheren.
const ball = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`
const slab = (l) => `M${l} 81c0-3 2-5 5-5H${95 - l}c3 0 5 2 5 5v7c0 1.700-1.300 3-3 3H${l + 3}c-1.700 0-3-1.300-3-3z`
const P = {
  P: { parts: ['M43 46c0 13-5 20-12 26-5 4-7 9-7 16 0 1.700 1.300 3 3 3h46c1.700 0 3-1.300 3-3 0-7-2-12-7-16-7-6-12-13-12-26z', 'M42 41h16c1 3 3 5 6 7 2 1.500 1 4-1.500 4h-25c-2.500 0-3.500-2.500-1.500-4 3-2 5-4 6-7z', ball(50, 31, 13)] },
  R: { parts: ['M35 38h30c0 15 2 27 6 39H29c4-12 6-24 6-39z', 'M25 17c0-1.700 1.300-3 3-3h7c1 0 2 1 2 2v4h7v-4c0-1 1-2 2-2h8c1 0 2 1 2 2v4h7v-4c0-1 1-2 2-2h7c1.700 0 3 1.300 3 3v13c0 6-4 10-10 10H35c-6 0-10-4-10-10z', slab(20)] },
  B: { parts: [ball(50, 13, 6), 'M50 18c4 3 8 6 11 10L51.500 46l7 3.500L67.500 35c3 5 4.500 10 4.500 16 0 11-5 19-12 26H40c-7-7-12-15-12-26 0-14 9-25 22-33z', slab(22)], shade: { 1: 'M66 30h20v50H54c9-8 12-21 9-36z' } },
  N: { parts: ['M47 9c1.500-1 3 0 3.500 1.500l2 6C70 19 81 35 81 56c0 8-1.500 15-4 21H30c0-12 5-18 14-24 5-3 7-6 7-10-5 4-10 5-15 6-5 1-7 4-10 7-3 2.500-7 2-9.500-.5-3.500-3.500-3.500-8-1-12 3-5 6-8 7.500-14C24.500 22 31 18 40 16z', slab(24)], eye: [35.500, 30.500] },
  Q: { parts: ['M16 32l15.500 19L33 23l10.500 26L50 18l6.500 31L67 23l1.500 28L84 32 73 77H27z', ball(14.500, 30, 5.500), ball(32.500, 20, 5.500), ball(50, 14.500, 5.500), ball(67.500, 20, 5.500), ball(85.500, 30, 5.500), slab(22)], shade: { 0: 'M90 28v52H62c4-10 7-21 9-34z' } },
  K: { parts: ['M46.500 7h7c.8 0 1.500.7 1.500 1.500V14h5.500c.8 0 1.500.7 1.500 1.500v5c0 .8-.7 1.500-1.500 1.500H55v16H45V22h-5.500c-.8 0-1.500-.7-1.500-1.500v-5c0-.8.7-1.500 1.500-1.500H45V8.500c0-.8.7-1.500 1.500-1.500z', 'M50 39c4-7 11-11 20-11 11 0 19 7 19 17 0 13-11 20-17 32H28c-6-12-17-19-17-32 0-10 8-17 19-17 9 0 16 4 20 11z', slab(21)], line: ['M46 67c0-15-5-28-16-28-5.500 0-8.500 3-8.500 7.500C21.500 54 30 59 34 67z', 'M54 67c0-15 5-28 16-28 5.500 0 8.500 3 8.500 7.500C78.500 54 70 59 66 67z'] },
}
const TONE = { w: { fill: '#fafaf9', shade: '#d2d0cc', stroke: '#403d3a' }, b: { fill: '#5d5a57', shade: '#474441', stroke: '#252321' } }
const out = new URL('../public/pieces/rochade/', import.meta.url); mkdirSync(out, { recursive: true })
for (const [c, t] of Object.entries(TONE)) for (const [k, p] of Object.entries(P)) {
  // Der Schatten ist der Rest des Umrisses neben einer nach links geschobenen Kopie.
  const light = (d, i) => {
    if (p.shade?.[i]) return `<path d="${d}" fill="${t.fill}"/><path d="${p.shade[i]}" fill="${t.shade}"/>`
    const by = d.length < 60 ? '-3 -1' : k === 'K' && i === 0 ? '-3 0' : '-8 0'
    return `<path d="${d}" fill="${t.shade}"/><path d="${d}" fill="${t.fill}" transform="translate(${by})"/><path d="${d}" fill="${t.fill}" transform="translate(${by}) translate(-12)"/>`
  }
  const body = p.parts.map((d, i) => `<clipPath id="c${i}"><path d="${d}"/></clipPath><path d="${d}" fill="${t.shade}" stroke="${t.stroke}" stroke-width="5.200"/><g clip-path="url(#c${i})">${light(d, i)}</g>`).join('')
  const line = (p.line ?? []).map((d) => `<path d="${d}" fill="${t.shade}" stroke="${t.stroke}" stroke-width="2.800"/>`).join('')
  const eye = p.eye ? `<ellipse cx="${p.eye[0]}" cy="${p.eye[1]}" rx="3.400" ry="2.700" fill="${t.stroke}" transform="rotate(-28 ${p.eye})"/>` : ''
  writeFileSync(new URL(c + k + '.svg', out), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke-linejoin="round" stroke-linecap="round">${body}${line}${eye}</g></svg>\n`)
}
