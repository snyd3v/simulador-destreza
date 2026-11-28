import type { GameConfig } from '../types.ts'

// Configuración por defecto del juego. Se puede sobreescribir con `setConfig()`.
export const DEFAULT_CONFIG: GameConfig = {
  verticalSpeed: 120,
  horizontalSpeed: 200,
  ballRadius: 10,
  pathWidth: 90,
  minPathWidth: 40,
  courseLength: 6000,
  areaWidth: 300,
  controlPointSpacing: 200,
  edgeMargin: 10,
  slopeFactor: 0.6,
  reentryMargin: 2,
  maxFrameDelta: 0.05,
}
