import { describe, expect, it } from 'vitest'
import { COMBOS, TEST_KEYS, createKeyTest, isTestKey, type KeyTest } from './keytest.ts'

// Pulsa las teclas dadas a la vez, en ese orden.
function hold(test: KeyTest, ...codes: string[]): void {
  for (const code of codes) test.keyDown(code)
}

const codesOf = (test: KeyTest): string[] => test.snapshot().pressed.map((key) => key.code)
const verifiedIds = (test: KeyTest): string[] =>
  test
    .snapshot()
    .combos.filter((state) => state.verified)
    .map((state) => state.combo.id)

describe('teclas y combinaciones', () => {
  it('son las cuatro teclas del juego, dos por mano', () => {
    expect(TEST_KEYS.map((key) => key.code)).toEqual(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'])
    expect(TEST_KEYS.filter((key) => key.hand === 'left').map((key) => key.label)).toEqual(['A', 'D'])
    expect(TEST_KEYS.filter((key) => key.hand === 'right').map((key) => key.label)).toEqual(['←', '→'])
  })

  it('isTestKey reconoce solo las teclas del juego', () => {
    for (const key of TEST_KEYS) expect(isTestKey(key.code)).toBe(true)
    for (const code of ['KeyW', 'ArrowUp', 'Space', 'ShiftLeft', '']) expect(isTestKey(code)).toBe(false)
  })

  it('hay 4 combinaciones esenciales (una tecla de cada mano) y 5 extra', () => {
    const essential = COMBOS.filter((c) => c.essential)
    expect(essential).toHaveLength(4)
    expect(COMBOS.filter((c) => !c.essential)).toHaveLength(5)
    for (const c of essential) {
      const hands = c.codes.map((code) => TEST_KEYS.find((key) => key.code === code)?.hand)
      expect(c.codes).toHaveLength(2)
      expect(new Set(hands)).toEqual(new Set(['left', 'right']))
    }
  })

  it('las combinaciones no se repiten y solo usan teclas del juego', () => {
    expect(new Set(COMBOS.map((c) => c.id)).size).toBe(COMBOS.length)
    for (const c of COMBOS) for (const code of c.codes) expect(isTestKey(code)).toBe(true)
  })

  it('cada combinación tiene una etiqueta legible', () => {
    expect(COMBOS[0].label).toBe('A + ←')
    expect(COMBOS.at(-1)?.label).toBe('A + D + ← + →')
  })
})

describe('createKeyTest: teclas pulsadas', () => {
  it('empieza sin nada pulsado ni verificado', () => {
    const snap = createKeyTest().snapshot()
    expect(snap.pressed).toEqual([])
    expect(snap.maxSimultaneous).toBe(0)
    expect(snap.combos.every((state) => !state.verified && !state.active)).toBe(true)
  })

  it('marca como pulsadas las teclas que bajan y como sueltas las que suben', () => {
    const test = createKeyTest()
    hold(test, 'KeyD', 'ArrowLeft')
    expect(codesOf(test)).toEqual(['KeyD', 'ArrowLeft'])
    test.keyUp('KeyD')
    expect(codesOf(test)).toEqual(['ArrowLeft'])
  })

  it('devuelve las pulsadas en el orden de las teclas, no en el de pulsación', () => {
    const test = createKeyTest()
    hold(test, 'ArrowRight', 'KeyA')
    expect(codesOf(test)).toEqual(['KeyA', 'ArrowRight'])
  })

  it('la repetición del teclado (keydown repetido) no cuenta como otra tecla', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'KeyA', 'KeyA')
    expect(codesOf(test)).toEqual(['KeyA'])
    expect(test.snapshot().maxSimultaneous).toBe(1)
  })

  it('ignora las teclas que no son del juego', () => {
    const test = createKeyTest()
    hold(test, 'KeyW', 'Space', 'ShiftLeft', 'ArrowUp')
    expect(codesOf(test)).toEqual([])
    expect(test.snapshot().maxSimultaneous).toBe(0)
    expect(test.snapshot().verdict.status).toBe('pending')
  })

  it('soltar una tecla que no estaba pulsada no hace nada', () => {
    const test = createKeyTest()
    test.keyUp('KeyA')
    test.keyUp('KeyQ')
    expect(codesOf(test)).toEqual([])
  })

  it('recuerda el máximo de teclas a la vez aunque luego se suelten', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft', 'KeyD')
    expect(test.snapshot().maxSimultaneous).toBe(3)
    test.releaseAll()
    hold(test, 'KeyA')
    expect(test.snapshot().maxSimultaneous).toBe(3)
  })
})

