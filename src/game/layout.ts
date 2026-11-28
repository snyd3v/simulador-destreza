import type { GameConfig } from '../types.ts'

// Medidas de la pantalla de juego, en píxeles CSS.
export const PADDING = 24
export const AREA_GAP = 40
export const LABEL_SPACE = 28
export const TITLE_SPACE = 32
export const HUD_HEIGHT = 60

// Alto del tramo visible a zoom 1 y mínimo admitido.
export const BASE_VIEW_HEIGHT = 600
export const MIN_VIEW_HEIGHT = 240
// Espacio que se deja libre alrededor del juego dentro de la ventana.
export const WINDOW_MARGIN = 16

// Zoom visual fijo: agranda un poco lo dibujado sin cambiar la jugabilidad (mismas velocidades
// relativas). Probado: más grande hace el ejercicio más fácil, así que se queda en un aumento leve.
export const DEFAULT_ZOOM = 1.25
export const MIN_ZOOM = 0.5

export interface Viewport {
  readonly width: number
  readonly height: number
}

export interface GameLayout {
  readonly zoom: number
  readonly width: number
  readonly height: number
  readonly areaWidth: number
  readonly viewHeight: number
  readonly areaTop: number
}

// Calcula la disposición del juego para un zoom pedido y el tamaño de la ventana.
//
// Con zoom alto el canvas no cabe en pantalla: el ancho limita el zoom y el alto reduce el tramo
// visible (se ve menos camino por delante, pero la bolita y el camino se ven más grandes).
export function computeLayout(config: GameConfig, requestedZoom: number, viewport: Viewport): GameLayout {
  const chromeWidth = PADDING * 2 + AREA_GAP
  const maxZoomForWidth = (viewport.width - WINDOW_MARGIN * 2 - chromeWidth) / (config.areaWidth * 2)
  const zoom = Math.max(MIN_ZOOM, Math.min(requestedZoom, maxZoomForWidth))

  const chromeHeight = PADDING * 2 + TITLE_SPACE + LABEL_SPACE + HUD_HEIGHT
  const availableHeight = viewport.height - WINDOW_MARGIN * 2 - chromeHeight
  const viewHeight = Math.floor(Math.max(MIN_VIEW_HEIGHT, Math.min(BASE_VIEW_HEIGHT * zoom, availableHeight)))

  const areaWidth = config.areaWidth * zoom
  return {
    zoom,
    width: chromeWidth + areaWidth * 2,
    height: chromeHeight + viewHeight,
    areaWidth,
    viewHeight,
    areaTop: PADDING + TITLE_SPACE + LABEL_SPACE,
  }
}
