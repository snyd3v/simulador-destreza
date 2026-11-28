import { describe, expect, it } from 'vitest'
import css from '../ui/styles.css?raw'
import { FALLBACK_PALETTE, PALETTE_VARS, paletteFrom, type Palette } from './palette.ts'

// Texto del bloque de variables de un tema, desde su selector hasta la llave que lo cierra.
function themeBlock(selector: string): string {
  const start = css.indexOf(selector)
  if (start < 0) throw new Error(`No se encontró ${selector} en styles.css`)
  return css.slice(start, css.indexOf('\n}', start))
}

const keys = Object.keys(PALETTE_VARS) as Array<keyof Palette>

describe('paletteFrom', () => {
  it('lee cada color de su variable CSS', () => {
    const values = new Map(keys.map((key, i) => [PALETTE_VARS[key], `#00000${i % 10}`]))
    const palette = paletteFrom((variable) => values.get(variable) ?? '')
    for (const [i, key] of keys.entries()) expect(palette[key]).toBe(`#00000${i % 10}`)
  })

  it('recorta espacios, como los que deja getComputedStyle', () => {
    expect(paletteFrom(() => '  #abcdef ').area).toBe('#abcdef')
  })

  it('usa la paleta de reserva si falta una variable o viene vacía', () => {
    expect(paletteFrom(() => '')).toEqual(FALLBACK_PALETTE)
    const partial = paletteFrom((variable) => (variable === '--canvas-area' ? '#ffffff' : ''))
    expect(partial.area).toBe('#ffffff')
    expect(partial.path).toBe(FALLBACK_PALETTE.path)
  })

  it('no repite variables entre colores', () => {
    expect(new Set(Object.values(PALETTE_VARS)).size).toBe(keys.length)
  })
})

describe('variables de la paleta en styles.css', () => {
  const themes = {
    oscuro: themeBlock(":root[data-theme='dark'] {"),
    claro: themeBlock(":root[data-theme='light'] {"),
  }

  for (const [name, block] of Object.entries(themes)) {
    it(`el tema ${name} define todas las variables`, () => {
      const missing = Object.values(PALETTE_VARS).filter((variable) => !block.includes(`${variable}:`))
      expect(missing).toEqual([])
    })
  }

  it('la paleta de reserva coincide con el tema oscuro', () => {
    const dark = themes.oscuro
    for (const key of keys) {
      const match = new RegExp(`${PALETTE_VARS[key]}:\s*([^;]+);`).exec(dark)
      if (match === null) throw new Error(`Falta ${PALETTE_VARS[key]}`)
      const value = match[1].trim()
      // Las variables que apuntan a otra (var(--color-bg)) no tienen valor propio que comparar.
      if (!value.startsWith('var(')) expect(FALLBACK_PALETTE[key]).toBe(value)
    }
  })
})
