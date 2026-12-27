export type Notation = 'figurine' | 'de' | 'en'
const FIG: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' }
const DE: Record<string, string> = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' }

/** Wandelt eine englische SAN-Angabe in die gewünschte Schreibweise um. */
export const fmtSan = (san: string, n: Notation) => n === 'en' ? san : san.replace(/[KQRBN]/g, (c) => (n === 'de' ? DE : FIG)[c])

/** Wandelt alle Züge innerhalb eines Fließtextes um. */
export const fmtText = (text: string, n: Notation) => n === 'en' ? text
  : text.replace(/(?<![A-Za-zÄÖÜäöüß])[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?![a-z0-9])|[a-h]8=[QRBN]/g, (m) => fmtSan(m, n))

export const moveNo = (ply: number) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}`
