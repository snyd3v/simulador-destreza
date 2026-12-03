import { describe, expect, it } from 'vitest'
import {
  GUIDED_STEPS,
  TUTORIAL_STEPS,
  bothStatus,
  describeWarmup,
  keysStatus,
  nextStep,
  previousStep,
  stepNumber,
} from './tutorial.ts'

describe('pasos del tutorial', () => {
  it('van de las teclas a las dos manos, el calentamiento y el cierre', () => {
    expect(TUTORIAL_STEPS).toEqual(['keys', 'both', 'warmup', 'done'])
  })

  it('nextStep avanza y se queda en el último', () => {
    expect(nextStep('keys')).toBe('both')
    expect(nextStep('both')).toBe('warmup')
    expect(nextStep('warmup')).toBe('done')
    expect(nextStep('done')).toBe('done')
  })

  it('previousStep retrocede y se queda en el primero', () => {
    expect(previousStep('done')).toBe('warmup')
    expect(previousStep('warmup')).toBe('both')
    expect(previousStep('both')).toBe('keys')
    expect(previousStep('keys')).toBe('keys')
  })

  it('numera los tres pasos guiados y no el cierre', () => {
    expect(GUIDED_STEPS).toBe(3)
    expect(stepNumber('keys')).toBe(1)
    expect(stepNumber('both')).toBe(2)
    expect(stepNumber('warmup')).toBe(3)
    expect(stepNumber('done')).toBeNull()
  })
})

describe('mensajes de progreso', () => {
  it('cuenta las teclas probadas y felicita con las cuatro', () => {
    expect(keysStatus(0)).toBe('Teclas probadas: 0 de 4')
    expect(keysStatus(3)).toBe('Teclas probadas: 3 de 4')
    expect(keysStatus(4)).toContain('Perfecto')
  })

  it('pide una tecla de cada mano hasta conseguir una pareja', () => {
    expect(bothStatus(0)).toBe('Pulsa una tecla de cada mano a la vez.')
    expect(bothStatus(1)).toContain('1 pareja ')
    expect(bothStatus(3)).toContain('3 parejas')
    expect(bothStatus(1)).toContain('Probar teclas')
  })
})

describe('describeWarmup', () => {
  it('sin calentamiento da un mensaje general', () => {
    expect(describeWarmup(undefined)).toContain('menú')
  })

  it('resume errores y porcentaje, en singular y plural', () => {
    expect(describeWarmup({ errors: 0, percentInside: 100 })).toContain('Sin ningún error')
    expect(describeWarmup({ errors: 1, percentInside: 80 })).toContain('Con 1 error y')
    expect(describeWarmup({ errors: 4, percentInside: 62.4 })).toContain('Con 4 errores')
    expect(describeWarmup({ errors: 4, percentInside: 62.4 })).toContain('62 %')
  })

  it('aclara que no cuenta como ejercicio', () => {
    expect(describeWarmup({ errors: 2, percentInside: 90 })).toContain('no cuenta como ejercicio')
  })
})
