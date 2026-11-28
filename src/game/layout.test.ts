import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './config.ts'
import { BASE_VIEW_HEIGHT, DEFAULT_ZOOM, MIN_VIEW_HEIGHT, MIN_ZOOM, computeLayout } from './layout.ts'

const config = DEFAULT_CONFIG
const BIG = { width: 3840, height: 2160 }
const FULL_HD = { width: 1920, height: 950 } // área útil de una ventana en 1080p

describe('DEFAULT_ZOOM', () => {
  it('es un aumento leve: más grande hace el ejercicio más fácil', () => {
    expect(DEFAULT_ZOOM).toBeGreaterThan(1)
    expect(DEFAULT_ZOOM).toBeLessThanOrEqual(1.5)
  })

  it('cabe sin recortes en una ventana de 1080p y en un portátil', () => {
    for (const viewport of [FULL_HD, { width: 1366, height: 650 }]) {
      const layout = computeLayout(config, DEFAULT_ZOOM, viewport)
      expect(layout.zoom).toBe(DEFAULT_ZOOM)
      expect(layout.width).toBeLessThanOrEqual(viewport.width)
      expect(layout.height).toBeLessThanOrEqual(viewport.height)
    }
  })
})

describe('computeLayout', () => {
  it('a zoom 1 en una ventana grande mantiene el tamaño original', () => {
    const layout = computeLayout(config, 1, BIG)
    expect(layout.zoom).toBe(1)
    expect(layout.viewHeight).toBe(BASE_VIEW_HEIGHT)
    expect(layout.areaWidth).toBe(config.areaWidth)
    expect(layout.width).toBe(688)
    expect(layout.height).toBe(768)
  })

  it('agranda las áreas con el zoom', () => {
    const layout = computeLayout(config, 2, BIG)
    expect(layout.zoom).toBe(2)
    expect(layout.areaWidth).toBe(config.areaWidth * 2)
    expect(layout.width).toBe(48 + 40 + config.areaWidth * 2 * 2)
  })

  it('en 1080p el zoom 2 cabe: reduce el tramo visible para ajustarse al alto', () => {
    const layout = computeLayout(config, 2, FULL_HD)
    expect(layout.zoom).toBe(2)
    expect(layout.width).toBeLessThanOrEqual(FULL_HD.width)
    expect(layout.height).toBeLessThanOrEqual(FULL_HD.height)
    expect(layout.viewHeight).toBeLessThan(BASE_VIEW_HEIGHT * 2)
  })

  it('el zoom 3 cabe a lo ancho en 1080p y no desborda la ventana', () => {
    const layout = computeLayout(config, 3, FULL_HD)
    expect(layout.zoom).toBe(3)
    expect(layout.width).toBeLessThanOrEqual(FULL_HD.width)
    expect(layout.height).toBeLessThanOrEqual(FULL_HD.height)
  })

  it('reduce el zoom si no cabe a lo ancho de la ventana', () => {
    const layout = computeLayout(config, 3, { width: 1366, height: 768 })
    expect(layout.zoom).toBeLessThan(3)
    expect(layout.zoom).toBeGreaterThan(1)
    expect(layout.width).toBeLessThanOrEqual(1366)
  })

  it('no baja del zoom mínimo ni del alto mínimo en ventanas diminutas', () => {
    const layout = computeLayout(config, 1, { width: 200, height: 200 })
    expect(layout.zoom).toBe(MIN_ZOOM)
    expect(layout.viewHeight).toBe(MIN_VIEW_HEIGHT)
  })

  it('el alto visible es un entero', () => {
    const layout = computeLayout(config, 1.5, { width: 1500, height: 837 })
    expect(Number.isInteger(layout.viewHeight)).toBe(true)
  })

  it('el área empieza bajo la cabecera y las etiquetas', () => {
    expect(computeLayout(config, 1, BIG).areaTop).toBe(24 + 32 + 28)
  })
})
