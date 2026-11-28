import type { GameConfig, Hand, PathData } from '../types.ts'
import { formatPercent, formatTime } from '../format.ts'
import { getHandResult, HANDS, type SimulationState } from './simulation.ts'

const COLORS = {
  background: '#12151b',
  area: '#1b2029',
  areaBorder: '#323a49',
  path: '#2f4a6b',
  pathCenter: '#5b8bc4',
  controlPoint: '#e8c25a',
  line: '#e6e8ee',
  text: '#c9ced9',
  ballOutline: '#ffffff',
  ballOutside: '#ff4d4d',
} as const

const BALL_COLORS: Readonly<Record<Hand, string>> = {
  left: '#4fa3ff',
  right: '#ff9f43',
}

const HAND_LABELS: Readonly<Record<Hand, string>> = {
  left: 'Izquierda (A / D)',
  right: 'Derecha (← / →)',
}

const PADDING = 24
const AREA_GAP = 40
const LABEL_SPACE = 28
const TITLE_SPACE = 32
const HUD_HEIGHT = 60
const SAMPLE_STEP = 4

// Alto de la zona visible de cada área en el juego, y posición de la bolita dentro de ella
// (0 = arriba, 1 = abajo). Con 0.75 queda en el tercio inferior y se ve el camino por delante.
const VIEW_HEIGHT = 600
const BALL_SCREEN_FRACTION = 0.75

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

