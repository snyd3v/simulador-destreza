import './ui/styles.css'
import { COUNTDOWN_SECONDS, RESUME_COUNTDOWN_SECONDS, countdownValue } from './game/countdown.ts'
import { createGameConfig } from './game/difficulty.ts'
import { createInput } from './game/input.ts'
import { DEFAULT_ZOOM, computeLayout } from './game/layout.ts'
import { generatePaths } from './game/path.ts'
import { drawCountdown, drawGame, drawPause, setupCanvas } from './game/renderer.ts'
import { randomSeed } from './game/rng.ts'
import { createSimulation, getExerciseResult, stepSimulation } from './game/simulation.ts'
import { createErrorSound } from './game/sound.ts'
import { showKeyTest } from './ui/keytest-screen.ts'
import { showMenu, showResults } from './ui/screens.ts'
import { readPalette } from './ui/palette.ts'
import { loadSettings, updateSettings } from './ui/settings.ts'
import { initTheme } from './ui/theme.ts'
import type { ExerciseOptions } from './types.ts'

initTheme()

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')
const root: HTMLDivElement = app

// Pausa entre llegar a la meta y mostrar los resultados.
const RESULTS_DELAY_MS = 1200

// Un solo sonido para toda la sesión. El audio no se crea hasta el primer `unlock()`, que se llama
// desde un gesto del usuario (el clic de empezar o de reanudar): antes el navegador no lo deja sonar.
const errorSound = createErrorSound()
errorSound.setEnabled(loadSettings().sound)

// Libera lo que haya dejado la partida en curso (bucle y teclado).
let stopGame: (() => void) | null = null

function goToMenu(): void {
  stopGame?.()
  stopGame = null
  showMenu(root, loadSettings(), {
    onStart: (seed, options) => {
      updateSettings(options)
      startGame(seed, options)
    },
    onSoundChange: (enabled) => {
      updateSettings({ sound: enabled })
      errorSound.setEnabled(enabled)
    },
    onTestSound: () => {
      errorSound.unlock() // clic: gesto válido para activar el audio
      errorSound.preview()
    },
    onKeyTest: goToKeyTest,
  })
}

function goToKeyTest(): void {
  stopGame?.()
  stopGame = showKeyTest(root, goToMenu)
}

function startGame(seed: number, options: ExerciseOptions): void {
  stopGame?.()
  errorSound.unlock() // se llega aquí desde un clic: el navegador permite activar el audio

  root.innerHTML = `
    <div class="game">
      <canvas id="game"></canvas>
    </div>
  `
  const canvas = root.querySelector<HTMLCanvasElement>('#game')
  if (!canvas) throw new Error('Faltan elementos de la pantalla de juego')

  const config = createGameConfig(options)
  const layout = computeLayout(config, DEFAULT_ZOOM, {
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  })
  const ctx = setupCanvas(canvas, layout)
  const state = createSimulation(generatePaths(seed, config), config)
  const input = createInput()
  input.setCapturing(true)

  // Colores del tema. Si el tema cambia durante la partida (p. ej. el del sistema), se vuelven a leer.
  let palette = readPalette()

  // Fases: la cuenta regresiva y la pausa congelan la simulación; solo 'playing' la avanza.
  type Phase = 'countdown' | 'playing' | 'paused' | 'finished'
  let phase: Phase = 'countdown'
  let countdownTotal = COUNTDOWN_SECONDS
  let countdownLabel = 'Prepárate'
  let countdownStart: number | null = null
  let last = 0
  let frameId = 0
  let resultsTimer = 0
  const lifetime = new AbortController()

  function startLoop(): void {
    cancelAnimationFrame(frameId)
    frameId = requestAnimationFrame(frame)
  }

  function frame(now: number): void {
    if (phase === 'countdown') {
      countdownStart ??= now
      const value = countdownValue((now - countdownStart) / 1000, countdownTotal)
      if (value !== null) {
        drawGame(ctx, state, layout, palette)
        drawCountdown(ctx, layout, palette, value, countdownLabel)
        frameId = requestAnimationFrame(frame)
        return
      }
      // Termina la cuenta: el tiempo de juego empieza a contar desde este fotograma.
      phase = 'playing'
      last = now
    }
    if (phase !== 'playing') return

    const newErrors = stepSimulation(
      state,
      { left: input.direction('left'), right: input.direction('right') },
      (now - last) / 1000,
    )
    for (const hand of newErrors) errorSound.playError(hand)
    last = now
    drawGame(ctx, state, layout, palette)

    if (state.finished) {
      phase = 'finished'
      input.setCapturing(false)
      // Se deja ver el último fotograma un instante antes de mostrar los resultados.
      resultsTimer = window.setTimeout(showFinalResults, RESULTS_DELAY_MS)
      return
    }
    frameId = requestAnimationFrame(frame)
  }

  // Pausa al perder el foco o al ocultar la pestaña. No avanza el tiempo ni se cuentan errores.
  function pause(): void {
    if (phase !== 'countdown' && phase !== 'playing') return
    cancelAnimationFrame(frameId)
    phase = 'paused'
    input.clear()
    drawGame(ctx, state, layout, palette)
    drawPause(ctx, layout, palette)
  }

  // Reanuda con una cuenta corta; el cronómetro sigue donde se quedó.
  function resume(): void {
    // Clic o espacio: gesto válido para reanudar el audio si el navegador lo suspendió.
    errorSound.unlock()
    if (phase !== 'paused') return
    phase = 'countdown'
    countdownTotal = RESUME_COUNTDOWN_SECONDS
    countdownLabel = 'Continuamos'
    countdownStart = null
    startLoop()
  }

  function showFinalResults(): void {
    stopGame?.()
    stopGame = null
    showResults(root, getExerciseResult(state, seed, options.difficulty), {
      onRepeatNew: () => startGame(randomSeed(), options),
      onRepeatSame: () => startGame(seed, options),
      onMenu: goToMenu,
    })
  }

  // Con la partida en marcha o en cuenta regresiva el bucle ya redibuja cada fotograma.
  const themeObserver = new MutationObserver(() => {
    palette = readPalette()
    if (phase === 'paused') {
      drawGame(ctx, state, layout, palette)
      drawPause(ctx, layout, palette)
    } else if (phase === 'finished') {
      drawGame(ctx, state, layout, palette)
    }
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  const { signal } = lifetime
  window.addEventListener('blur', pause, { signal })
  document.addEventListener('visibilitychange', () => document.hidden && pause(), { signal })
  window.addEventListener('click', resume, { signal })
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code === 'Space' && !event.repeat) resume()
    },
    { signal },
  )

  startLoop()

  stopGame = () => {
    cancelAnimationFrame(frameId)
    window.clearTimeout(resultsTimer)
    lifetime.abort()
    themeObserver.disconnect()
    input.destroy()
  }
}

goToMenu()
