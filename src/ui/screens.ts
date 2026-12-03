import { describeDuration, formatDuration, formatPercent, formatRate, formatTime } from '../format.ts'
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  DURATION_STEP,
  MAX_DURATION,
  MIN_DURATION,
  clampDuration,
  parseDifficulty,
} from '../game/difficulty.ts'
import { MAX_SEED, parseSeed, randomSeed } from '../game/rng.ts'
import type { Difficulty, ExerciseOptions, ExerciseResult } from '../types.ts'
import type { Settings } from './settings.ts'
import { toggleTheme } from './theme.ts'

// Textos de cada nivel para el menú.
const DIFFICULTY_INFO: Readonly<Record<Difficulty, { readonly label: string; readonly hint: string }>> = {
  easy: { label: 'Fácil', hint: 'Camino ancho, avance lento y curvas suaves' },
  normal: { label: 'Normal', hint: 'Camino medio y curvas moderadas' },
  hard: { label: 'Difícil', hint: 'Camino estrecho, avance rápido y curvas marcadas' },
}

const ICON_ATTRIBUTES =
  'class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'

const SUN_ICON = `<svg ${ICON_ATTRIBUTES} data-icon="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`
const MOON_ICON = `<svg ${ICON_ATTRIBUTES} data-icon="moon"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`

// Botón de la esquina para cambiar entre tema claro y oscuro. Muestra el sol en el tema oscuro y
// la luna en el claro (el que se activará al pulsar); el icono lo elige el CSS según `data-theme`.
export function createThemeToggle(): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'theme-toggle'
  button.title = 'Cambiar tema'
  button.setAttribute('aria-label', 'Cambiar entre tema claro y oscuro')
  button.innerHTML = SUN_ICON + MOON_ICON
  button.addEventListener('click', () => {
    toggleTheme()
  })
  return button
}

export interface MenuActions {
  onStart: (seed: number, options: ExerciseOptions) => void
  onSoundChange: (enabled: boolean) => void
  onTestSound: () => void
  onKeyTest: () => void
  onTutorial: () => void
}

