import { describe, expect, it } from 'vitest'
import { createInput } from './input.ts'

function keyEvent(type: 'keydown' | 'keyup', code: string): Event {
  return Object.assign(new Event(type, { cancelable: true }), { code })
}

function setup() {
  const target = new EventTarget()
  const input = createInput(target)
  const press = (code: string): Event => {
    const event = keyEvent('keydown', code)
    target.dispatchEvent(event)
    return event
  }
  const release = (code: string): Event => {
    const event = keyEvent('keyup', code)
    target.dispatchEvent(event)
    return event
  }
  return { target, input, press, release }
}

describe('createInput', () => {
  it('empieza sin movimiento en ninguna mano', () => {
    const { input } = setup()
    expect(input.direction('left')).toBe(0)
    expect(input.direction('right')).toBe(0)
  })

  it('la mano izquierda usa A (←) y D (→)', () => {
    const { input, press, release } = setup()
    press('KeyA')
    expect(input.direction('left')).toBe(-1)
    release('KeyA')
    press('KeyD')
    expect(input.direction('left')).toBe(1)
    release('KeyD')
    expect(input.direction('left')).toBe(0)
  })

  it('la mano derecha usa las flechas izquierda y derecha', () => {
    const { input, press, release } = setup()
    press('ArrowLeft')
    expect(input.direction('right')).toBe(-1)
    release('ArrowLeft')
    press('ArrowRight')
    expect(input.direction('right')).toBe(1)
  })

  it('las dos manos funcionan a la vez sin interferirse', () => {
    const { input, press } = setup()
    press('KeyA')
    press('ArrowRight')
    expect(input.direction('left')).toBe(-1)
    expect(input.direction('right')).toBe(1)
  })

  it('si una mano pulsa las dos teclas, gana la última pulsada', () => {
    const { input, press, release } = setup()
    press('KeyA')
    press('KeyD')
    expect(input.direction('left')).toBe(1)
    release('KeyD')
    expect(input.direction('left')).toBe(-1)
  })

  it('al volver a pulsar una tecla ya soltada, esa pasa a ganar', () => {
    const { input, press, release } = setup()
    press('ArrowLeft')
    press('ArrowRight')
    expect(input.direction('right')).toBe(1)
    release('ArrowLeft')
    press('ArrowLeft')
    expect(input.direction('right')).toBe(-1)
  })

  it('la repetición del sistema de la tecla ganadora no cambia el resultado', () => {
    const { input, press } = setup()
    press('KeyA')
    press('KeyD')
    press('KeyA') // repetición de A mientras se mantiene pulsada: no es una pulsación nueva
    expect(input.direction('left')).toBe(1)
  })

  it('ignora la tecla que repite el sistema mientras se mantiene pulsada', () => {
    const { input, press, release } = setup()
    press('KeyD')
    press('KeyD')
    press('KeyD')
    release('KeyD')
    expect(input.direction('left')).toBe(0)
  })

  it('usa event.code: otras teclas no mueven nada', () => {
    const { input, press } = setup()
    press('KeyW')
    press('ArrowUp')
    expect(input.direction('left')).toBe(0)
    expect(input.direction('right')).toBe(0)
  })

  it('solo bloquea flechas y espacio cuando está capturando', () => {
    const { input, press } = setup()
    expect(press('ArrowLeft').defaultPrevented).toBe(false)
    expect(press('Space').defaultPrevented).toBe(false)

    input.setCapturing(true)
    expect(press('ArrowLeft').defaultPrevented).toBe(true)
    expect(press('ArrowDown').defaultPrevented).toBe(true)
    expect(press('Space').defaultPrevented).toBe(true)
    expect(press('KeyA').defaultPrevented).toBe(false)
  })

  it('olvida las teclas al perder el foco', () => {
    const { target, input, press } = setup()
    press('KeyA')
    press('ArrowRight')
    target.dispatchEvent(new Event('blur'))
    expect(input.direction('left')).toBe(0)
    expect(input.direction('right')).toBe(0)
  })

  it('clear() olvida las teclas pulsadas', () => {
    const { input, press } = setup()
    press('KeyD')
    input.clear()
    expect(input.direction('left')).toBe(0)
  })

  it('destroy() deja de escuchar el teclado', () => {
    const { input, press } = setup()
    input.destroy()
    press('KeyD')
    expect(input.direction('left')).toBe(0)
  })
})
