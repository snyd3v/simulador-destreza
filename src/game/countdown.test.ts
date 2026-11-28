import { describe, expect, it } from 'vitest'
import { COUNTDOWN_SECONDS, RESUME_COUNTDOWN_SECONDS, countdownValue } from './countdown.ts'

describe('countdownValue', () => {
  it('cuenta 3, 2, 1 con un segundo cada número', () => {
    expect(countdownValue(0)).toBe(3)
    expect(countdownValue(0.99)).toBe(3)
    expect(countdownValue(1)).toBe(2)
    expect(countdownValue(1.5)).toBe(2)
    expect(countdownValue(2)).toBe(1)
    expect(countdownValue(2.99)).toBe(1)
  })

  it('termina (null) a los 3 segundos', () => {
    expect(COUNTDOWN_SECONDS).toBe(3)
    expect(countdownValue(3)).toBeNull()
    expect(countdownValue(10)).toBeNull()
  })

  it('trata el tiempo negativo como el inicio', () => {
    expect(countdownValue(-1)).toBe(3)
  })

  it('admite una cuenta más corta, para reanudar tras una pausa', () => {
    expect(countdownValue(0, 2)).toBe(2)
    expect(countdownValue(1, 2)).toBe(1)
    expect(countdownValue(2, 2)).toBeNull()
  })
})

describe('RESUME_COUNTDOWN_SECONDS', () => {
  it('es una cuenta válida que empieza en su número más alto', () => {
    expect(RESUME_COUNTDOWN_SECONDS).toBeGreaterThan(0)
    expect(countdownValue(0, RESUME_COUNTDOWN_SECONDS)).toBe(RESUME_COUNTDOWN_SECONDS)
    expect(countdownValue(RESUME_COUNTDOWN_SECONDS, RESUME_COUNTDOWN_SECONDS)).toBeNull()
  })
})
