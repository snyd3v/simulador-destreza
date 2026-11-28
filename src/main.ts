import './ui/styles.css'
import { DEFAULT_CONFIG } from './game/config.ts'
import { generatePaths } from './game/path.ts'
import { drawCourseOverview, overviewSize, setupCanvas } from './game/renderer.ts'
import { randomSeed } from './game/rng.ts'

const SCALE = 0.4
const MAX_SEED = 4294967295

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')

app.innerHTML = `
  <main class="overview">
    <form class="overview-bar" id="seed-form">
      <label>Semilla <input id="seed" type="number" min="0" max="${MAX_SEED}" step="1" /></label>
      <button type="submit">Generar</button>
      <button type="button" id="random">Aleatoria</button>
      <span id="message" role="status"></span>
    </form>
    <canvas id="overview"></canvas>
  </main>
`

const form = document.querySelector<HTMLFormElement>('#seed-form')
const seedInput = document.querySelector<HTMLInputElement>('#seed')
const randomButton = document.querySelector<HTMLButtonElement>('#random')
const message = document.querySelector<HTMLElement>('#message')
const canvas = document.querySelector<HTMLCanvasElement>('#overview')
if (!form || !seedInput || !randomButton || !message || !canvas) {
  throw new Error('Faltan elementos de la vista de validación')
}

const ctx = setupCanvas(canvas, overviewSize(DEFAULT_CONFIG, SCALE))

function show(seed: number): void {
  seedInput!.value = String(seed)
  message!.textContent = ''
  drawCourseOverview(ctx, generatePaths(seed, DEFAULT_CONFIG), DEFAULT_CONFIG, SCALE)
}

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const text = seedInput.value.trim()
  const seed = text === '' ? randomSeed() : Number(text)
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    message.textContent = `La semilla debe ser un entero entre 0 y ${MAX_SEED}`
    return
  }
  show(seed)
})

randomButton.addEventListener('click', () => show(randomSeed()))

show(randomSeed())
// La salida está abajo: se empieza viendo el inicio del recorrido.
window.scrollTo(0, document.documentElement.scrollHeight)
