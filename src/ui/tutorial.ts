import { WARMUP_SECONDS } from '../game/difficulty.ts'
import { TEST_KEYS, createKeyTest, isTestKey } from '../game/keytest.ts'
import { renderHands } from './keytest-screen.ts'
import { createThemeToggle } from './screens.ts'

// Pasos del tutorial. `done` solo se alcanza al terminar (o saltar) el calentamiento.
export type TutorialStep = 'keys' | 'both' | 'warmup' | 'done'

export const TUTORIAL_STEPS: readonly TutorialStep[] = ['keys', 'both', 'warmup', 'done']

// Pasos con contador («Paso 2 de 3»); el último es el cierre.
export const GUIDED_STEPS = 3

export function nextStep(step: TutorialStep): TutorialStep {
  const index = TUTORIAL_STEPS.indexOf(step)
  return TUTORIAL_STEPS[Math.min(index + 1, TUTORIAL_STEPS.length - 1)]
}

export function previousStep(step: TutorialStep): TutorialStep {
  const index = TUTORIAL_STEPS.indexOf(step)
  return TUTORIAL_STEPS[Math.max(index - 1, 0)]
}

// Número de paso para mostrar (1 a 3), o null en el cierre.
export function stepNumber(step: TutorialStep): number | null {
  const index = TUTORIAL_STEPS.indexOf(step)
  return index < GUIDED_STEPS ? index + 1 : null
}

// Cómo fue el calentamiento, para el mensaje de cierre.
export interface WarmupSummary {
  readonly errors: number
  readonly percentInside: number
}

export function describeWarmup(summary: WarmupSummary | undefined): string {
  if (summary === undefined) {
    return 'Ya sabes lo básico. Cuando quieras, elige nivel y duración en el menú y empieza.'
  }
  const percent = Math.round(summary.percentInside)
  const errors =
    summary.errors === 0
      ? 'Sin ningún error'
      : summary.errors === 1
        ? 'Con 1 error'
        : `Con ${summary.errors} errores`
  return `${errors} y dentro del camino el ${percent} % del tiempo. El calentamiento no cuenta como ejercicio.`
}

export function keysStatus(tried: number): string {
  return tried >= TEST_KEYS.length
    ? '¡Perfecto! Ya conoces las cuatro teclas.'
    : `Teclas probadas: ${tried} de ${TEST_KEYS.length}`
}

export function bothStatus(pairs: number): string {
  if (pairs === 0) return 'Pulsa una tecla de cada mano a la vez.'
  const plural = pairs === 1 ? 'pareja' : 'parejas'
  return `¡Muy bien! Has conseguido ${pairs} ${plural} de teclas a la vez. Para comprobar todas, usa «Probar teclas» en el menú.`
}

export interface TutorialView {
  readonly step: TutorialStep
  readonly warmup?: WarmupSummary
}

export interface TutorialActions {
  onWarmup: () => void
  onExit: () => void
}

function stepBody(view: TutorialView): string {
  switch (view.step) {
    case 'keys':
      return `
        <h2>Tus manos y sus teclas</h2>
        <p class="lead">
          Controlas dos bolitas a la vez. La mano izquierda mueve la bolita de la izquierda con
          <strong>A</strong> y <strong>D</strong>; la derecha mueve la otra con <strong>←</strong> y <strong>→</strong>.
          Pulsa cada tecla para probarla.
        </p>
        <section class="hands" aria-label="Teclas del juego">${renderHands()}</section>
        <p id="tut-status" class="kt-verdict-text" role="status"></p>`
    case 'both':
      return `
        <h2>Las dos manos a la vez</h2>
        <p class="lead">
          Lo difícil es mover las dos bolitas al mismo tiempo. Mantén pulsada una tecla de cada mano, por
          ejemplo <strong>A</strong> y <strong>←</strong>.
        </p>
        <section class="hands" aria-label="Teclas del juego">${renderHands()}</section>
        <p id="tut-status" class="kt-verdict-text" role="status"></p>`
    case 'warmup':
      return `
        <h2>Calentamiento</h2>
        <p class="lead">
          Practica ${WARMUP_SECONDS} segundos en nivel Fácil. Las bolitas suben solas: tú solo corriges a
          izquierda y derecha para mantenerlas dentro del camino. Si una se sale, oirás un pitido (con el
          sonido activado).
        </p>
        <p class="menu-hint">No cuenta como ejercicio ni guarda resultados.</p>`
    case 'done':
      return `
        <h2>¡Listo!</h2>
        <p class="lead">${describeWarmup(view.warmup)}</p>`
  }
}