export function showMenu(container: HTMLElement, initial: Settings, actions: MenuActions): void {
  const initialDuration = clampDuration(initial.durationSeconds)
  const difficultyChoices = DIFFICULTIES.map((difficulty) => {
    return `
          <label class="choice">
            <input type="radio" name="difficulty" value="${difficulty}"${difficulty === initial.difficulty ? ' checked' : ''} aria-describedby="menu-level-hint" />
            <span class="choice-title">${DIFFICULTY_INFO[difficulty].label}</span>
          </label>`
  }).join('')

  container.innerHTML = `
    <main class="menu card">
      <header class="card-header">
        <p class="eyebrow">Práctica de coordinación bilateral</p>
        <h1>Simulador de destreza motriz</h1>
        <p class="lead">
          Controla dos bolitas a la vez y mantenlas dentro de su camino hasta llegar a la meta.
        </p>
      </header>

      <section class="hands hands--compact" aria-label="Controles">
        <div class="hand">
          <span class="hand-head"><span class="hand-dot hand-dot--left" aria-hidden="true"></span>Izquierda</span>
          <span class="keys"><kbd>A</kbd><kbd>D</kbd></span>
        </div>
        <div class="hand">
          <span class="hand-head"><span class="hand-dot hand-dot--right" aria-hidden="true"></span>Derecha</span>
          <span class="keys"><kbd>←</kbd><kbd>→</kbd></span>
        </div>
      </section>

      <form id="menu-form" class="menu-form" novalidate>
        <fieldset class="option-group">
          <legend>Nivel de dificultad</legend>
          <div class="choices">${difficultyChoices}
          </div>
          <p id="menu-level-hint" class="menu-hint">${DIFFICULTY_INFO[initial.difficulty].hint}</p>
        </fieldset>

        <div class="option-group">
          <div class="range-head">
            <label for="menu-duration">Duración</label>
            <output id="menu-duration-value" for="menu-duration">${formatDuration(initialDuration)}</output>
          </div>
          <input id="menu-duration" type="range" min="${MIN_DURATION}" max="${MAX_DURATION}" step="${DURATION_STEP}" value="${initialDuration}" />
          <div class="range-scale" aria-hidden="true">
            <span>${formatDuration(MIN_DURATION)}</span>
            <span>${formatDuration(MAX_DURATION)}</span>
          </div>
        </div>

        <details id="menu-more" class="more-options">
          <summary>Más opciones <span class="optional">sonido y semilla</span></summary>

          <div class="more-body">
            <div class="option-group">
              <div class="sound-row">
                <label class="check" for="menu-sound">
                  <input id="menu-sound" type="checkbox"${initial.sound ? ' checked' : ''} aria-describedby="menu-sound-hint" />
                  Sonido de error
                </label>
                <button type="button" id="menu-sound-test"${initial.sound ? '' : ' disabled'}>Probar sonido</button>
              </div>
              <p id="menu-sound-hint" class="menu-hint">
                Un pitido distinto para cada mano cuando una bolita se sale del camino.
              </p>
            </div>

            <div class="option-group">
              <label for="menu-seed">Semilla <span class="optional">(opcional)</span></label>
              <input id="menu-seed" type="text" inputmode="numeric" autocomplete="off" placeholder="Recorrido nuevo" aria-describedby="menu-hint menu-error" />
              <p id="menu-hint" class="menu-hint">
                Con la misma semilla, nivel y duración se repiten los mismos recorridos.
              </p>
              <p id="menu-error" class="menu-error" role="alert"></p>
            </div>
          </div>
        </details>

        <button type="submit" class="primary large">Comenzar</button>
      </form>

      <p class="menu-links">
        <button type="button" id="menu-tutorial" class="link">Hacer el tutorial</button>
        <span aria-hidden="true">·</span>
        <button type="button" id="menu-keytest" class="link">Probar teclas</button>
      </p>

      <p class="menu-note">
        Herramienta de práctica. No reproduce ni sustituye ninguna prueba oficial.
      </p>
    </main>
  `
  container.append(createThemeToggle())

  const form = container.querySelector<HTMLFormElement>('#menu-form')
  const input = container.querySelector<HTMLInputElement>('#menu-seed')
  const error = container.querySelector<HTMLElement>('#menu-error')
  const duration = container.querySelector<HTMLInputElement>('#menu-duration')
  const durationValue = container.querySelector<HTMLOutputElement>('#menu-duration-value')
  const sound = container.querySelector<HTMLInputElement>('#menu-sound')
  const soundTest = container.querySelector<HTMLButtonElement>('#menu-sound-test')
  const keyTest = container.querySelector<HTMLButtonElement>('#menu-keytest')
  const tutorial = container.querySelector<HTMLButtonElement>('#menu-tutorial')
  const more = container.querySelector<HTMLDetailsElement>('#menu-more')
  const levelHint = container.querySelector<HTMLElement>('#menu-level-hint')
  if (
    !form || !input || !error || !duration || !durationValue || !sound || !soundTest || !keyTest ||
    !tutorial || !more || !levelHint
  ) {
    throw new Error('Faltan elementos del menú')
  }
  keyTest.addEventListener('click', actions.onKeyTest)
  tutorial.addEventListener('click', actions.onTutorial)

  // Cada tarjeta solo lleva el nombre; la descripción del nivel elegido va debajo.
  form.addEventListener('change', (event) => {
    const target = event.target
    if (!(target instanceof HTMLInputElement) || target.name !== 'difficulty') return
    const difficulty = parseDifficulty(target.value)
    if (difficulty !== null) levelHint.textContent = DIFFICULTY_INFO[difficulty].hint
  })

  sound.addEventListener('change', () => {
    soundTest.disabled = !sound.checked
    actions.onSoundChange(sound.checked)
  })
  soundTest.addEventListener('click', actions.onTestSound)

  // El valor se muestra como m:ss; para lectores de pantalla se dice en palabras.
  const showDuration = (): void => {
    const seconds = clampDuration(Number(duration.value))
    durationValue.textContent = formatDuration(seconds)
    duration.setAttribute('aria-valuetext', describeDuration(seconds))
  }
  showDuration()
  duration.addEventListener('input', showDuration)

  // Lo elegido en el formulario. Un valor ausente o raro se corrige al por defecto.
  const readOptions = (): ExerciseOptions => {
    const checked = form.querySelector<HTMLInputElement>('input[name="difficulty"]:checked')
    return {
      durationSeconds: clampDuration(Number(duration.value)),
      difficulty: parseDifficulty(checked?.value) ?? DEFAULT_DIFFICULTY,
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const text = input.value.trim()
    if (text === '') {
      actions.onStart(randomSeed(), readOptions())
      return
    }
    const seed = parseSeed(text)
    if (seed === null) {
      error.textContent = `La semilla debe ser un número entero entre 0 y ${MAX_SEED}.`
      more.open = true // el error está dentro de «Más opciones»
      input.focus()
      return
    }
    actions.onStart(seed, readOptions())
  })

  input.addEventListener('input', () => {
    error.textContent = ''
  })
}