// Tamaño en píxeles CSS de la vista de juego.
export function gameSize(config: GameConfig): CanvasSize {
  return {
    width: PADDING * 2 + config.areaWidth * 2 + AREA_GAP,
    height: PADDING * 2 + TITLE_SPACE + LABEL_SPACE + VIEW_HEIGHT + HUD_HEIGHT,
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

type ToScreen = (value: number) => number

// Valores de `y` entre `from` y `to`, cada SAMPLE_STEP, incluyendo ambos extremos.
function sampleRange(from: number, to: number): number[] {
  const samples: number[] = []
  for (let y = from; y < to; y += SAMPLE_STEP) samples.push(y)
  samples.push(to)
  return samples
}

// Dibuja el camino como un polígono: borde izquierdo subiendo y borde derecho bajando.
function fillPathBand(
  ctx: CanvasRenderingContext2D,
  path: PathData,
  ys: readonly number[],
  toScreenX: ToScreen,
  toScreenY: ToScreen,
): void {
  ctx.beginPath()
  ys.forEach((y, i) => {
    const x = toScreenX(path.centroX(y) - path.width / 2)
    if (i === 0) ctx.moveTo(x, toScreenY(y))
    else ctx.lineTo(x, toScreenY(y))
  })
  for (let i = ys.length - 1; i >= 0; i--) {
    ctx.lineTo(toScreenX(path.centroX(ys[i]) + path.width / 2), toScreenY(ys[i]))
  }
  ctx.closePath()
  ctx.fillStyle = COLORS.path
  ctx.fill()
}

function strokePathCenter(
  ctx: CanvasRenderingContext2D,
  path: PathData,
  ys: readonly number[],
  toScreenX: ToScreen,
  toScreenY: ToScreen,
): void {
  ctx.beginPath()
  ys.forEach((y, i) => {
    const x = toScreenX(path.centroX(y))
    if (i === 0) ctx.moveTo(x, toScreenY(y))
    else ctx.lineTo(x, toScreenY(y))
  })
  ctx.strokeStyle = COLORS.pathCenter
  ctx.lineWidth = 1
  ctx.stroke()
}

// Línea horizontal de salida o meta con su rótulo.
function drawMarker(
  ctx: CanvasRenderingContext2D,
  left: number,
  width: number,
  screenY: number,
  label: string,
  labelAbove: boolean,
): void {
  ctx.strokeStyle = COLORS.line
  ctx.fillStyle = COLORS.text
  ctx.lineWidth = 2
  ctx.font = '12px system-ui, sans-serif'
  ctx.beginPath()
  ctx.moveTo(left, screenY)
  ctx.lineTo(left + width, screenY)
  ctx.stroke()
  ctx.fillText(label, left + 4, labelAbove ? screenY - 4 : screenY + 14)
}

function drawHandLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  left: number,
  baseline: number = PADDING + 14,
): void {
  ctx.fillStyle = COLORS.text
  ctx.font = '14px system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, left, baseline)
}

const MONO_FONT = 'ui-monospace, Consolas, monospace'

// Cronómetro total, centrado en la cabecera.
function drawTotalTime(ctx: CanvasRenderingContext2D, state: SimulationState, width: number): void {
  ctx.fillStyle = COLORS.text
  ctx.font = `bold 20px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(`Tiempo total ${formatTime(state.elapsed)}`, width / 2, PADDING + 20)
  ctx.textAlign = 'left'
}

// Datos de una mano bajo su área: tiempo, errores y porcentaje de tiempo dentro del camino.
function drawHandHud(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  hand: Hand,
  left: number,
  top: number,
): void {
  const result = getHandResult(state, hand)
  const goal = state.balls[hand].finished ? '  ✓ meta' : ''
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `14px ${MONO_FONT}`
  ctx.fillStyle = COLORS.text
  ctx.fillText(`Tiempo   ${formatTime(result.timeSeconds)}${goal}`, left, top + 20)
  ctx.fillText(`Dentro   ${formatPercent(result.percentInside)}`, left, top + 38)
  ctx.fillStyle = result.errors > 0 ? COLORS.ballOutside : COLORS.text
  ctx.fillText(`Errores  ${result.errors}`, left, top + 56)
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

    drawHandLabel(ctx, `${HAND_LABELS[hand]} · semilla ${path.seed}`, left)

    ctx.fillStyle = COLORS.area
    ctx.fillRect(left, areaTop, areaWidth, courseHeight)
    ctx.strokeStyle = COLORS.areaBorder
    ctx.lineWidth = 1
    ctx.strokeRect(left, areaTop, areaWidth, courseHeight)

    const ys = sampleRange(0, path.length)
    fillPathBand(ctx, path, ys, toScreenX, toScreenY)
    strokePathCenter(ctx, path, ys, toScreenX, toScreenY)

    ctx.fillStyle = COLORS.controlPoint
    for (const point of path.points) {
      ctx.beginPath()
      ctx.arc(toScreenX(point.x), toScreenY(point.y), 2, 0, Math.PI * 2)
      ctx.fill()
    }

    drawMarker(ctx, left, areaWidth, toScreenY(0), 'SALIDA', true)
    drawMarker(ctx, left, areaWidth, toScreenY(path.length), 'META', false)
  }
}

// Dibuja el juego: cada área muestra el tramo de camino cercano a su bolita, que queda fija en
// el tercio inferior mientras el camino se desplaza hacia abajo.
export function drawGame(ctx: CanvasRenderingContext2D, state: SimulationState): void {
  const { config } = state
  const size = gameSize(config)
  ctx.fillStyle = COLORS.background
  ctx.fillRect(0, 0, size.width, size.height)

  const areaTop = PADDING + TITLE_SPACE + LABEL_SPACE
  const ballScreenY = areaTop + VIEW_HEIGHT * BALL_SCREEN_FRACTION

  drawTotalTime(ctx, state, size.width)

  for (const hand of HANDS) {
    const path = state.paths[hand]
    const ball = state.balls[hand]
    const left = PADDING + (hand === 'left' ? 0 : config.areaWidth + AREA_GAP)
    const toScreenX = (x: number): number => left + x
    const toScreenY = (y: number): number => ballScreenY - (y - ball.y)

    drawHandLabel(ctx, HAND_LABELS[hand], left, PADDING + TITLE_SPACE + 14)
    drawHandHud(ctx, state, hand, left, areaTop + VIEW_HEIGHT)

    ctx.save()
    ctx.beginPath()
    ctx.rect(left, areaTop, config.areaWidth, VIEW_HEIGHT)
    ctx.clip()

    ctx.fillStyle = COLORS.area
    ctx.fillRect(left, areaTop, config.areaWidth, VIEW_HEIGHT)

    // Tramo del recorrido que cabe en pantalla, acotado a [0, meta].
    const visibleFrom = Math.max(0, ball.y - VIEW_HEIGHT * (1 - BALL_SCREEN_FRACTION))
    const visibleTo = Math.min(path.length, ball.y + VIEW_HEIGHT * BALL_SCREEN_FRACTION)
    if (visibleTo > visibleFrom) {
      const ys = sampleRange(visibleFrom, visibleTo)
      fillPathBand(ctx, path, ys, toScreenX, toScreenY)
      strokePathCenter(ctx, path, ys, toScreenX, toScreenY)
    }

    drawMarker(ctx, left, config.areaWidth, toScreenY(0), 'SALIDA', true)
    drawMarker(ctx, left, config.areaWidth, toScreenY(path.length), 'META', false)

    ctx.beginPath()
    ctx.arc(toScreenX(ball.x), ballScreenY, config.ballRadius, 0, Math.PI * 2)
    ctx.fillStyle = BALL_COLORS[hand]
    ctx.fill()
    ctx.strokeStyle = ball.outside ? COLORS.ballOutside : COLORS.ballOutline
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.restore()
    ctx.strokeStyle = COLORS.areaBorder
    ctx.lineWidth = 1
    ctx.strokeRect(left, areaTop, config.areaWidth, VIEW_HEIGHT)
  }
}

// Cuenta regresiva: oscurece el juego y muestra el número grande en el centro de las áreas.
export function drawCountdown(
  ctx: CanvasRenderingContext2D,
  config: GameConfig,
  value: number,
  label: string = 'Prepárate',
): void {
  const size = gameSize(config)
  const centerX = size.width / 2
  const centerY = PADDING + TITLE_SPACE + LABEL_SPACE + VIEW_HEIGHT / 2

  ctx.fillStyle = 'rgba(8, 10, 14, 0.7)'
  ctx.fillRect(0, 0, size.width, size.height)

  ctx.fillStyle = COLORS.text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `20px ${MONO_FONT}`
  ctx.fillText(label, centerX, centerY - 90)
  ctx.fillStyle = COLORS.line
  ctx.font = `bold 140px ${MONO_FONT}`
  ctx.fillText(String(value), centerX, centerY)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

// Pausa: oscurece el juego congelado e indica cómo continuar.
export function drawPause(ctx: CanvasRenderingContext2D, config: GameConfig): void {
  const size = gameSize(config)
  const centerX = size.width / 2
  const centerY = PADDING + TITLE_SPACE + LABEL_SPACE + VIEW_HEIGHT / 2

  ctx.fillStyle = 'rgba(8, 10, 14, 0.75)'
  ctx.fillRect(0, 0, size.width, size.height)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = COLORS.line
  ctx.font = `bold 48px ${MONO_FONT}`
  ctx.fillText('Pausa', centerX, centerY - 20)
  ctx.fillStyle = COLORS.text
  ctx.font = `16px ${MONO_FONT}`
  ctx.fillText('Haz clic o pulsa la barra espaciadora', centerX, centerY + 30)
  ctx.fillText('para continuar', centerX, centerY + 54)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}
