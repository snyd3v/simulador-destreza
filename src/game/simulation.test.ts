import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from './config.ts'
import { DIFFICULTIES, createGameConfig } from './difficulty.ts'
import { generatePaths } from './path.ts'
import {
  createSimulation,
  errorsPerMinute,
  exerciseDuration,
  exerciseProgress,
  getExerciseResult,
  getHandResult,
  remainingSeconds,
  stepSimulation,
} from './simulation.ts'
import type { Direction, Hand, PathData } from '../types.ts'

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

describe('duración, tiempo restante y avance', () => {
  it('la duración es el largo del recorrido entre la velocidad vertical', () => {
    expect(exerciseDuration(config)).toBeCloseTo(config.courseLength / config.verticalSpeed, 9)
    expect(exerciseDuration(config)).toBe(50)
  })

  it('al empezar falta toda la duración y el avance es 0', () => {
    const state = newSimulation()
    expect(remainingSeconds(state)).toBe(exerciseDuration(config))
    expect(exerciseProgress(state)).toBe(0)
  })

  it('el tiempo restante baja y el avance sube a medida que pasa el tiempo', () => {
    const state = newSimulation()
    run(state, 10, 0.01)
    expect(remainingSeconds(state)).toBeCloseTo(40, 6)
    expect(exerciseProgress(state)).toBeCloseTo(0.2, 6)
    run(state, 15, 0.01)
    expect(remainingSeconds(state)).toBeCloseTo(25, 6)
    expect(exerciseProgress(state)).toBeCloseTo(0.5, 6)
  })

  it('al terminar el tiempo restante es exactamente 0 y el avance 1', () => {
    const state = newSimulation()
    run(state, exerciseDuration(config) + 1, 1 / 60)
    expect(state.finished).toBe(true)
    expect(remainingSeconds(state)).toBe(0)
    expect(exerciseProgress(state)).toBe(1)
  })

  it('con cualquier nivel, el ejercicio termina justo en la duración elegida', () => {
    for (const difficulty of DIFFICULTIES) {
      for (const durationSeconds of [60, 195]) {
        const levelConfig = createGameConfig({ durationSeconds, difficulty })
        const state = createSimulation(generatePaths(7, levelConfig), levelConfig)
        expect(exerciseDuration(levelConfig)).toBeCloseTo(durationSeconds, 9)

        // Un segundo antes del final: aún falta ese segundo y no ha terminado.
        run(state, durationSeconds - 1, 1 / 60)
        expect(state.finished).toBe(false)
        expect(remainingSeconds(state)).toBeCloseTo(1, 4)

        run(state, 2, 1 / 60)
        expect(state.finished).toBe(true)
        expect(state.elapsed).toBeCloseTo(durationSeconds, 4)
        expect(remainingSeconds(state)).toBe(0)
      }
    }
  })
})

// Camino recto en x = 150 y ancho 90: con radio 10 la bolita sale cuando |x − 150| > 35.
// A 200 px/s y dt = 0.01 la bolita avanza 2 px por paso, así que nunca cae justo en el borde.
const straight = (hand: Hand, length = config.courseLength): PathData => ({
  hand,
  seed: 0,
  points: [],
  width: config.pathWidth,
  length,
  centroX: () => 150,
})

const newStraight = (length?: number) =>
  createSimulation({ left: straight('left', length), right: straight('right', length) }, config)

// Da `count` pasos de 0.01 s con una dirección para la mano izquierda.
function stepLeft(state: ReturnType<typeof newStraight>, direction: Direction, count: number): void {
  for (let i = 0; i < count; i++) stepSimulation(state, { left: direction, right: 0 }, 0.01)
}

