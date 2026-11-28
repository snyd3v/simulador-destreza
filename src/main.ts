import './ui/styles.css'
import { DEFAULT_CONFIG } from './game/config.ts'
import { createInput } from './game/input.ts'
import { generatePaths } from './game/path.ts'
import { drawGame, gameSize, setupCanvas } from './game/renderer.ts'
import { createSimulation, stepSimulation } from './game/simulation.ts'
import { showMenu } from './ui/screens.ts'

// Flujo de pantallas: menú → juego. La cuenta regresiva, la pausa y los resultados
// llegan en las iteraciones 13, 14 y 15.

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')
const root: HTMLDivElement = app

// Libera lo que haya dejado la partida en curso (bucle y teclado).
let stopGame: (() => void) | null = null

function goToMenu(): void {
  stopGame?.()
  stopGame = null
  showMenu(root, startGame)
}

function startGame(seed: number): void {
  stopGame?.()

  root.innerHTML = `
    <div class="game">
      <canvas id="game"></canvas>
      <div class="game-actions" id="game-actions" hidden>
        <span>Semilla ${seed}</span>
        <button type="button" id="back-to-menu">Volver al menú</button>
      </div>
    </div>
  `
  const canvas = root.querySelector<HTMLCanvasElement>('#game')
  const actions = root.querySelector<HTMLElement>('#game-actions')
  const back = root.querySelector<HTMLButtonElement>('#back-to-menu')
  if (!canvas || !actions || !back) throw new Error('Faltan elementos de la pantalla de juego')

  const config = DEFAULT_CONFIG
  const ctx = setupCanvas(canvas, gameSize(config))
  const state = createSimulation(generatePaths(seed, config), config)
  const input = createInput()
  input.setCapturing(true)

  let last = performance.now()
  let frameId = 0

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
      actions!.hidden = false
      return
    }
    frameId = requestAnimationFrame(frame)
  }
  frameId = requestAnimationFrame(frame)

  back.addEventListener('click', goToMenu)
  stopGame = () => {
    cancelAnimationFrame(frameId)
    input.destroy()
  }
}

goToMenu()
