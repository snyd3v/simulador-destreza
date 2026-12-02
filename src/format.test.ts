import { describe, expect, it } from 'vitest'
import { describeDuration, formatDuration, formatPercent, formatRate, formatTime } from './format.ts'

describe('formatRate', () => {
  it('usa un decimal', () => {
    expect(formatRate(0)).toBe('0.0')
    expect(formatRate(4)).toBe('4.0')
    expect(formatRate(3.456)).toBe('3.5')
  })

  it('trata los valores negativos como cero', () => {
    expect(formatRate(-2)).toBe('0.0')
  })
})

describe('describeDuration', () => {
  it('dice los minutos y los segundos en palabras', () => {
    expect(describeDuration(60)).toBe('1 minuto')
    expect(describeDuration(120)).toBe('2 minutos')
    expect(describeDuration(90)).toBe('1 minuto y 30 segundos')
    expect(describeDuration(135)).toBe('2 minutos y 15 segundos')
    expect(describeDuration(300)).toBe('5 minutos')
  })

  it('usa solo segundos por debajo del minuto', () => {
    expect(describeDuration(45)).toBe('45 segundos')
    expect(describeDuration(1)).toBe('1 segundo')
  })
})

describe('formatDuration', () => {
  it('formatea como m:ss', () => {
    expect(formatDuration(60)).toBe('1:00')
    expect(formatDuration(90)).toBe('1:30')
    expect(formatDuration(120)).toBe('2:00')
    expect(formatDuration(300)).toBe('5:00')
  })

  it('rellena los segundos con un cero', () => {
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(5)).toBe('0:05')
  })

  it('redondea los segundos y trata los negativos como cero', () => {
    expect(formatDuration(89.6)).toBe('1:30')
    expect(formatDuration(-10)).toBe('0:00')
  })
})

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