describe('detección de errores', () => {
  it('no hay errores mientras la bolita sigue dentro del camino', () => {
    const state = newStraight()
    stepLeft(state, 1, 17) // dx = 34: dentro
    expect(state.balls.left.outside).toBe(false)
    expect(state.balls.left.errors).toBe(0)
    expect(state.balls.left.timeOutside).toBe(0)
  })

  it('cuenta un error al salir del camino', () => {
    const state = newStraight()
    stepLeft(state, 1, 18) // dx = 36: fuera
    expect(state.balls.left.outside).toBe(true)
    expect(state.balls.left.errors).toBe(1)
  })

  it('un tramo continuo fuera del camino cuenta como un solo error', () => {
    const state = newStraight()
    stepLeft(state, 1, 100)
    expect(state.balls.left.errors).toBe(1)
  })

  it('también cuenta salidas por el lado izquierdo', () => {
    const state = newStraight()
    stepLeft(state, -1, 18)
    expect(state.balls.left.errors).toBe(1)
  })

  it('rozar el borde no repite el error hasta volver dentro con margen', () => {
    const state = newStraight()
    stepLeft(state, 1, 18) // dx = 36: fuera, error 1
    stepLeft(state, -1, 1) // dx = 34: dentro, pero a menos de 2 px del borde
    expect(state.balls.left.outside).toBe(false)
    stepLeft(state, 1, 1) // dx = 36: fuera otra vez, sin error nuevo
    expect(state.balls.left.errors).toBe(1)
  })

  it('cuenta otro error tras volver dentro con el margen de reentrada', () => {
    const state = newStraight()
    stepLeft(state, 1, 18) // error 1
    stepLeft(state, -1, 3) // dx = 30: dentro con más de 2 px de margen
    stepLeft(state, 1, 3) // dx = 36: fuera de nuevo
    expect(state.balls.left.errors).toBe(2)
  })

  it('cada mano cuenta sus propios errores', () => {
    const state = newStraight()
    stepLeft(state, 1, 30)
    expect(state.balls.left.errors).toBe(1)
    expect(state.balls.right.errors).toBe(0)
  })

  it('el tiempo fuera solo suma mientras la bolita sobresale', () => {
    const state = newStraight()
    stepLeft(state, 1, 18) // fuera solo en el último paso
    expect(state.balls.left.timeOutside).toBeCloseTo(0.01, 9)
    stepLeft(state, -1, 3) // dentro otra vez
    expect(state.balls.left.timeOutside).toBeCloseTo(0.01, 9)
  })

  it('al llegar a la meta se congelan los errores y el tiempo fuera', () => {
    // La meta izquierda está a 1 s y la derecha a 50 s: la izquierda termina primero.
    const state = createSimulation({ left: straight('left', 120), right: straight('right') }, config)
    stepLeft(state, 1, 120) // empuja hacia fuera hasta llegar
    expect(state.balls.left.finished).toBe(true)
    expect(state.finished).toBe(false)
    const { errors, timeOutside } = state.balls.left
    expect(errors).toBe(1)

    stepLeft(state, -1, 100) // la izquierda ya terminó: nada cambia, aunque vuelva dentro
    expect(state.balls.left.errors).toBe(errors)
    expect(state.balls.left.timeOutside).toBe(timeOutside)
  })

  it('salir del camino no detiene ni reinicia la simulación', () => {
    const state = newStraight()
    stepLeft(state, 1, 100)
    expect(state.balls.left.y).toBeCloseTo(config.verticalSpeed * 1, 6)
    expect(state.elapsed).toBeCloseTo(1, 6)
    expect(state.finished).toBe(false)
  })
})

