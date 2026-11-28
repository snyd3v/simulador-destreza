import { describe, expect, it } from 'vitest'
import { mulberry32, parseSeed, randomSeed, seedForHand } from './rng.ts'

const take = (seed: number, count: number): number[] => {
  const rng = mulberry32(seed)
  return Array.from({ length: count }, () => rng())
}

describe('mulberry32', () => {
  it('produce la misma secuencia con la misma semilla', () => {
    expect(take(42, 20)).toEqual(take(42, 20))
  })

  it('produce secuencias distintas con semillas distintas', () => {
    expect(take(42, 20)).not.toEqual(take(43, 20))
  })

  it('devuelve valores en [0, 1)', () => {
    for (const value of take(7, 10000)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('tiene una media cercana a 0.5', () => {
    const values = take(123, 10000)
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    expect(mean).toBeGreaterThan(0.48)
    expect(mean).toBeLessThan(0.52)
  })
})

describe('seedForHand', () => {
  it('usa la semilla para la izquierda y semilla + 1 para la derecha', () => {
    expect(seedForHand(5, 'left')).toBe(5)
    expect(seedForHand(5, 'right')).toBe(6)
  })

  it('da la vuelta a 32 bits en el límite', () => {
    expect(seedForHand(4294967295, 'right')).toBe(0)
  })
})

describe('randomSeed', () => {
  it('devuelve un entero de 32 bits sin signo', () => {
    for (let i = 0; i < 100; i++) {
      const seed = randomSeed()
      expect(Number.isInteger(seed)).toBe(true)
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThanOrEqual(4294967295)
    }
  })
})

describe('parseSeed', () => {
  it('acepta enteros sin signo de hasta 32 bits', () => {
    expect(parseSeed('0')).toBe(0)
    expect(parseSeed('12345')).toBe(12345)
    expect(parseSeed('4294967295')).toBe(4294967295)
  })

  it('ignora los espacios alrededor', () => {
    expect(parseSeed('  42 ')).toBe(42)
  })

  it('rechaza lo que no es un entero válido', () => {
    for (const text of ['', '   ', 'abc', '-1', '1.5', '1e3', '12a', '4294967296']) {
      expect(parseSeed(text)).toBeNull()
    }
  })
})
