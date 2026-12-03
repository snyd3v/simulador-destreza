import { describe, expect, it } from 'vitest'
import type { Difficulty } from '../types.ts'
import { DEFAULT_CONFIG } from './config.ts'
import {
  DEFAULT_DURATION,
  DIFFICULTIES,
  DIFFICULTY_PRESETS,
  DURATION_STEP,
  MAX_DURATION,
  MIN_DURATION,
  WARMUP_SECONDS,
  clampDuration,
  createGameConfig,
  createWarmupConfig,
  parseDifficulty,
} from './difficulty.ts'
import { generatePath, generatePaths, maxPathSlope } from './path.ts'

const SEEDS = Array.from({ length: 20 }, (_, i) => i * 7919)
const DURATIONS = [MIN_DURATION, MAX_DURATION]
const STEP = 1

describe('límites de la duración', () => {
  it('el mínimo es 60 s y el máximo 300 s', () => {
    expect(MIN_DURATION).toBe(60)
    expect(MAX_DURATION).toBe(300)
  })

  it('la duración por defecto es válida', () => {
    expect(clampDuration(DEFAULT_DURATION)).toBe(DEFAULT_DURATION)
  })
})

describe('clampDuration', () => {
  it('sube a 60 s lo que queda por debajo', () => {
    expect(clampDuration(0)).toBe(MIN_DURATION)
    expect(clampDuration(30)).toBe(MIN_DURATION)
    expect(clampDuration(-100)).toBe(MIN_DURATION)
    expect(clampDuration(-Infinity)).toBe(MIN_DURATION)
  })

  it('baja a 300 s lo que queda por encima', () => {
    expect(clampDuration(301)).toBe(MAX_DURATION)
    expect(clampDuration(1000)).toBe(MAX_DURATION)
    expect(clampDuration(Infinity)).toBe(MAX_DURATION)
  })

  it('deja igual los valores válidos, límites incluidos', () => {
    for (let seconds = MIN_DURATION; seconds <= MAX_DURATION; seconds += DURATION_STEP) {
      expect(clampDuration(seconds)).toBe(seconds)
    }
  })

  it('lleva los valores intermedios al múltiplo del paso más cercano', () => {
    expect(clampDuration(100)).toBe(105)
    expect(clampDuration(97)).toBe(90)
    expect(clampDuration(90.4)).toBe(90)
  })

  it('usa la duración por defecto si no es un número', () => {
    expect(clampDuration(NaN)).toBe(DEFAULT_DURATION)
  })
})

describe('parseDifficulty', () => {
  it('acepta los tres niveles', () => {
    for (const difficulty of DIFFICULTIES) expect(parseDifficulty(difficulty)).toBe(difficulty)
  })

  it('devuelve null con cualquier otra cosa', () => {
    for (const value of ['', 'Easy', 'medium', 1, null, undefined, {}]) {
      expect(parseDifficulty(value)).toBeNull()
    }
  })
})

describe('niveles', () => {
  it('«Normal» son los valores de la v0.1', () => {
    expect(DIFFICULTY_PRESETS.normal).toEqual({
      pathWidth: DEFAULT_CONFIG.pathWidth,
      verticalSpeed: DEFAULT_CONFIG.verticalSpeed,
      slopeFactor: DEFAULT_CONFIG.slopeFactor,
    })
  })

  it('cada nivel exige más que el anterior', () => {
    const [easy, normal, hard] = DIFFICULTIES.map((difficulty) => DIFFICULTY_PRESETS[difficulty])
    expect(easy.pathWidth).toBeGreaterThan(normal.pathWidth)
    expect(normal.pathWidth).toBeGreaterThan(hard.pathWidth)
    expect(easy.verticalSpeed).toBeLessThan(normal.verticalSpeed)
    expect(normal.verticalSpeed).toBeLessThan(hard.verticalSpeed)
    expect(easy.slopeFactor).toBeLessThan(normal.slopeFactor)
    expect(normal.slopeFactor).toBeLessThan(hard.slopeFactor)
  })

  it('el camino más estrecho sigue siendo mayor que el ancho mínimo', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(DIFFICULTY_PRESETS[difficulty].pathWidth).toBeGreaterThanOrEqual(DEFAULT_CONFIG.minPathWidth)
    }
  })
})