// Camino recto: con pasos de 0.01 s, la bolita que empuja hacia un lado queda dentro hasta el paso 17
// (dx = 34) y sale en el 18 (dx = 36).
describe('errores nuevos que devuelve stepSimulation', () => {
  const push = (state: ReturnType<typeof newStraight>, left: Direction, right: Direction = 0) =>
    stepSimulation(state, { left, right }, 0.01)

  it('no devuelve nada mientras todo va dentro del camino', () => {
    const state = newStraight()
    for (let i = 0; i < 17; i++) expect(push(state, 1)).toEqual([])
    expect(push(newStraight(), 0)).toEqual([])
  })

  it('devuelve la mano en el paso exacto en que sale del camino', () => {
    const state = newStraight()
    for (let i = 0; i < 17; i++) push(state, 1)
    expect(push(state, 1)).toEqual(['left'])
  })

  it('también avisa de la mano derecha y de las salidas por la izquierda', () => {
    const right = newStraight()
    for (let i = 0; i < 17; i++) push(right, 0, 1)
    expect(push(right, 0, 1)).toEqual(['right'])

    const left = newStraight()
    for (let i = 0; i < 17; i++) push(left, -1)
    expect(push(left, -1)).toEqual(['left'])
  })

  it('un tramo continuo fuera del camino avisa una sola vez', () => {
    const state = newStraight()
    for (let i = 0; i < 17; i++) push(state, 1)
    expect(push(state, 1)).toEqual(['left'])
    for (let i = 0; i < 100; i++) expect(push(state, 1)).toEqual([])
  })

  it('rozar el borde no avisa de nuevo hasta volver dentro con margen', () => {
    const state = newStraight()
    for (let i = 0; i < 18; i++) push(state, 1) // sale: aviso
    expect(push(state, -1)).toEqual([]) // dx = 34: dentro, pero a menos de 2 px del borde
    expect(push(state, 1)).toEqual([]) // dx = 36: fuera otra vez, sin aviso
  })

  it('avisa de nuevo tras volver dentro con el margen de reentrada', () => {
    const state = newStraight()
    for (let i = 0; i < 18; i++) push(state, 1)
    for (let i = 0; i < 3; i++) expect(push(state, -1)).toEqual([]) // dx = 30
    expect(push(state, 1)).toEqual([]) // dx = 32
    expect(push(state, 1)).toEqual([]) // dx = 34
    expect(push(state, 1)).toEqual(['left']) // dx = 36
  })

  it('si las dos manos salen en el mismo paso, avisa de ambas, izquierda primero', () => {
    const state = newStraight()
    for (let i = 0; i < 17; i++) push(state, 1, -1)
    expect(push(state, 1, -1)).toEqual(['left', 'right'])
  })

  it('cada mano avisa por su cuenta cuando salen en pasos distintos', () => {
    const state = newStraight()
    for (let i = 0; i < 17; i++) push(state, 1, 0)
    expect(push(state, 1, 0)).toEqual(['left'])
    for (let i = 0; i < 17; i++) push(state, 1, 1)
    expect(push(state, 1, 1)).toEqual(['right'])
  })

  it('el total de avisos de cada mano coincide con su contador de errores', () => {
    // La izquierda va y viene cada 25 pasos y la derecha cada 30: muchas salidas y entradas.
    const state = newStraight(6000)
    const warned = { left: 0, right: 0 }
    for (let i = 0; i < 1000; i++) {
      const left: Direction = Math.floor(i / 25) % 2 === 0 ? 1 : -1
      const right: Direction = Math.floor(i / 30) % 2 === 0 ? -1 : 1
      for (const hand of push(state, left, right)) warned[hand] += 1
    }
    expect(state.balls.left.errors).toBeGreaterThan(3)
    expect(state.balls.right.errors).toBeGreaterThan(3)
    expect(warned.left).toBe(state.balls.left.errors)
    expect(warned.right).toBe(state.balls.right.errors)
  })

  it('no devuelve nada si el paso se ignora o el ejercicio ya terminó', () => {
    const state = newStraight(120)
    expect(stepSimulation(state, { left: 1, right: 0 }, 0)).toEqual([])
    expect(stepSimulation(state, { left: 1, right: 0 }, -1)).toEqual([])
    expect(stepSimulation(state, { left: 1, right: 0 }, Number.NaN)).toEqual([])

    for (let i = 0; i < 200 && !state.finished; i++) push(state, 1)
    expect(state.finished).toBe(true)
    expect(push(state, 1)).toEqual([])
  })

  it('avisa también si la salida ocurre en el paso en que llega a la meta', () => {
    // La meta (21.5 px) llega durante el paso 18, justo el paso en que la bolita sale del camino.
    const state = newStraight(21.5)
    for (let i = 0; i < 17; i++) expect(push(state, 1)).toEqual([])
    expect(state.balls.left.finished).toBe(false)

    expect(push(state, 1)).toEqual(['left'])
    expect(state.balls.left.finished).toBe(true)
    expect(state.balls.left.errors).toBe(1)
  })
})

