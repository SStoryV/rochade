import takes from './takes.json' with { type: 'json' }

/** Alle Ereignisse, zu denen die App einen Ton spielt. */
export const EVENTS = [
  ['move', 'Zug'], ['lift', 'Aufnehmen'], ['capture', 'Schlagen'], ['castle', 'Rochade'], ['check', 'Schach'], ['mate', 'Schachmatt'], ['promote', 'Umwandlung'], ['start', 'Partiebeginn'], ['win', 'Sieg'], ['lose', 'Niederlage'], ['end', 'Remis und Ende'], ['low', 'Zeit wird knapp'],
  ['good', 'Richtig gelöst'], ['bad', 'Falscher Zug'], ['grossartig', 'Großartiger Zug'], ['brillant', 'Brillanter Zug'], ['tap', 'Menü'],
] as const
export type Knock = (typeof EVENTS)[number][0]
export const TAKES = takes as unknown as { rate: number; total: number; takes: Record<Knock, [number, number][]> }

/** Dieselben Aufnahmen auf drei Brettern. rate: Größe von Figur und Brett, cut: Dämpfung der Höhen in Hertz. */
export const SETS = { holz: { title: 'Turnierbrett', text: 'Klar und trocken, wie aufgenommen', rate: 1, cut: 0 }, filz: { title: 'Mit Filz', text: 'Weicher, die Höhen sind gedämpft', rate: 0.96, cut: 1500 }, schwer: { title: 'Schweres Brett', text: 'Tiefer und voller', rate: 0.8, cut: 4200 } } as const
export type ToneSet = keyof typeof SETS

/** Welcher Ton zu einem Zug gehört. */
export const kindOf = (san: string): Knock => (san.includes('#') ? 'mate' : san.includes('+') ? 'check' : san.includes('=') ? 'promote' : san.includes('x') ? 'capture' : san.startsWith('O-O') ? 'castle' : 'move')

/** Zieht Fassungen reihum in zufälliger Folge, nie zweimal dieselbe hintereinander. */
export function shuffler(random = Math.random) {
  const bag: Partial<Record<Knock, number[]>> = {}, last: Partial<Record<Knock, number>> = {}
  return (k: Knock) => {
    const n = TAKES.takes[k].length; if (!bag[k]?.length) { const b = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } if (n > 1 && b[n - 1] === last[k]) b.reverse(); bag[k] = b }
    return (last[k] = bag[k]!.pop()!)
  }
}

/** Liest die 16-Bit-Mono-Datei selbst. So klingt sie überall gleich, und kein Gerät muss sie erst umwandeln. */
export function samples(file: ArrayBuffer): Float32Array<ArrayBuffer> {
  const v = new DataView(file), text = (i: number) => String.fromCharCode(...new Uint8Array(file, i, 4)); if (file.byteLength < 44 || text(0) !== 'RIFF' || text(8) !== 'WAVE') throw new Error('keine WAV-Datei')
  for (let i = 12; i + 8 <= file.byteLength; i += 8 + v.getUint32(i + 4, true)) if (text(i) === 'data') { const n = v.getUint32(i + 4, true) / 2; if (n !== TAKES.total) throw new Error('Tondatei passt nicht zur App'); const out = new Float32Array(n); for (let k = 0; k < n; k++) out[k] = v.getInt16(i + 8 + k * 2, true) / 32768; return out }
  throw new Error('Tondatei ohne Inhalt')
}