function stepActions(step: TutorialStep): string {
  switch (step) {
    case 'keys':
      return '<button type="button" id="tut-next" class="primary">Siguiente</button>'
    case 'both':
      return `<button type="button" id="tut-prev">Anterior</button>
        <button type="button" id="tut-next" class="primary">Siguiente</button>`
    case 'warmup':
      return `<button type="button" id="tut-prev">Anterior</button>
        <button type="button" id="tut-warmup" class="primary">Empezar calentamiento</button>`
    case 'done':
      return `<button type="button" id="tut-warmup">Repetir calentamiento</button>
        <button type="button" id="tut-menu" class="primary">Ir al menú</button>`
  }
}

// Tutorial corto: las teclas, las dos manos a la vez, un calentamiento y el cierre. Devuelve la
// función que quita sus escuchas de teclado; hay que llamarla al salir de la pantalla.
export function showTutorial(container: HTMLElement, view: TutorialView, actions: TutorialActions): () => void {
  let step = view.step
  const seen = new Set<string>() // teclas probadas en el paso 1
  const test = createKeyTest() // combinaciones del paso 2
  const down = new Set<string>()

  const lifetime = new AbortController()
  const { signal } = lifetime

  // Lo que cambia con cada tecla (iluminar, contador): sin repintar la pantalla, para no perder el foco.
  const update = (): void => {
    for (const el of container.querySelectorAll<HTMLElement>('kbd[data-code]')) {
      const code = el.dataset.code ?? ''
      el.classList.toggle('is-down', down.has(code))
      el.classList.toggle('is-seen', step === 'keys' && seen.has(code))
    }
    const status = container.querySelector<HTMLElement>('#tut-status')
    if (!status) return
    const text =
      step === 'keys'
        ? keysStatus(seen.size)
        : bothStatus(test.snapshot().verdict.essentialVerified)
    if (status.textContent !== text) status.textContent = text
  }

  const render = (): void => {
    const number = stepNumber(step)
    const dots = Array.from({ length: GUIDED_STEPS }, (_, i) => {
      const current = number === i + 1
      const done = number === null || i + 1 < (number ?? 0)
      return `<li class="${current ? 'is-current' : done ? 'is-done' : ''}"${current ? ' aria-current="step"' : ''}></li>`
    }).join('')

    container.innerHTML = `
      <main class="tutorial kt card">
        <header class="card-header">
          <p class="eyebrow">${number === null ? 'Tutorial' : `Tutorial · Paso ${number} de ${GUIDED_STEPS}`}</p>
          <h1>Aprende a jugar</h1>
          <ol class="tutorial-steps" aria-label="Progreso del tutorial">${dots}</ol>
        </header>
        ${stepBody({ step, warmup: view.warmup })}
        <div class="tutorial-actions">${stepActions(step)}</div>
        <p class="menu-note"><button type="button" id="tut-exit" class="link">Salir del tutorial</button></p>
      </main>
    `
    container.append(createThemeToggle())

    const on = (id: string, handler: () => void): void => {
      container.querySelector<HTMLButtonElement>(id)?.addEventListener('click', handler)
    }
    on('#tut-next', () => go(nextStep(step)))
    on('#tut-prev', () => go(previousStep(step)))
    on('#tut-warmup', actions.onWarmup)
    on('#tut-menu', actions.onExit)
    on('#tut-exit', actions.onExit)
    update()
  }

  const go = (next: TutorialStep): void => {
    step = next
    down.clear()
    render()
  }

  // Solo en los pasos de teclas se leen las del juego; se bloquea el desplazamiento de las flechas.
  const listening = (): boolean => step === 'keys' || step === 'both'
  window.addEventListener(
    'keydown',
    (event) => {
      if (!listening() || !isTestKey(event.code)) return
      event.preventDefault()
      down.add(event.code)
      seen.add(event.code)
      test.keyDown(event.code)
      update()
    },
    { signal },
  )
  window.addEventListener(
    'keyup',
    (event) => {
      if (!isTestKey(event.code)) return
      down.delete(event.code)
      test.keyUp(event.code)
      update()
    },
    { signal },
  )
  // Al perder el foco no llegan los keyup: se sueltan todas las teclas.
  window.addEventListener(
    'blur',
    () => {
      down.clear()
      test.releaseAll()
      update()
    },
    { signal },
  )

  render()
  return () => lifetime.abort()
}