describe('getHandResult', () => {
  it('devuelve 100 % dentro si todavía no ha pasado tiempo', () => {
    const result = getHandResult(newStraight(), 'left')
    expect(result).toEqual({
      hand: 'left',
      timeSeconds: 0,
      timeOutsideSeconds: 0,
      errors: 0,
      errorsPerMinute: 0,
      percentInside: 100,
    })
  })

  it('calcula el porcentaje de tiempo dentro del camino', () => {
    const state = newStraight()
    stepLeft(state, 0, 100) // 1 s quieta, dentro
    stepLeft(state, 1, 100) // 1 s empujando: fuera desde el paso 18 (83 pasos fuera)
    const result = getHandResult(state, 'left')
    expect(result.hand).toBe('left')
    expect(result.errors).toBe(1)
    expect(result.timeSeconds).toBeCloseTo(2, 6)
    expect(result.timeOutsideSeconds).toBeCloseTo(0.83, 6)
    expect(result.errorsPerMinute).toBeCloseTo(30, 6) // 1 error en 2 s
    expect(result.percentInside).toBeCloseTo((1 - 0.83 / 2) * 100, 4)
  })

  it('una mano sin errores tiene 100 % dentro', () => {
    const state = newStraight()
    stepLeft(state, 0, 50)
    expect(getHandResult(state, 'right').percentInside).toBe(100)
  })
})

describe('errorsPerMinute', () => {
  it('escala los errores a un minuto', () => {
    expect(errorsPerMinute(3, 60)).toBe(3)
    expect(errorsPerMinute(3, 120)).toBe(1.5)
    expect(errorsPerMinute(1, 30)).toBe(2)
    expect(errorsPerMinute(0, 90)).toBe(0)
  })

  it('es 0 si todavía no ha pasado tiempo', () => {
    expect(errorsPerMinute(5, 0)).toBe(0)
  })
})

describe('getExerciseResult', () => {
  it('reúne semilla, nivel, duración, errores y resultado de cada mano', () => {
    const state = newStraight(120) // la meta está a 1 s
    stepLeft(state, 1, 120) // la izquierda se sale y termina; la derecha va quieta, dentro
    expect(state.finished).toBe(true)

    const result = getExerciseResult(state, 777, 'hard')
    expect(result.seed).toBe(777)
    expect(result.difficulty).toBe('hard')
    expect(result.durationSeconds).toBe(exerciseDuration(config))
    expect(result.timeSeconds).toBeCloseTo(1, 6)
    expect(result.errorsPerMinute).toBeCloseTo(60, 6) // 1 error en 1 s
    expect(result.totalErrors).toBe(1)
    expect(result.hands.left.errors).toBe(1)
    expect(result.hands.left.percentInside).toBeLessThan(100)
    expect(result.hands.right.errors).toBe(0)
    expect(result.hands.right.percentInside).toBe(100)
    expect(result.hands.right.timeSeconds).toBeCloseTo(1, 6)
  })

  it('suma los errores de las dos manos', () => {
    const state = newStraight(240)
    for (let i = 0; i < 240; i++) stepSimulation(state, { left: 1, right: -1 }, 0.01)
    const result = getExerciseResult(state, 1, 'normal')
    expect(result.totalErrors).toBe(2)
    // Por minuto, el total es la suma de lo que hace cada mano.
    expect(result.errorsPerMinute).toBeCloseTo(
      result.hands.left.errorsPerMinute + result.hands.right.errorsPerMinute,
      6,
    )
  })

  it('la duración es la elegida con cada nivel', () => {
    for (const difficulty of DIFFICULTIES) {
      const levelConfig = createGameConfig({ durationSeconds: 90, difficulty })
      const state = createSimulation(generatePaths(3, levelConfig), levelConfig)
      run(state, 91, 1 / 60)
      const result = getExerciseResult(state, 3, difficulty)
      expect(result.difficulty).toBe(difficulty)
      expect(result.durationSeconds).toBeCloseTo(90, 9)
      expect(result.timeSeconds).toBeCloseTo(90, 4)
    }
  })
})
