import type { Direction, GameConfig, Hand, PathData } from '../types.ts'
import { DEFAULT_CONFIG } from './config.ts'

export const HANDS: readonly Hand[] = ['left', 'right']

// Estado de una bolita. `y` es la distancia recorrida (0 en la salida, `length` en la meta).
export interface BallState {
  readonly hand: Hand
  x: number
  y: number
  elapsed: number
  finished: boolean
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
  })
  return { config, paths, balls: { left: ball('left'), right: ball('right') }, elapsed: 0, finished: false }
}

// Avanza la simulación `dt` segundos con la dirección que pide cada mano. Muta el estado.
//
// `dt` se limita a `config.maxFrameDelta` para evitar saltos al volver de otra pestaña. Una bolita
// que llega a la meta se detiene y espera a la otra; solo cuenta el tiempo que tardó en llegar.
export function stepSimulation(
  state: SimulationState,
  directions: Readonly<Record<Hand, Direction>>,
  dt: number,
): void {
  if (state.finished || !Number.isFinite(dt) || dt <= 0) return

  const { config } = state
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
  }

  state.elapsed = Math.max(state.balls.left.elapsed, state.balls.right.elapsed)
  state.finished = state.balls.left.finished && state.balls.right.finished
}
