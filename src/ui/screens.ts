import { formatPercent, formatTime } from '../format.ts'
import { MAX_SEED, parseSeed, randomSeed } from '../game/rng.ts'
import type { ExerciseResult } from '../types.ts'
import { toggleTheme } from './theme.ts'

const ICON_ATTRIBUTES =
  'class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'

const SUN_ICON = `<svg ${ICON_ATTRIBUTES} data-icon="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`
const MOON_ICON = `<svg ${ICON_ATTRIBUTES} data-icon="moon"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`

// Botón de la esquina para cambiar entre tema claro y oscuro. Muestra el sol en el tema oscuro y
// la luna en el claro (el que se activará al pulsar); el icono lo elige el CSS según `data-theme`.
function createThemeToggle(): HTMLButtonElement {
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

// Menú inicial: instrucciones, semilla opcional y botón de comenzar.
// Llama a `onStart` con la semilla escrita, o con una aleatoria si el campo está vacío.
export function showMenu(container: HTMLElement, onStart: (seed: number) => void): void {
  container.innerHTML = `
    <main class="menu card">
      <header class="card-header">
        <p class="eyebrow">Práctica de coordinación bilateral</p>
        <h1>Simulador de destreza motriz</h1>
        <p class="lead">
          Controla dos bolitas a la vez y mantenlas dentro de su camino hasta llegar a la meta.
          Si una se sale, se cuenta un error y el ejercicio continúa.
        </p>
      </header>

      <section class="hands" aria-label="Controles">
        <div class="hand">
          <span class="hand-head"><span class="hand-dot hand-dot--left" aria-hidden="true"></span>Mano izquierda</span>
          <span class="keys"><kbd>A</kbd><kbd>D</kbd></span>
        </div>
        <div class="hand">
          <span class="hand-head"><span class="hand-dot hand-dot--right" aria-hidden="true"></span>Mano derecha</span>
          <span class="keys"><kbd>←</kbd><kbd>→</kbd></span>
        </div>
      </section>

      <form id="menu-form" class="menu-form" novalidate>
        <label for="menu-seed">Semilla <span class="optional">(opcional)</span></label>
        <input id="menu-seed" type="text" inputmode="numeric" autocomplete="off" placeholder="Recorrido nuevo" aria-describedby="menu-hint menu-error" />
        <p id="menu-hint" class="menu-hint">
          Con la misma semilla se repiten los mismos recorridos, útil para comparar tiempos.
        </p>
        <p id="menu-error" class="menu-error" role="alert"></p>
        <button type="submit" class="primary large">Comenzar</button>
      </form>

      <p class="menu-note">
        Herramienta de práctica. No reproduce ni sustituye ninguna prueba oficial.
      </p>
    </main>
  `
  container.append(createThemeToggle())

  const form = container.querySelector<HTMLFormElement>('#menu-form')
  const input = container.querySelector<HTMLInputElement>('#menu-seed')
  const error = container.querySelector<HTMLElement>('#menu-error')
  if (!form || !input || !error) throw new Error('Faltan elementos del menú')

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const text = input.value.trim()
    if (text === '') {
      onStart(randomSeed())
      return
    }
    const seed = parseSeed(text)
    if (seed === null) {
      error.textContent = `La semilla debe ser un número entero entre 0 y ${MAX_SEED}.`
      input.focus()
      return
    }
    onStart(seed)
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

// Pantalla de resultados: tiempos, errores y % dentro del camino por mano, con la semilla usada.
export function showResults(container: HTMLElement, result: ExerciseResult, actions: ResultsActions): void {
  const { left, right } = result.hands
  const clean = result.totalErrors === 0
  container.innerHTML = `
    <main class="results card">
      <header class="card-header">
        <p class="eyebrow">Ejercicio completado</p>
        <h1>Resultados</h1>
      </header>

      <section class="stats" aria-label="Resumen">
        <div class="stat">
          <span class="stat-label">Tiempo total</span>
          <span class="stat-value">${formatTime(result.timeSeconds)}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Errores</span>
          <span class="stat-value${clean ? ' is-clean' : ''}">${result.totalErrors}</span>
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
          <tr><th scope="row">Tiempo</th><td>${formatTime(left.timeSeconds)}</td><td>${formatTime(right.timeSeconds)}</td></tr>
          <tr><th scope="row">Errores</th><td>${left.errors}</td><td>${right.errors}</td></tr>
          <tr><th scope="row">Tiempo dentro</th><td>${formatPercent(left.percentInside)}</td><td>${formatPercent(right.percentInside)}</td></tr>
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
