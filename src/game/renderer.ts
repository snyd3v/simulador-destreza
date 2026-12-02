import type { Hand, PathData } from '../types.ts'
import { formatPercent, formatTime } from '../format.ts'
import { AREA_GAP, PADDING, TITLE_SPACE, type GameLayout } from './layout.ts'
import type { Palette } from './palette.ts'
import {
  exerciseProgress,
  getHandResult,
  HANDS,
  remainingSeconds,
  type SimulationState,
} from './simulation.ts'

const SANS = 'system-ui, "Segoe UI", Roboto, sans-serif'
const MONO = 'ui-monospace, Consolas, monospace'

const HAND_LABELS: Readonly<Record<Hand, string>> = {
  left: 'Izquierda (A / D)',
  right: 'Derecha (← / →)',
}

const SAMPLE_STEP = 4
const AREA_RADIUS = 12
const PROGRESS_BAR_HEIGHT = 6

// Posición de la bolita dentro de la zona visible de cada área (0 = arriba, 1 = abajo).
// Con 0.75 queda en el tercio inferior y se ve el camino por delante.
const BALL_SCREEN_FRACTION = 0.75

export interface CanvasSize {
  readonly width: number
  readonly height: number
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

function ballColor(hand: Hand, palette: Palette): string {
  return hand === 'left' ? palette.ballLeft : palette.ballRight
}

// Valores de `y` entre `from` y `to`, cada SAMPLE_STEP, incluyendo ambos extremos.
function sampleRange(from: number, to: number): number[] {
  const samples: number[] = []
  for (let y = from; y < to; y += SAMPLE_STEP) samples.push(y)
  samples.push(to)
  return samples
}

// Traza una línea que sigue el camino, desplazada `offset` px respecto a su centro.
function tracePathLine(
  ctx: CanvasRenderingContext2D,
  path: PathData,
  ys: readonly number[],
  toY: ToScreen,
  offset: number,
): void {
  ys.forEach((y, i) => {
    const x = path.centroX(y) + offset
    if (i === 0) ctx.moveTo(x, toY(y))
    else ctx.lineTo(x, toY(y))
  })
}

// Dibuja el camino: relleno y bordes. Se dibuja en coordenadas del mundo (x del área, y recorrida)
// y el llamador aplica el zoom.
function drawPath(
  ctx: CanvasRenderingContext2D,
  path: PathData,
  ys: readonly number[],
  toY: ToScreen,
  palette: Palette,
): void {
  const half = path.width / 2

  // Relleno: borde izquierdo subiendo y borde derecho bajando.
  ctx.beginPath()
  tracePathLine(ctx, path, ys, toY, -half)
  for (let i = ys.length - 1; i >= 0; i--) ctx.lineTo(path.centroX(ys[i]) + half, toY(ys[i]))
  ctx.closePath()
  ctx.fillStyle = palette.path
  ctx.fill()

  // Bordes: lo que no se debe tocar.
  ctx.strokeStyle = palette.pathEdge
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  for (const offset of [-half, half]) {
    ctx.beginPath()
    tracePathLine(ctx, path, ys, toY, offset)
    ctx.stroke()
  }
}

// Salida: línea con su rótulo encima.
function drawStartLine(ctx: CanvasRenderingContext2D, width: number, y: number, palette: Palette): void {
  ctx.strokeStyle = palette.line
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, y)
  ctx.lineTo(width, y)
  ctx.stroke()
  ctx.fillStyle = palette.textMuted
  ctx.font = `600 11px ${SANS}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('SALIDA', 6, y - 6)
}

// Meta: franja a cuadros centrada en `y`, con su rótulo debajo.
function drawFinishLine(ctx: CanvasRenderingContext2D, width: number, y: number, palette: Palette): void {
  const size = 8
  const columns = Math.ceil(width / size)
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < columns; column++) {
      ctx.fillStyle = (row + column) % 2 === 0 ? palette.line : palette.area
      ctx.fillRect(column * size, y - size + row * size, size, size)
    }
  }
  ctx.fillStyle = palette.textMuted
  ctx.font = `600 11px ${SANS}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('META', 6, y + size + 14)
}