describe('createGameConfig', () => {
  it('el largo del recorrido es la duración por la velocidad vertical', () => {
    for (const difficulty of DIFFICULTIES) {
      for (const durationSeconds of [60, 120, 195, 300]) {
        const config = createGameConfig({ durationSeconds, difficulty })
        expect(config.courseLength).toBe(durationSeconds * DIFFICULTY_PRESETS[difficulty].verticalSpeed)
      }
    }
  })

  it('en «Normal» solo cambia el largo respecto a la configuración por defecto', () => {
    expect(createGameConfig({ durationSeconds: 120, difficulty: 'normal' })).toEqual({
      ...DEFAULT_CONFIG,
      courseLength: 120 * DEFAULT_CONFIG.verticalSpeed,
    })
  })

  it('no cambia la velocidad horizontal ni el resto de parámetros', () => {
    for (const difficulty of DIFFICULTIES) {
      const config = createGameConfig({ durationSeconds: 90, difficulty })
      expect(config.horizontalSpeed).toBe(DEFAULT_CONFIG.horizontalSpeed)
      expect(config.ballRadius).toBe(DEFAULT_CONFIG.ballRadius)
      expect(config.areaWidth).toBe(DEFAULT_CONFIG.areaWidth)
      expect(config.maxFrameDelta).toBe(DEFAULT_CONFIG.maxFrameDelta)
    }
  })

  it('aplica los límites de duración', () => {
    expect(createGameConfig({ durationSeconds: 10, difficulty: 'easy' }).courseLength).toBe(
      MIN_DURATION * DIFFICULTY_PRESETS.easy.verticalSpeed,
    )
    expect(createGameConfig({ durationSeconds: 999, difficulty: 'hard' }).courseLength).toBe(
      MAX_DURATION * DIFFICULTY_PRESETS.hard.verticalSpeed,
    )
  })

  it('no modifica la configuración base', () => {
    const before = { ...DEFAULT_CONFIG }
    createGameConfig({ durationSeconds: 300, difficulty: 'hard' })
    expect(DEFAULT_CONFIG).toEqual(before)
  })

  it('con las mismas opciones y semilla genera los mismos caminos', () => {
    const config = createGameConfig({ durationSeconds: 150, difficulty: 'hard' })
    const a = generatePaths(42, config)
    const b = generatePaths(42, config)
    expect(a.left.points).toEqual(b.left.points)
    expect(a.right.points).toEqual(b.right.points)
  })

  it('con otro nivel, la misma semilla da otro camino', () => {
    const easy = generatePath('left', 42, createGameConfig({ durationSeconds: 60, difficulty: 'easy' }))
    const hard = generatePath('left', 42, createGameConfig({ durationSeconds: 60, difficulty: 'hard' }))
    expect(easy.points).not.toEqual(hard.points)
  })
})

describe('createWarmupConfig', () => {
  const warmup = createWarmupConfig()

  it('dura 20 s, menos que el mínimo de un ejercicio', () => {
    expect(WARMUP_SECONDS).toBe(20)
    expect(WARMUP_SECONDS).toBeLessThan(MIN_DURATION)
    expect(warmup.courseLength).toBe(WARMUP_SECONDS * DIFFICULTY_PRESETS.easy.verticalSpeed)
  })

  it('usa el nivel Fácil y no cambia los controles', () => {
    const easy = createGameConfig({ durationSeconds: MIN_DURATION, difficulty: 'easy' })
    expect({ ...warmup, courseLength: 0 }).toEqual({ ...easy, courseLength: 0 })
    expect(warmup.horizontalSpeed).toBe(DEFAULT_CONFIG.horizontalSpeed)
  })

  it('genera caminos seguibles para muchas semillas', () => {
    const limit = maxPathSlope(warmup)
    for (const seed of SEEDS) {
      for (const path of Object.values(generatePaths(seed, warmup))) {
        expect(path.length).toBe(warmup.courseLength)
        for (let y = 0; y < path.length; y += STEP) {
          const slope = Math.abs(path.centroX(y + STEP) - path.centroX(y)) / STEP
          expect(slope).toBeLessThanOrEqual(limit + 1e-6)
        }
      }
    }
  })

  it('createGameConfig sigue limitando la duración al mínimo', () => {
    expect(createGameConfig({ durationSeconds: WARMUP_SECONDS, difficulty: 'easy' }).courseLength).toBe(
      MIN_DURATION * DIFFICULTY_PRESETS.easy.verticalSpeed,
    )
  })
})

// Que ningún camino sea imposible: en cada nivel y con las duraciones extremas, el camino cabe en
// el área, nunca es más estrecho que el mínimo y no exige más velocidad horizontal de la que hay.
describe.each(DIFFICULTIES)('caminos del nivel %s', (difficulty: Difficulty) => {
  it.each(DURATIONS)('son seguibles con %i s, para muchas semillas', (durationSeconds) => {
    const config = createGameConfig({ durationSeconds, difficulty })
    const limit = maxPathSlope(config)
    let steepest = 0
    let leftmost = Infinity
    let rightmost = -Infinity

    for (const seed of SEEDS) {
      for (const path of Object.values(generatePaths(seed, config))) {
        expect(path.length).toBe(config.courseLength)
        expect(path.width).toBeGreaterThanOrEqual(config.minPathWidth)
        for (let y = 0; y < path.length; y += STEP) {
          const x = path.centroX(y)
          leftmost = Math.min(leftmost, x - path.width / 2)
          rightmost = Math.max(rightmost, x + path.width / 2)
          steepest = Math.max(steepest, Math.abs(path.centroX(y + STEP) - x) / STEP)
        }
      }
    }

    expect(steepest).toBeLessThanOrEqual(limit + 1e-6)
    // La bolita se mueve a `horizontalSpeed`: el camino nunca puede pedir más que eso.
    expect(steepest * config.verticalSpeed).toBeLessThanOrEqual(config.horizontalSpeed)
    expect(leftmost).toBeGreaterThanOrEqual(config.edgeMargin - 1e-9)
    expect(rightmost).toBeLessThanOrEqual(config.areaWidth - config.edgeMargin + 1e-9)
  })
})
