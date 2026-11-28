import { MAX_SEED, parseSeed, randomSeed } from '../game/rng.ts'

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
