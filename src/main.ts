import './ui/styles.css'
import { createGameConfig, createWarmupConfig } from './game/difficulty.ts'
import { randomSeed } from './game/rng.ts'
import { startGameSession } from './game/session.ts'
import { getExerciseResult } from './game/simulation.ts'
import { createErrorSound } from './game/sound.ts'
import { showKeyTest } from './ui/keytest-screen.ts'
import { showMenu, showResults } from './ui/screens.ts'
import { loadSettings, updateSettings } from './ui/settings.ts'
import { initTheme } from './ui/theme.ts'
import { showTutorial, type TutorialView } from './ui/tutorial.ts'
import type { ExerciseOptions } from './types.ts'

initTheme()

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')
const root: HTMLDivElement = app

// Un solo sonido para toda la sesión. El audio no se crea hasta el primer `unlock()`, que se llama
// desde un gesto del usuario (el clic de empezar o de reanudar): antes el navegador no lo deja sonar.
const errorSound = createErrorSound()
errorSound.setEnabled(loadSettings().sound)

// Libera lo que haya dejado la pantalla en curso (partida o prueba de teclas).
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
    onTutorial: () => goToTutorial({ step: 'keys' }),
  })
}

function goToTutorial(view: TutorialView): void {
  stopGame?.()
  errorSound.unlock() // se llega desde un clic: deja el audio listo para el calentamiento
  stopGame = showTutorial(root, view, { onWarmup: startWarmup, onExit: goToMenu })
}

// Calentamiento del tutorial: una partida corta y fácil que no da resultados. Al acabar se vuelve al
// cierre del tutorial con un resumen.
function startWarmup(): void {
  stopGame?.()
  errorSound.unlock()

  const seed = randomSeed()
  stopGame = startGameSession({
    container: root,
    seed,
    config: createWarmupConfig(),
    sound: errorSound,
    onFinish: (state) => {
      const { totalErrors, hands } = getExerciseResult(state, seed, 'easy')
      goToTutorial({
        step: 'done',
        warmup: {
          errors: totalErrors,
          percentInside: (hands.left.percentInside + hands.right.percentInside) / 2,
        },
      })
    },
  })
}

function goToKeyTest(): void {
  stopGame?.()
  stopGame = showKeyTest(root, goToMenu)
}

function startGame(seed: number, options: ExerciseOptions): void {
  stopGame?.()
  errorSound.unlock() // se llega aquí desde un clic: el navegador permite activar el audio

  stopGame = startGameSession({
    container: root,
    seed,
    config: createGameConfig(options),
    sound: errorSound,
    onFinish: (state) => {
      stopGame?.()
      stopGame = null
      showResults(root, getExerciseResult(state, seed, options.difficulty), {
        onRepeatNew: () => startGame(randomSeed(), options),
        onRepeatSame: () => startGame(seed, options),
        onMenu: goToMenu,
      })
    },
  })
}

goToMenu()
