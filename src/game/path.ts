import type { GameConfig, Hand, PathData, PathPoint } from '../types.ts'
import { DEFAULT_CONFIG } from './config.ts'
import { mulberry32, seedForHand } from './rng.ts'

// Pendiente máxima permitida del camino: |dx/dy| ≤ slopeFactor · (vx / vy).
export function maxPathSlope(config: GameConfig): number {
  return (config.slopeFactor * config.horizontalSpeed) / config.verticalSpeed
}

// Genera el camino de una mano a partir de la semilla base (la de la mano la deriva `seedForHand`).
//
// Los puntos de control se sortean cada `controlPointSpacing` px y se unen con interpolación
// coseno. Su pendiente máxima es (π/2)·|dx|/dy, así que el desplazamiento entre puntos se limita
// a `maxPathSlope · dy / (π/2)`: la pendiente real nunca supera `maxPathSlope`.
export function generatePath(hand: Hand, baseSeed: number, config: GameConfig = DEFAULT_CONFIG): PathData {
  const seed = seedForHand(baseSeed, hand)
  const rng = mulberry32(seed)

  const width = Math.max(config.pathWidth, config.minPathWidth)
  const minX = width / 2 + config.edgeMargin
  const maxX = config.areaWidth - width / 2 - config.edgeMargin
  if (minX > maxX) {
    throw new Error('El área es demasiado estrecha para el ancho del camino y el margen')
  }

  const segments = Math.max(1, Math.ceil(config.courseLength / config.controlPointSpacing))
  const slopeLimit = maxPathSlope(config) / (Math.PI / 2)

  const points: PathPoint[] = []
  let x = minX + rng() * (maxX - minX)
  points.push({ x, y: 0 })
  for (let i = 1; i <= segments; i++) {
    const y = i === segments ? config.courseLength : i * config.controlPointSpacing
    const maxDx = slopeLimit * (y - points[i - 1].y)
    const low = Math.max(minX, x - maxDx)
    const high = Math.min(maxX, x + maxDx)
    x = low + rng() * (high - low)
    points.push({ x, y })
  }

  const centroX = (y: number): number => {
    const clamped = Math.min(Math.max(y, 0), config.courseLength)
    const i = Math.min(Math.floor(clamped / config.controlPointSpacing), points.length - 2)
    const from = points[i]
    const to = points[i + 1]
    const t = (clamped - from.y) / (to.y - from.y)
    const mix = (1 - Math.cos(Math.PI * t)) / 2
    return from.x * (1 - mix) + to.x * mix
  }

  return { hand, seed, points, width, length: config.courseLength, centroX }
}

// Genera el camino de cada mano para una misma semilla base.
export function generatePaths(baseSeed: number, config: GameConfig = DEFAULT_CONFIG): Record<Hand, PathData> {
  return {
    left: generatePath('left', baseSeed, config),
    right: generatePath('right', baseSeed, config),
  }
}
