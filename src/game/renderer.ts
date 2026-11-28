import type { GameConfig, Hand, PathData } from '../types.ts'

const COLORS = {
  background: '#12151b',
  area: '#1b2029',
  areaBorder: '#323a49',
  path: '#2f4a6b',
  pathCenter: '#5b8bc4',
  controlPoint: '#e8c25a',
  line: '#e6e8ee',
  text: '#c9ced9',
} as const

const HANDS: readonly Hand[] = ['left', 'right']
const HAND_LABELS: Readonly<Record<Hand, string>> = {
  left: 'Izquierda (A / D)',
  right: 'Derecha (← / →)',
}

const PADDING = 24
const AREA_GAP = 40
const LABEL_SPACE = 28
const SAMPLE_STEP = 4

export interface CanvasSize {
  readonly width: number
  readonly height: number
}

// Tamaño en píxeles CSS de la vista general: las dos áreas lado a lado y el recorrido completo.
export function overviewSize(config: GameConfig, scale: number): CanvasSize {
  return {
    width: PADDING * 2 + config.areaWidth * scale * 2 + AREA_GAP,
    height: PADDING * 2 + LABEL_SPACE + config.courseLength * scale,
  }
}

// Ajusta el canvas al tamaño CSS dado y a la densidad de píxeles de la pantalla.
export function setupCanvas(canvas: HTMLCanvasElement, size: CanvasSize): CanvasRenderingContext2D {
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.round(size.width * ratio)
  canvas.height = Math.round(size.height * ratio)
  canvas.style.width = `${size.width}px`
  canvas.style.height = `${size.height}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('El navegador no permite usar canvas 2D')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return ctx
}

// Dibuja los dos caminos completos, estáticos, con la salida abajo y la meta arriba.
export function drawCourseOverview(
  ctx: CanvasRenderingContext2D,
  paths: Readonly<Record<Hand, PathData>>,
  config: GameConfig,
  scale: number,
): void {
  const size = overviewSize(config, scale)
  ctx.fillStyle = COLORS.background
  ctx.fillRect(0, 0, size.width, size.height)

  const areaWidth = config.areaWidth * scale
  const areaTop = PADDING + LABEL_SPACE
  const courseHeight = config.courseLength * scale
  const startY = areaTop + courseHeight

  for (const hand of HANDS) {
    const path = paths[hand]
    const left = PADDING + (hand === 'left' ? 0 : areaWidth + AREA_GAP)
    const toScreenX = (x: number): number => left + x * scale
    const toScreenY = (y: number): number => startY - y * scale

    ctx.fillStyle = COLORS.text
    ctx.font = '14px system-ui, sans-serif'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`${HAND_LABELS[hand]} · semilla ${path.seed}`, left, PADDING + 14)

    ctx.fillStyle = COLORS.area
    ctx.fillRect(left, areaTop, areaWidth, courseHeight)
    ctx.strokeStyle = COLORS.areaBorder
    ctx.lineWidth = 1
    ctx.strokeRect(left, areaTop, areaWidth, courseHeight)

    // Camino: polígono entre el borde izquierdo (subiendo) y el derecho (bajando).
    const samples: number[] = []
    for (let y = 0; y < path.length; y += SAMPLE_STEP) samples.push(y)
    samples.push(path.length)

    ctx.beginPath()
    samples.forEach((y, i) => {
      const x = toScreenX(path.centroX(y) - path.width / 2)
      if (i === 0) ctx.moveTo(x, toScreenY(y))
      else ctx.lineTo(x, toScreenY(y))
    })
    for (let i = samples.length - 1; i >= 0; i--) {
      const y = samples[i]
      ctx.lineTo(toScreenX(path.centroX(y) + path.width / 2), toScreenY(y))
    }
    ctx.closePath()
    ctx.fillStyle = COLORS.path
    ctx.fill()

    // Línea central.
    ctx.beginPath()
    samples.forEach((y, i) => {
      const x = toScreenX(path.centroX(y))
      if (i === 0) ctx.moveTo(x, toScreenY(y))
      else ctx.lineTo(x, toScreenY(y))
    })
    ctx.strokeStyle = COLORS.pathCenter
    ctx.lineWidth = 1
    ctx.stroke()

    // Puntos de control.
    ctx.fillStyle = COLORS.controlPoint
    for (const point of path.points) {
      ctx.beginPath()
      ctx.arc(toScreenX(point.x), toScreenY(point.y), 2, 0, Math.PI * 2)
      ctx.fill()
    }

    // Salida y meta.
    ctx.strokeStyle = COLORS.line
    ctx.fillStyle = COLORS.text
    ctx.lineWidth = 2
    ctx.font = '12px system-ui, sans-serif'
    for (const [y, label] of [
      [0, 'SALIDA'],
      [path.length, 'META'],
    ] as const) {
      const screenY = toScreenY(y)
      ctx.beginPath()
      ctx.moveTo(left, screenY)
      ctx.lineTo(left + areaWidth, screenY)
      ctx.stroke()
      ctx.fillText(label, left + 4, y === 0 ? screenY - 4 : screenY + 14)
    }
  }
}
