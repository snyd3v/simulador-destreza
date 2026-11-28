export interface Palette {
  readonly background: string
  readonly area: string
  readonly areaBorder: string
  readonly path: string
  readonly pathEdge: string
  readonly pathCenter: string
  readonly line: string
  readonly text: string
  readonly textMuted: string
  readonly ballLeft: string
  readonly ballRight: string
  readonly ballOutline: string
  readonly ballOutside: string
  readonly ballShadow: string
  readonly overlay: string
}

// Variable CSS de cada color de la paleta.
export const PALETTE_VARS: Readonly<Record<keyof Palette, string>> = {
  background: '--canvas-bg',
  area: '--canvas-area',
  areaBorder: '--canvas-area-border',
  path: '--canvas-path',
  pathEdge: '--canvas-path-edge',
  pathCenter: '--canvas-path-center',
  line: '--canvas-line',
  text: '--canvas-text',
  textMuted: '--canvas-text-muted',
  ballLeft: '--color-hand-left',
  ballRight: '--color-hand-right',
  ballOutline: '--canvas-ball-outline',
  ballOutside: '--canvas-ball-outside',
  ballShadow: '--canvas-ball-shadow',
  overlay: '--canvas-overlay',
}

// Tema oscuro: se usa si una variable no está definida o viene vacía.
export const FALLBACK_PALETTE: Palette = {
  background: '#12151b',
  area: '#1b2029',
  areaBorder: '#323a49',
  path: '#2f4a6b',
  pathEdge: '#5b8bc4',
  pathCenter: '#4a74a8',
  line: '#e6e8ee',
  text: '#c9ced9',
  textMuted: '#98a1b3',
  ballLeft: '#4fa3ff',
  ballRight: '#ff9f43',
  ballOutline: '#ffffff',
  ballOutside: '#ff7a7a',
  ballShadow: 'rgb(0 0 0 / 0.45)',
  overlay: 'rgb(8 10 14 / 0.78)',
}

// Construye la paleta leyendo cada variable con `read` (en el navegador, getComputedStyle).
export function paletteFrom(read: (variable: string) => string): Palette {
  const color = (key: keyof Palette): string => read(PALETTE_VARS[key]).trim() || FALLBACK_PALETTE[key]
  return {
    background: color('background'),
    area: color('area'),
    areaBorder: color('areaBorder'),
    path: color('path'),
    pathEdge: color('pathEdge'),
    pathCenter: color('pathCenter'),
    line: color('line'),
    text: color('text'),
    textMuted: color('textMuted'),
    ballLeft: color('ballLeft'),
    ballRight: color('ballRight'),
    ballOutline: color('ballOutline'),
    ballOutside: color('ballOutside'),
    ballShadow: color('ballShadow'),
    overlay: color('overlay'),
  }
}
