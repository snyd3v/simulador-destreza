import { describe, expect, it } from 'vitest'
import { formatPercent, formatTime } from './format.ts'

describe('formatTime', () => {
  it('formatea como mm:ss.d', () => {
    expect(formatTime(0)).toBe('00:00.0')
    expect(formatTime(5.4)).toBe('00:05.4')
    expect(formatTime(50)).toBe('00:50.0')
    expect(formatTime(83.7)).toBe('01:23.7')
  })

  it('trunca las décimas en lugar de redondear', () => {
    expect(formatTime(59.99)).toBe('00:59.9')
    expect(formatTime(0.09)).toBe('00:00.0')
  })

  it('no se desvía por el error de coma flotante', () => {
    expect(formatTime(0.1 + 0.2)).toBe('00:00.3')
    expect(formatTime(2.3)).toBe('00:02.3')
  })

  it('trata los valores negativos como cero', () => {
    expect(formatTime(-3)).toBe('00:00.0')
  })
})

describe('formatPercent', () => {
  it('usa un decimal y el símbolo %', () => {
    expect(formatPercent(87.5)).toBe('87.5 %')
    expect(formatPercent(100)).toBe('100.0 %')
    expect(formatPercent(0)).toBe('0.0 %')
  })

  it('acota a 0–100', () => {
    expect(formatPercent(120)).toBe('100.0 %')
    expect(formatPercent(-5)).toBe('0.0 %')
  })
})
