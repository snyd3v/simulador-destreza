import './ui/styles.css'
import { DEFAULT_CONFIG } from './game/config.ts'
import { countdownValue } from './game/countdown.ts'
import { createInput } from './game/input.ts'
import { generatePaths } from './game/path.ts'
import { drawCountdown, drawGame, gameSize, setupCanvas } from './game/renderer.ts'
import { createSimulation, stepSimulation } from './game/simulation.ts'
import { showMenu } from './ui/screens.ts'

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

  // Durante la cuenta regresiva la simulación no avanza: solo se dibuja el estado inicial.
  let phase: 'countdown' | 'playing' = 'countdown'
  let countdownStart: number | null = null
  let last = 0
  let frameId = 0

  function frame(now: number): void {
    if (phase === 'countdown') {
      countdownStart ??= now
      const value = countdownValue((now - countdownStart) / 1000)
      if (value !== null) {
        drawGame(ctx, state)
        drawCountdown(ctx, config, value)
        frameId = requestAnimationFrame(frame)
        return
      }
      // Termina la cuenta: el tiempo de juego empieza a contar desde este fotograma.
      phase = 'playing'
      last = now
    }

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