export interface ResultsActions {
  onRepeatNew: () => void
  onRepeatSame: () => void
  onMenu: () => void
}

// Pantalla de resultados: errores, errores por minuto, % dentro y tiempo fuera del camino por mano,
// con el nivel, la duración y la semilla usados (los tres definen el recorrido).
export function showResults(container: HTMLElement, result: ExerciseResult, actions: ResultsActions): void {
  const { left, right } = result.hands
  const clean = result.totalErrors === 0
  const cleanClass = clean ? ' is-clean' : ''
  container.innerHTML = `
    <main class="results card">
      <header class="card-header">
        <p class="eyebrow">Ejercicio completado</p>
        <h1>Resultados</h1>
        <p class="lead">Nivel ${DIFFICULTY_INFO[result.difficulty].label} · ${formatDuration(result.durationSeconds)} de duración</p>
      </header>

      <section class="stats" aria-label="Resumen">
        <div class="stat">
          <span class="stat-label">Errores</span>
          <span class="stat-value${cleanClass}">${result.totalErrors}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Errores por minuto</span>
          <span class="stat-value${cleanClass}">${formatRate(result.errorsPerMinute)}</span>
        </div>
      </section>

      <table class="results-table">
        <caption class="sr-only">Resultados por mano</caption>
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">Medida</span></th>
            <th scope="col"><span class="hand-dot hand-dot--left" aria-hidden="true"></span>Izquierda</th>
            <th scope="col"><span class="hand-dot hand-dot--right" aria-hidden="true"></span>Derecha</th>
          </tr>
        </thead>
        <tbody>
          <tr><th scope="row">Errores</th><td>${left.errors}</td><td>${right.errors}</td></tr>
          <tr><th scope="row">Errores por minuto</th><td>${formatRate(left.errorsPerMinute)}</td><td>${formatRate(right.errorsPerMinute)}</td></tr>
          <tr><th scope="row">Tiempo dentro</th><td>${formatPercent(left.percentInside)}</td><td>${formatPercent(right.percentInside)}</td></tr>
          <tr><th scope="row">Tiempo fuera</th><td>${formatTime(left.timeOutsideSeconds)}</td><td>${formatTime(right.timeOutsideSeconds)}</td></tr>
        </tbody>
      </table>

      <p class="results-seed">Semilla <span class="seed-value">${result.seed}</span></p>

      <div class="results-actions">
        <button type="button" id="repeat-new" class="primary large">Nuevos recorridos</button>
        <button type="button" id="repeat-same">Misma semilla</button>
        <button type="button" id="back-to-menu">Volver al menú</button>
      </div>
    </main>
  `
  container.append(createThemeToggle())

  const bind = (id: string, handler: () => void): void => {
    const button = container.querySelector<HTMLButtonElement>(id)
    if (!button) throw new Error(`Falta el botón ${id}`)
    button.addEventListener('click', handler)
  }
  bind('#repeat-new', actions.onRepeatNew)
  bind('#repeat-same', actions.onRepeatSame)
  bind('#back-to-menu', actions.onMenu)
}
