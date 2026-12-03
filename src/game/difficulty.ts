import type { Difficulty, ExerciseOptions, GameConfig } from '../types.ts'
import { DEFAULT_CONFIG } from './config.ts'

// Duración del ejercicio, en segundos.
export const MIN_DURATION = 60
export const MAX_DURATION = 300
export const DURATION_STEP = 15
export const DEFAULT_DURATION = 120

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard']
export const DEFAULT_DIFFICULTY: Difficulty = 'normal'

// Lo que cambia entre niveles. La velocidad horizontal no: los controles responden igual en todos.
interface DifficultyPreset {
  readonly pathWidth: number
  readonly verticalSpeed: number
  readonly slopeFactor: number
}

// Valores iniciales, a afinar jugando. «Normal» son los de la v0.1.
export const DIFFICULTY_PRESETS: Readonly<Record<Difficulty, DifficultyPreset>> = {
  easy: { pathWidth: 110, verticalSpeed: 90, slopeFactor: 0.3 },
  normal: { pathWidth: 90, verticalSpeed: 120, slopeFactor: 0.6 },
  hard: { pathWidth: 70, verticalSpeed: 150, slopeFactor: 0.8 },
}

export function parseDifficulty(value: unknown): Difficulty | null {
  return DIFFICULTIES.find((difficulty) => difficulty === value) ?? null
}

// Lleva una duración a un valor válido: dentro de los límites y en múltiplos del paso.
// Si no es un número, devuelve la duración por defecto.
export function clampDuration(seconds: number): number {
  if (Number.isNaN(seconds)) return DEFAULT_DURATION
  const snapped = MIN_DURATION + Math.round((seconds - MIN_DURATION) / DURATION_STEP) * DURATION_STEP
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, snapped))
}

// El largo del recorrido es `duración × velocidad vertical`: como la velocidad vertical es
// constante, la meta llega justo cuando se agota el tiempo.
function buildConfig(difficulty: Difficulty, durationSeconds: number, base: GameConfig): GameConfig {
  const preset = DIFFICULTY_PRESETS[difficulty]
  return {
    ...base,
    pathWidth: preset.pathWidth,
    verticalSpeed: preset.verticalSpeed,
    slopeFactor: preset.slopeFactor,
    courseLength: durationSeconds * preset.verticalSpeed,
  }
}

// Configuración de un ejercicio, con la duración llevada a los límites válidos.
export function createGameConfig(options: ExerciseOptions, base: GameConfig = DEFAULT_CONFIG): GameConfig {
  return buildConfig(options.difficulty, clampDuration(options.durationSeconds), base)
}

// Calentamiento del tutorial: nivel Fácil y muy corto. No es un ejercicio (no da resultados), así que
// no está sujeto a la duración mínima de 60 s.
export const WARMUP_SECONDS = 20

export function createWarmupConfig(base: GameConfig = DEFAULT_CONFIG): GameConfig {
  return buildConfig('easy', WARMUP_SECONDS, base)
}