describe('createKeyTest: combinaciones', () => {
  it('verifica una combinación cuando todas sus teclas están pulsadas a la vez', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    expect(verifiedIds(test)).toEqual(['KeyA+ArrowLeft'])
  })

  it('el orden en que se pulsan las teclas da igual', () => {
    const a = createKeyTest()
    hold(a, 'ArrowRight', 'KeyD')
    const b = createKeyTest()
    hold(b, 'KeyD', 'ArrowRight')
    expect(verifiedIds(a)).toEqual(['KeyD+ArrowRight'])
    expect(verifiedIds(b)).toEqual(['KeyD+ArrowRight'])
  })

  it('pulsar las teclas por separado, sin coincidir, no verifica nada', () => {
    const test = createKeyTest()
    test.keyDown('KeyA')
    test.keyUp('KeyA')
    test.keyDown('ArrowLeft')
    expect(verifiedIds(test)).toEqual([])
  })

  it('lo verificado se conserva al soltar las teclas', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    test.releaseAll()
    expect(verifiedIds(test)).toEqual(['KeyA+ArrowLeft'])
    expect(test.snapshot().combos.some((state) => state.active)).toBe(false)
  })

  it('marca como activa solo la combinación que se mantiene ahora', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    test.keyUp('ArrowLeft')
    const active = test.snapshot().combos.filter((state) => state.active)
    expect(active).toEqual([])
    test.keyDown('ArrowRight')
    expect(test.snapshot().combos.filter((state) => state.active).map((s) => s.combo.id)).toEqual([
      'KeyA+ArrowRight',
    ])
  })

  it('con cuatro teclas a la vez se verifican todas las combinaciones', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')
    expect(verifiedIds(test)).toHaveLength(COMBOS.length)
    expect(test.snapshot().verdict.status).toBe('ok')
    expect(test.snapshot().maxSimultaneous).toBe(4)
  })

})

describe('createKeyTest: veredicto', () => {
  it('antes de pulsar nada está pendiente y faltan las cuatro esenciales', () => {
    const { verdict } = createKeyTest().snapshot()
    expect(verdict.status).toBe('pending')
    expect(verdict.essentialVerified).toBe(0)
    expect(verdict.essentialTotal).toBe(4)
    expect(verdict.extraTotal).toBe(5)
    expect(verdict.missing).toHaveLength(4)
  })

  it('pulsar una sola tecla lo deja en curso', () => {
    const test = createKeyTest()
    test.keyDown('KeyA')
    expect(test.snapshot().verdict.status).toBe('in-progress')
  })

  it('va listando qué esenciales faltan según se consiguen', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    test.releaseAll()
    hold(test, 'KeyD', 'ArrowRight')
    test.releaseAll()
    const { verdict } = test.snapshot()
    expect(verdict.status).toBe('in-progress')
    expect(verdict.essentialVerified).toBe(2)
    expect(verdict.missing.map((c) => c.id)).toEqual(['KeyA+ArrowRight', 'KeyD+ArrowLeft'])
  })

  it('con las cuatro esenciales el teclado sirve para jugar, aunque falten las extra', () => {
    const test = createKeyTest()
    for (const pair of [
      ['KeyA', 'ArrowLeft'],
      ['KeyD', 'ArrowRight'],
      ['KeyA', 'ArrowRight'],
      ['KeyD', 'ArrowLeft'],
    ]) {
      hold(test, ...pair)
      test.releaseAll()
    }
    const { verdict } = test.snapshot()
    expect(verdict.status).toBe('ok')
    expect(verdict.missing).toEqual([])
    expect(verdict.extraVerified).toBe(0)
  })

  it('no baja de «ok» al soltar las teclas', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')
    test.releaseAll()
    expect(test.snapshot().verdict.status).toBe('ok')
  })
})

describe('createKeyTest: soltar y reiniciar', () => {
  it('releaseAll suelta las teclas pero conserva lo verificado y el máximo', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    test.releaseAll()
    const snap = test.snapshot()
    expect(snap.pressed).toEqual([])
    expect(snap.maxSimultaneous).toBe(2)
    expect(verifiedIds(test)).toEqual(['KeyA+ArrowLeft'])
  })

  it('reset lo deja todo como al principio', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')
    test.reset()
    const snap = test.snapshot()
    expect(snap.pressed).toEqual([])
    expect(snap.maxSimultaneous).toBe(0)
    expect(snap.verdict.status).toBe('pending')
    expect(verifiedIds(test)).toEqual([])
  })

  it('las pruebas son independientes entre sí', () => {
    const a = createKeyTest()
    const b = createKeyTest()
    hold(a, 'KeyA', 'ArrowLeft')
    expect(verifiedIds(b)).toEqual([])
  })
})
