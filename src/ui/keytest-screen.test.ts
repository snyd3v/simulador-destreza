import { describe, expect, it } from 'vitest'
import { createKeyTest, type KeyTest } from '../game/keytest.ts'
import { describeVerdict } from './keytest-screen.ts'

const hold = (test: KeyTest, ...codes: string[]): void => {
  for (const code of codes) test.keyDown(code)
}

describe('describeVerdict', () => {
  it('al principio pide pulsar dos teclas a la vez', () => {
    const { title } = describeVerdict(createKeyTest().snapshot().verdict)
    expect(title).toBe('Pulsa dos teclas a la vez')
  })

  it('en curso dice cuántas lleva y cuáles faltan', () => {
    const test = createKeyTest()
    hold(test, 'KeyA', 'ArrowLeft')
    const { title, text } = describeVerdict(test.snapshot().verdict)
    expect(title).toBe('Vas 1 de 4')
    expect(text).toContain('D + →')
    expect(text).toContain('A + →')
    expect(text).toContain('D + ←')
    expect(text).not.toContain('Faltan: A + ←')
  })

  it('no afirma que el teclado bloquee nada, solo explica qué hacer si no se marca', () => {
    const test = createKeyTest()
    test.keyDown('KeyA')
    expect(describeVerdict(test.snapshot().verdict).text).toContain('Si mantienes las dos teclas y no se marca')
  })

  it('con las cuatro esenciales dice que el teclado sirve, y no menciona faltantes', () => {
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
    const { title, text } = describeVerdict(test.snapshot().verdict)
    expect(title).toBe('Tu teclado sirve para jugar')
    expect(text).not.toContain('Faltan')
    expect(text).toContain('opcionales')
  })

  it('cuenta las combinaciones extra conseguidas, o dice que detecta todas', () => {
    const some = createKeyTest()
    for (const pair of [
      ['KeyA', 'ArrowLeft'],
      ['KeyD', 'ArrowRight'],
      ['KeyA', 'ArrowRight'],
      ['KeyD', 'ArrowLeft'],
      ['KeyA', 'KeyD', 'ArrowLeft'],
    ]) {
      hold(some, ...pair)
      some.releaseAll()
    }
    expect(describeVerdict(some.snapshot().verdict).text).toContain('1 de 5')

    const all = createKeyTest()
    hold(all, 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')
    expect(describeVerdict(all.snapshot().verdict).text).toContain('tres y cuatro teclas a la vez')
  })
})
