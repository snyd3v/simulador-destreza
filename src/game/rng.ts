import type { Hand } from '../types.ts'

// Función que devuelve un número pseudoaleatorio en [0, 1).
export type Rng = () => number

// Generador pseudoaleatorio con semilla (mulberry32). Misma semilla, misma secuencia.
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Semilla de cada mano: la izquierda usa `seed` y la derecha `seed + 1` (con vuelta a 32 bits).
export function seedForHand(seed: number, hand: Hand): number {
  const base = seed >>> 0
  return hand === 'left' ? base : (base + 1) >>> 0
}

// Semilla nueva de 32 bits para cuando el usuario no escribe una.
export function randomSeed(): number {
  return Math.floor(Math.random() * 4294967296)
}
