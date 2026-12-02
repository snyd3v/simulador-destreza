import type {
  Difficulty,
  Direction,
  ExerciseResult,
  GameConfig,
  Hand,
  HandResult,
  PathData,
} from '../types.ts'
import { DEFAULT_CONFIG } from './config.ts'

export const HANDS: readonly Hand[] = ['left', 'right']

// Estado de una bolita. `y` es la distancia recorrida (0 en la salida, `length` en la meta).
export interface BallState {
  readonly hand: Hand
  x: number
  y: number
  elapsed: number
  finished: boolean
  outside: boolean
  errors: number
  timeOutside: number
  errorLatched: boolean
}

export interface SimulationState {
  readonly config: GameConfig
  readonly paths: Readonly<Record<Hand, PathData>>
  readonly balls: Record<Hand, BallState>
  elapsed: number
  finished: boolean
}

// Crea la simulación con cada bolita en la salida, sobre el centro de su camino.
export function createSimulation(
  paths: Readonly<Record<Hand, PathData>>,
  config: GameConfig = DEFAULT_CONFIG,
): SimulationState {
  const ball = (hand: Hand): BallState => ({
    hand,
    x: paths[hand].centroX(0),
    y: 0,
    elapsed: 0,
    finished: false,
    outside: false,
    errors: 0,
    timeOutside: 0,
    errorLatched: false,
  })
  return { config, paths, balls: { left: ball('left'), right: ball('right') }, elapsed: 0, finished: false }
}

// Sin errores nuevos. Se devuelve siempre la misma lista para no crear una por fotograma.
const NO_NEW_ERRORS: readonly Hand[] = []

// Avanza la simulación `dt` segundos con la dirección que pide cada mano. Muta el estado.
//
// `dt` se limita a `config.maxFrameDelta` para evitar saltos al volver de otra pestaña. Una bolita
// que llega a la meta se detiene y espera a la otra; solo cuenta el tiempo que tardó en llegar.
//
// Devuelve las manos que cometieron un error nuevo en este paso (en orden izquierda, derecha), para
// que quien llama pueda reaccionar, p. ej. con un sonido, sin que la simulación toque el audio ni
// el DOM. Es la misma regla que el contador de errores: una por cada salida del camino.
export function stepSimulation(
  state: SimulationState,
  directions: Readonly<Record<Hand, Direction>>,
  dt: number,
): readonly Hand[] {
  if (state.finished || !Number.isFinite(dt) || dt <= 0) return NO_NEW_ERRORS

  const { config } = state
  let newErrors: Hand[] | null = null
  const delta = Math.min(dt, config.maxFrameDelta)
  const minX = config.ballRadius
  const maxX = config.areaWidth - config.ballRadius

  for (const hand of HANDS) {
    const ball = state.balls[hand]
    if (ball.finished) continue

    const length = state.paths[hand].length
    const timeToGoal = (length - ball.y) / config.verticalSpeed
    const effective = Math.min(delta, timeToGoal)

    if (delta >= timeToGoal) {
      ball.y = length
      ball.finished = true
    } else {
      ball.y += config.verticalSpeed * effective
    }
    ball.x = Math.min(maxX, Math.max(minX, ball.x + directions[hand] * config.horizontalSpeed * effective))
    ball.elapsed += effective

    if (updateErrors(ball, state.paths[hand], config, effective)) (newErrors ??= []).push(hand)
  }

  state.elapsed = Math.max(state.balls.left.elapsed, state.balls.right.elapsed)
  state.finished = state.balls.left.finished && state.balls.right.finished
  return newErrors ?? NO_NEW_ERRORS
}

// Una bolita está fuera cuando |x − centroX(y)| + radio > ancho / 2.
//
// El error se cuenta solo en la transición dentro → fuera. Para poder contar otro, la bolita debe
// volver dentro con `reentryMargin` de holgura; así rozar el borde no suma errores repetidos. El
// tiempo fuera es geométrico: cuenta mientras la bolita sobresale, haya error nuevo o no.
//
// Devuelve true si en este paso se contó un error nuevo.
function updateErrors(ball: BallState, path: PathData, config: GameConfig, dt: number): boolean {
  const reach = Math.abs(ball.x - path.centroX(ball.y)) + config.ballRadius
  const half = path.width / 2

  ball.outside = reach > half
  if (ball.outside) {
    ball.timeOutside += dt
    if (!ball.errorLatched) {
      ball.errors += 1
      ball.errorLatched = true
      return true
    }
  } else if (reach <= half - config.reentryMargin) {
    ball.errorLatched = false
  }
  return false
}

// Duración del ejercicio en segundos: lo que tarda una bolita en recorrer todo el camino.
export function exerciseDuration(config: GameConfig): number {
  return config.courseLength / config.verticalSpeed
}

// Segundos que faltan para terminar. Vale exactamente 0 cuando el ejercicio ha terminado, sin
// restos de coma flotante.
export function remainingSeconds(state: SimulationState): number {
  if (state.finished) return 0
  return Math.max(0, exerciseDuration(state.config) - state.elapsed)
}

// Avance del ejercicio, de 0 (salida) a 1 (terminado).
export function exerciseProgress(state: SimulationState): number {
  if (state.finished) return 1
  const duration = exerciseDuration(state.config)
  return duration > 0 ? Math.min(1, Math.max(0, state.elapsed / duration)) : 1
}

// Errores por minuto de ejercicio. Permite comparar ejercicios de distinta duración; es 0 si todavía
// no ha transcurrido tiempo.
export function errorsPerMinute(errors: number, seconds: number): number {
  return seconds > 0 ? (errors * 60) / seconds : 0
}

// Resultado de una mano. El porcentaje es 100 si todavía no ha transcurrido tiempo.
export function getHandResult(state: SimulationState, hand: Hand): HandResult {
  const ball = state.balls[hand]
  const percentInside = ball.elapsed > 0 ? (1 - ball.timeOutside / ball.elapsed) * 100 : 100
  return {
    hand,
    timeSeconds: ball.elapsed,
    timeOutsideSeconds: ball.timeOutside,
    errors: ball.errors,
    errorsPerMinute: errorsPerMinute(ball.errors, ball.elapsed),
    percentInside: Math.min(100, Math.max(0, percentInside)),
  }
}

// Resultado del ejercicio. `seed` es la semilla base con la que se generaron los recorridos y
// `difficulty` el nivel jugado; la duración sale de la configuración de la simulación.
export function getExerciseResult(state: SimulationState, seed: number, difficulty: Difficulty): ExerciseResult {
  const left = getHandResult(state, 'left')
  const right = getHandResult(state, 'right')
  const totalErrors = left.errors + right.errors
  return {
    seed,
    difficulty,
    durationSeconds: exerciseDuration(state.config),
    timeSeconds: state.elapsed,
    totalErrors,
    errorsPerMinute: errorsPerMinute(totalErrors, state.elapsed),
    hands: { left, right },
  }
}
