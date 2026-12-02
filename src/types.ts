/**
 * Tipos compartidos del juego. Solo tipos: sin lógica ni acceso al DOM.
 *
 * Convención de coordenadas de la lógica (independiente del dibujo):
 *  - `x` crece hacia la derecha y se mide dentro del área de cada mano: 0 es su borde izquierdo.
 *  - `y` es la distancia recorrida: 0 en la salida y `courseLength` en la meta.
 *    El renderer es quien la convierte a coordenadas de pantalla.
 */

// Mano que controla una bolita: izquierda (`A`/`D`) o derecha (`←`/`→`).
export type Hand = 'left' | 'right'

// Dirección horizontal pedida por una mano: -1 izquierda, 0 quieta, 1 derecha.
export type Direction = -1 | 0 | 1

// Punto de control de un camino.
export interface PathPoint {
  readonly x: number
  readonly y: number
}

// Camino de una mano ya generado.
export interface PathData {
  readonly hand: Hand
  readonly seed: number
  readonly points: readonly PathPoint[]
  readonly width: number
  readonly length: number
  readonly centroX: (y: number) => number
}

// Parámetros ajustables del juego. Las unidades están en el nombre o el comentario.
export interface GameConfig {
  readonly verticalSpeed: number
  readonly horizontalSpeed: number
  readonly ballRadius: number
  readonly pathWidth: number
  readonly minPathWidth: number
  readonly courseLength: number
  readonly areaWidth: number
  readonly controlPointSpacing: number
  readonly edgeMargin: number
  readonly slopeFactor: number
  readonly reentryMargin: number
  readonly maxFrameDelta: number
}

// Nivel de dificultad: cambia lo que exige el camino, no cómo responden los controles.
export type Difficulty = 'easy' | 'normal' | 'hard'

// Lo que el usuario elige para un ejercicio.
export interface ExerciseOptions {
  readonly durationSeconds: number
  readonly difficulty: Difficulty
}

// Resultado de una mano al terminar el ejercicio.
export interface HandResult {
  readonly hand: Hand
  readonly timeSeconds: number
  readonly timeOutsideSeconds: number
  readonly errors: number
  readonly errorsPerMinute: number
  readonly percentInside: number
}

// Resultado completo del ejercicio, listo para la pantalla de resultados.
export interface ExerciseResult {
  readonly seed: number
  readonly difficulty: Difficulty
  // Duración elegida; `timeSeconds` es lo que realmente transcurrió (la misma, salvo error de redondeo).
  readonly durationSeconds: number
  readonly timeSeconds: number
  readonly totalErrors: number
  readonly errorsPerMinute: number
  readonly hands: Readonly<Record<Hand, HandResult>>
}
