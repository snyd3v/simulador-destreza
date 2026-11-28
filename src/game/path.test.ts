import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './config.ts'
import { generatePath, generatePaths, maxPathSlope } from './path.ts'

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919)
const STEP = 0.5

describe('generatePath', () => {
  it('con la misma semilla genera el mismo camino', () => {
    const a = generatePaths(1234)
    const b = generatePaths(1234)
    expect(a.left.points).toEqual(b.left.points)
    expect(a.right.points).toEqual(b.right.points)
  })

  it('genera caminos distintos para la mano izquierda y la derecha', () => {
    const { left, right } = generatePaths(1234)
    expect(left.points).not.toEqual(right.points)
  })

  it('genera caminos distintos con semillas distintas', () => {
    expect(generatePath('left', 1).points).not.toEqual(generatePath('left', 2).points)
  })

  it('usa la semilla derivada de cada mano', () => {
    const { left, right } = generatePaths(10)
    expect(left.seed).toBe(10)
    expect(right.seed).toBe(11)
  })

  it('cubre todo el recorrido, de y = 0 a la meta', () => {
    const path = generatePath('left', 99)
    expect(path.points[0].y).toBe(0)
    expect(path.points.at(-1)?.y).toBe(DEFAULT_CONFIG.courseLength)
    expect(path.length).toBe(DEFAULT_CONFIG.courseLength)
  })

  it('funciona con un largo que no es múltiplo del espaciado', () => {
    const path = generatePath('left', 3, { ...DEFAULT_CONFIG, courseLength: 6050 })
    expect(path.points.at(-1)?.y).toBe(6050)
    expect(Number.isFinite(path.centroX(6049))).toBe(true)
  })

  it('usa al menos el ancho mínimo', () => {
    const path = generatePath('left', 3, { ...DEFAULT_CONFIG, pathWidth: 10 })
    expect(path.width).toBe(DEFAULT_CONFIG.minPathWidth)
  })

  it('falla si el área es demasiado estrecha para el camino', () => {
    expect(() => generatePath('left', 3, { ...DEFAULT_CONFIG, areaWidth: 100 })).toThrow()
  })
})

describe('centroX', () => {
  it('pasa por los puntos de control', () => {
    const path = generatePath('right', 5)
    for (const point of path.points) {
      expect(path.centroX(point.y)).toBeCloseTo(point.x, 9)
    }
  })

  it('devuelve los valores de los extremos fuera del recorrido', () => {
    const path = generatePath('left', 8)
    expect(path.centroX(-100)).toBe(path.centroX(0))
    expect(path.centroX(path.length + 100)).toBe(path.centroX(path.length))
  })

  it('mantiene el camino dentro del área con margen, para muchas semillas', () => {
    const { areaWidth, edgeMargin } = DEFAULT_CONFIG
    let leftmost = Infinity
    let rightmost = -Infinity
    for (const seed of SEEDS) {
      for (const path of Object.values(generatePaths(seed))) {
        for (let y = 0; y <= path.length; y += STEP) {
          const x = path.centroX(y)
          leftmost = Math.min(leftmost, x - path.width / 2)
          rightmost = Math.max(rightmost, x + path.width / 2)
        }
      }
    }
    expect(leftmost).toBeGreaterThanOrEqual(edgeMargin - 1e-9)
    expect(rightmost).toBeLessThanOrEqual(areaWidth - edgeMargin + 1e-9)
  })

  it('respeta la pendiente máxima en todo el recorrido, para muchas semillas', () => {
    let steepest = 0
    for (const seed of SEEDS) {
      for (const path of Object.values(generatePaths(seed))) {
        for (let y = 0; y < path.length; y += STEP) {
          const slope = Math.abs(path.centroX(y + STEP) - path.centroX(y)) / STEP
          steepest = Math.max(steepest, slope)
        }
      }
    }
    expect(steepest).toBeLessThanOrEqual(maxPathSlope(DEFAULT_CONFIG) + 1e-6)
  })
})

describe('maxPathSlope', () => {
  it('es el factor por la relación de velocidades', () => {
    expect(maxPathSlope(DEFAULT_CONFIG)).toBeCloseTo(0.6 * (200 / 120), 9)
  })
})
