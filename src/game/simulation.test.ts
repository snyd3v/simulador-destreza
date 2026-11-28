import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './config.ts'
import { generatePaths } from './path.ts'
import { createSimulation, stepSimulation } from './simulation.ts'
import type { Direction, Hand } from '../types.ts'

const IDLE: Record<Hand, Direction> = { left: 0, right: 0 }
const config = DEFAULT_CONFIG

const newSimulation = (seed = 1) => createSimulation(generatePaths(seed, config), config)

// Avanza `seconds` con pasos de `dt` y las mismas direcciones.
function run(state: ReturnType<typeof newSimulation>, seconds: number, dt: number, dirs = IDLE): void {
  const steps = Math.round(seconds / dt)
  for (let i = 0; i < steps; i++) stepSimulation(state, dirs, dt)
}

describe('createSimulation', () => {
  it('coloca cada bolita en la salida, sobre el centro de su camino', () => {
    const state = newSimulation(5)
    for (const hand of ['left', 'right'] as const) {
      expect(state.balls[hand].y).toBe(0)
      expect(state.balls[hand].x).toBe(state.paths[hand].centroX(0))
      expect(state.balls[hand].finished).toBe(false)
    }
    expect(state.finished).toBe(false)
    expect(state.elapsed).toBe(0)
  })
})

describe('stepSimulation: movimiento', () => {
  it('avanza en vertical a velocidad constante', () => {
    const state = newSimulation()
    run(state, 2, 0.01)
    expect(state.balls.left.y).toBeCloseTo(2 * config.verticalSpeed, 6)
    expect(state.balls.right.y).toBeCloseTo(2 * config.verticalSpeed, 6)
    expect(state.elapsed).toBeCloseTo(2, 6)
  })

  it('mueve en horizontal solo la mano que lo pide', () => {
    const state = newSimulation()
    const startLeft = state.balls.left.x
    const startRight = state.balls.right.x
    stepSimulation(state, { left: 1, right: 0 }, 0.02)
    expect(state.balls.left.x).toBeCloseTo(startLeft + config.horizontalSpeed * 0.02, 6)
    expect(state.balls.right.x).toBe(startRight)
  })

  it('mueve hacia la izquierda con dirección -1', () => {
    const state = newSimulation()
    const start = state.balls.right.x
    stepSimulation(state, { left: 0, right: -1 }, 0.02)
    expect(state.balls.right.x).toBeCloseTo(start - config.horizontalSpeed * 0.02, 6)
  })

  it('no deja salir la bolita del área por ninguno de los lados', () => {
    const state = newSimulation()
    run(state, 5, 0.01, { left: -1, right: 1 })
    expect(state.balls.left.x).toBe(config.ballRadius)
    expect(state.balls.right.x).toBe(config.areaWidth - config.ballRadius)
  })

  it('limita dt a maxFrameDelta (p. ej. al volver de otra pestaña)', () => {
    const state = newSimulation()
    stepSimulation(state, IDLE, 10)
    expect(state.balls.left.y).toBeCloseTo(config.verticalSpeed * config.maxFrameDelta, 6)
    expect(state.elapsed).toBeCloseTo(config.maxFrameDelta, 6)
  })

  it('ignora dt negativo, cero o no finito', () => {
    const state = newSimulation()
    stepSimulation(state, IDLE, 0)
    stepSimulation(state, IDLE, -1)
    stepSimulation(state, IDLE, Number.NaN)
    stepSimulation(state, IDLE, Number.POSITIVE_INFINITY)
    expect(state.balls.left.y).toBe(0)
    expect(state.elapsed).toBe(0)
  })

  it('recorre lo mismo a 60 Hz que a 144 Hz', () => {
    const at60 = newSimulation()
    const at144 = newSimulation()
    run(at60, 12, 1 / 60, { left: 1, right: -1 })
    run(at144, 12, 1 / 144, { left: 1, right: -1 })
    expect(at60.balls.left.y).toBeCloseTo(at144.balls.left.y, 4)
    expect(at60.balls.left.x).toBeCloseTo(at144.balls.left.x, 4)
    expect(at60.balls.right.x).toBeCloseTo(at144.balls.right.x, 4)
  })
})

describe('stepSimulation: meta', () => {
  const goalTime = config.courseLength / config.verticalSpeed

  it('la bolita se detiene en la meta con el tiempo exacto que tardó', () => {
    const state = newSimulation()
    run(state, goalTime + 1, 0.03)
    for (const hand of ['left', 'right'] as const) {
      expect(state.balls[hand].finished).toBe(true)
      expect(state.balls[hand].y).toBe(config.courseLength)
      expect(state.balls[hand].elapsed).toBeCloseTo(goalTime, 6)
    }
    expect(state.finished).toBe(true)
    expect(state.elapsed).toBeCloseTo(goalTime, 6)
  })

  it('una vez en la meta no se mueve más, ni en vertical ni en horizontal', () => {
    const state = newSimulation()
    run(state, goalTime + 1, 0.03)
    const x = state.balls.left.x
    stepSimulation(state, { left: 1, right: 1 }, 0.03)
    expect(state.balls.left.x).toBe(x)
    expect(state.balls.left.y).toBe(config.courseLength)
  })

  it('la que llega primero espera a la otra y el ejercicio sigue', () => {
    // Se acorta solo el camino izquierdo para que llegue antes.
    const paths = generatePaths(2, config)
    const state = createSimulation({ ...paths, left: { ...paths.left, length: 600 } }, config)
    run(state, 5.5, 0.01)

    expect(state.balls.left.finished).toBe(true)
    expect(state.balls.left.elapsed).toBeCloseTo(600 / config.verticalSpeed, 6)
    expect(state.balls.right.finished).toBe(false)
    expect(state.finished).toBe(false)
    expect(state.elapsed).toBeCloseTo(5.5, 6)
  })

  it('la última en llegar marca el tiempo total y termina el ejercicio', () => {
    const paths = generatePaths(2, config)
    const state = createSimulation({ ...paths, left: { ...paths.left, length: 600 } }, config)
    run(state, goalTime + 1, 0.03)
    expect(state.finished).toBe(true)
    expect(state.balls.left.elapsed).toBeCloseTo(5, 6)
    expect(state.balls.right.elapsed).toBeCloseTo(goalTime, 6)
    expect(state.elapsed).toBeCloseTo(goalTime, 6)
  })

  it('el tiempo de llegada no depende de la frecuencia de fotogramas', () => {
    const at60 = newSimulation()
    const at144 = newSimulation()
    run(at60, goalTime + 1, 1 / 60)
    run(at144, goalTime + 1, 1 / 144)
    expect(at60.balls.left.elapsed).toBeCloseTo(goalTime, 6)
    expect(at144.balls.left.elapsed).toBeCloseTo(goalTime, 6)
  })
})