// Etiqueta de una mano sobre su área: punto de su color y nombre.
function drawHandLabel(
  ctx: CanvasRenderingContext2D,
  hand: Hand,
  left: number,
  baseline: number,
  palette: Palette,
): void {
  ctx.fillStyle = ballColor(hand, palette)
  ctx.beginPath()
  ctx.arc(left + 5, baseline - 5, 5, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = palette.text
  ctx.font = `600 14px ${SANS}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(HAND_LABELS[hand], left + 18, baseline)
}

// Barra fina con lo que lleva hecho el ejercicio, sobre la cabecera.
function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  width: number,
  palette: Palette,
): void {
  const x = PADDING
  const y = (PADDING - PROGRESS_BAR_HEIGHT) / 2
  const trackWidth = width - PADDING * 2
  const radius = PROGRESS_BAR_HEIGHT / 2

  ctx.beginPath()
  ctx.roundRect(x, y, trackWidth, PROGRESS_BAR_HEIGHT, radius)
  ctx.fillStyle = palette.areaBorder
  ctx.fill()

  const filled = trackWidth * exerciseProgress(state)
  if (filled > 0) {
    ctx.beginPath()
    ctx.roundRect(x, y, filled, PROGRESS_BAR_HEIGHT, radius)
    ctx.fillStyle = palette.pathEdge
    ctx.fill()
  }
}

// Cabecera: tiempo restante centrado (rótulo atenuado y valor destacado) y barra de progreso.
function drawTimeHeader(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  width: number,
  palette: Palette,
): void {
  drawProgressBar(ctx, state, width, palette)

  const label = 'Tiempo restante'
  const value = formatTime(remainingSeconds(state))
  const gap = 10
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  ctx.font = `14px ${SANS}`
  const labelWidth = ctx.measureText(label).width
  ctx.font = `700 22px ${MONO}`
  const valueWidth = ctx.measureText(value).width

  const x = (width - (labelWidth + gap + valueWidth)) / 2
  const baseline = PADDING + 20
  ctx.font = `14px ${SANS}`
  ctx.fillStyle = palette.textMuted
  ctx.fillText(label, x, baseline)
  ctx.font = `700 22px ${MONO}`
  ctx.fillStyle = palette.text
  ctx.fillText(value, x + labelWidth + gap, baseline)
}

// Datos de una mano bajo su área: porcentaje dentro del camino, tiempo fuera y errores. El tiempo
// de cada mano no se muestra: es el mismo para las dos y ya está en la cabecera.
function drawHandHud(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  hand: Hand,
  left: number,
  width: number,
  top: number,
  palette: Palette,
): void {
  const result = getHandResult(state, hand)
  const rows: ReadonlyArray<readonly [string, string, string]> = [
    ['Dentro', formatPercent(result.percentInside), palette.text],
    ['Fuera', formatTime(result.timeOutsideSeconds), palette.text],
    ['Errores', String(result.errors), result.errors > 0 ? palette.ballOutside : palette.text],
  ]
  ctx.textBaseline = 'alphabetic'
  rows.forEach(([label, value, color], i) => {
    const baseline = top + 22 + i * 18
    ctx.textAlign = 'left'
    ctx.font = `13px ${SANS}`
    ctx.fillStyle = palette.textMuted
    ctx.fillText(label, left + 2, baseline)
    ctx.textAlign = 'right'
    ctx.font = `600 14px ${MONO}`
    ctx.fillStyle = color
    ctx.fillText(value, left + width - 2, baseline)
  })
  ctx.textAlign = 'left'
}

// Dibuja el juego: cada área muestra el tramo de camino cercano a su bolita, que queda fija en
// el tercio inferior mientras el camino se desplaza hacia abajo. El mundo se dibuja con el zoom
// de `layout`; los textos (cronómetros, etiquetas) mantienen su tamaño.
export function drawGame(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  layout: GameLayout,
  palette: Palette,
): void {
  const { config } = state
  const { zoom, areaTop, viewHeight } = layout
  ctx.fillStyle = palette.background
  ctx.fillRect(0, 0, layout.width, layout.height)

  drawTimeHeader(ctx, state, layout.width, palette)

  // Alto visible y posición de la bolita, en unidades del mundo (antes del zoom).
  const worldView = viewHeight / zoom
  const ballWorldY = worldView * BALL_SCREEN_FRACTION

  for (const hand of HANDS) {
    const path = state.paths[hand]
    const ball = state.balls[hand]
    const left = PADDING + (hand === 'left' ? 0 : layout.areaWidth + AREA_GAP)
    const toY = (y: number): number => ballWorldY - (y - ball.y)

    drawHandLabel(ctx, hand, left, PADDING + TITLE_SPACE + 14, palette)
    drawHandHud(ctx, state, hand, left, layout.areaWidth, areaTop + viewHeight, palette)

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(left, areaTop, layout.areaWidth, viewHeight, AREA_RADIUS)
    ctx.clip()
    ctx.translate(left, areaTop)
    ctx.scale(zoom, zoom)

    ctx.fillStyle = palette.area
    ctx.fillRect(0, 0, config.areaWidth, worldView)

    // Tramo del recorrido que cabe en pantalla, acotado a [0, meta].
    const visibleFrom = Math.max(0, ball.y - worldView * (1 - BALL_SCREEN_FRACTION))
    const visibleTo = Math.min(path.length, ball.y + worldView * BALL_SCREEN_FRACTION)
    if (visibleTo > visibleFrom) drawPath(ctx, path, sampleRange(visibleFrom, visibleTo), toY, palette)

    drawStartLine(ctx, config.areaWidth, toY(0), palette)
    drawFinishLine(ctx, config.areaWidth, toY(path.length), palette)

    // Bolita: con sombra, y el contorno cambia de color mientras está fuera del camino.
    ctx.shadowColor = palette.ballShadow
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
    ctx.beginPath()
    ctx.arc(ball.x, ballWorldY, config.ballRadius, 0, Math.PI * 2)
    ctx.fillStyle = ballColor(hand, palette)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.strokeStyle = ball.outside ? palette.ballOutside : palette.ballOutline
    ctx.lineWidth = ball.outside ? 3 : 2
    ctx.stroke()

    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(left, areaTop, layout.areaWidth, viewHeight, AREA_RADIUS)
    ctx.strokeStyle = palette.areaBorder
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

// Oscurece (o aclara, según el tema) el juego para que destaque un mensaje encima.
function drawOverlay(ctx: CanvasRenderingContext2D, layout: GameLayout, palette: Palette): void {
  ctx.fillStyle = palette.overlay
  ctx.fillRect(0, 0, layout.width, layout.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
}

// Cuenta regresiva: número grande en el centro de las áreas.
export function drawCountdown(
  ctx: CanvasRenderingContext2D,
  layout: GameLayout,
  palette: Palette,
  value: number,
  label: string = 'Prepárate',
): void {
  const centerX = layout.width / 2
  const centerY = layout.areaTop + layout.viewHeight / 2
  drawOverlay(ctx, layout, palette)

  ctx.fillStyle = palette.textMuted
  ctx.font = `500 20px ${SANS}`
  ctx.fillText(label, centerX, centerY - 90)
  ctx.fillStyle = palette.text
  ctx.font = `700 140px ${MONO}`
  ctx.fillText(String(value), centerX, centerY)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

// Pausa: indica cómo continuar.
export function drawPause(ctx: CanvasRenderingContext2D, layout: GameLayout, palette: Palette): void {
  const centerX = layout.width / 2
  const centerY = layout.areaTop + layout.viewHeight / 2
  drawOverlay(ctx, layout, palette)

  ctx.fillStyle = palette.text
  ctx.font = `700 48px ${SANS}`
  ctx.fillText('Pausa', centerX, centerY - 20)
  ctx.fillStyle = palette.textMuted
  ctx.font = `16px ${SANS}`
  ctx.fillText('Haz clic o pulsa la barra espaciadora', centerX, centerY + 30)
  ctx.fillText('para continuar', centerX, centerY + 54)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}
