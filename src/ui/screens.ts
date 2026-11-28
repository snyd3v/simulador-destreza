import { formatPercent, formatTime } from '../format.ts'
import { MAX_SEED, parseSeed, randomSeed } from '../game/rng.ts'
import type { ExerciseResult } from '../types.ts'

// Menú inicial: instrucciones, semilla opcional y botón de comenzar.
// Llama a `onStart` con la semilla escrita, o con una aleatoria si el campo está vacío.
export function showMenu(container: HTMLElement, onStart: (seed: number) => void): void {
  container.innerHTML = `
    <main class="menu">
      <h1>Simulador de destreza motriz</h1>
      <p>
        Controla dos bolitas a la vez y mantenlas dentro de su camino hasta llegar a la meta.
        Si una se sale, se cuenta un error y el ejercicio continúa.
      </p>

      <ul class="menu-controls">
        <li><strong>Mano izquierda</strong> <kbd>A</kbd> <kbd>D</kbd></li>
        <li><strong>Mano derecha</strong> <kbd>←</kbd> <kbd>→</kbd></li>
      </ul>

      <form id="menu-form" novalidate>
        <label for="menu-seed">Semilla (opcional)</label>
        <input id="menu-seed" type="text" inputmode="numeric" autocomplete="off" placeholder="Recorrido nuevo" />
        <p class="menu-hint">
          Con la misma semilla se repiten los mismos recorridos, útil para comparar tiempos.
        </p>
        <p id="menu-error" class="menu-error" role="alert"></p>
        <button type="submit" class="primary">Comenzar</button>
      </form>

      <p class="menu-note">
        Herramienta de práctica. No reproduce ni sustituye ninguna prueba oficial.
      </p>
    </main>
  `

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
  container.innerHTML = `
    <main class="results">
      <h1>Resultados</h1>
      <p class="results-total">
        Tiempo total <strong>${formatTime(result.timeSeconds)}</strong>
        · Errores <strong>${result.totalErrors}</strong>
      </p>

      <table class="results-table">
        <thead>
          <tr><th></th><th>Mano izquierda</th><th>Mano derecha</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Tiempo</th><td>${formatTime(left.timeSeconds)}</td><td>${formatTime(right.timeSeconds)}</td></tr>
          <tr><th scope="row">Errores</th><td>${left.errors}</td><td>${right.errors}</td></tr>
          <tr><th scope="row">Tiempo dentro</th><td>${formatPercent(left.percentInside)}</td><td>${formatPercent(right.percentInside)}</td></tr>
        </tbody>
      </table>

      <p class="results-seed">Semilla <strong>${result.seed}</strong></p>

      <div class="results-actions">
        <button type="button" id="repeat-new" class="primary">Nuevos recorridos</button>
        <button type="button" id="repeat-same">Misma semilla</button>
        <button type="button" id="back-to-menu">Volver al menú</button>
      </div>
    </main>
  `

  const bind = (id: string, handler: () => void): void => {
    const button = container.querySelector<HTMLButtonElement>(id)
    if (!button) throw new Error(`Falta el botón ${id}`)
    button.addEventListener('click', handler)
  }
  bind('#repeat-new', actions.onRepeatNew)
  bind('#repeat-same', actions.onRepeatSame)
  bind('#back-to-menu', actions.onMenu)
}
