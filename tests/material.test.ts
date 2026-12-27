import { describe, expect, it } from 'vitest'
import { materialOf } from '../src/chess/material.ts'

describe('Geschlagene Figuren', () => {
  it('ist am Anfang leer', () => { const f = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; expect(materialOf(f, 'w')).toEqual({ taken: [], lead: 0 }); expect(materialOf(f, 'b')).toEqual({ taken: [], lead: 0 }) })
  it('zeigt, was jede Seite genommen hat, und den Vorsprung', () => {
    const f = 'r1bqkb1r/ppp2ppp/2n5/8/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 1'
    expect(materialOf(f, 'w')).toEqual({ taken: ['bP', 'bP', 'bN'], lead: 4 }); expect(materialOf(f, 'b')).toEqual({ taken: ['wP'], lead: -4 })
  })
  it('zählt umgewandelte Bauern nicht als geschlagen', () => {
    const f = 'rnbqkbnr/ppppppp1/8/8/8/8/PPPPPPP1/RNBQKBQR w KQkq - 0 1'
    expect(materialOf(f, 'b')).toEqual({ taken: ['wN'], lead: -6 }); expect(materialOf(f, 'w')).toEqual({ taken: ['bP'], lead: 6 })
  })
})
