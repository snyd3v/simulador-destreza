import './ui/styles.css'
import { DEFAULT_CONFIG } from './game/config.ts'
import { createInput } from './game/input.ts'
import { generatePaths } from './game/path.ts'
import { drawGame, gameSize, setupCanvas } from './game/renderer.ts'
import { randomSeed } from './game/rng.ts'
import { createSimulation, stepSimulation } from './game/simulation.ts'

// Juego directo, sin menú ni cuenta regresiva (llegan en las iteraciones 12 y 13).
// Para repetir un recorrido: añadir `?seed=123` a la dirección.

const MAX_SEED = 4294967295

function readSeed(): number {
  const value = new URLSearchParams(window.location.search).get('seed')
  const seed = value === null || value.trim() === '' ? Number.NaN : Number(value)
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED ? seed : randomSeed()
}

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')

app.innerHTML = `<canvas id="game"></canvas>`
const canvas = document.querySelector<HTMLCanvasElement>('#game')
if (!canvas) throw new Error('No se encontró el canvas')

const config = DEFAULT_CONFIG
const seed = readSeed()
const ctx = setupCanvas(canvas, gameSize(config))
const state = createSimulation(generatePaths(seed, config), config)
const input = createInput()
input.setCapturing(true)
console.info(`Semilla: ${seed}`)

let last = performance.now()

function frame(now: number): void {
  stepSimulation(
    state,
    { left: input.direction('left'), right: input.direction('right') },
    (now - last) / 1000,
  )
  last = now
  drawGame(ctx, state)

  if (state.finished) {
    input.setCapturing(false)
    console.info(`Terminado en ${state.elapsed.toFixed(2)} s`)
    return
  }
  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
