import {
  TEST_KEYS,
  createKeyTest,
  isTestKey,
  type KeyTestSnapshot,
  type KeyTestVerdict,
} from '../game/keytest.ts'
import { createThemeToggle } from './screens.ts'

export interface VerdictText {
  readonly title: string
  readonly text: string
}

export function describeVerdict(verdict: KeyTestVerdict): VerdictText {
  if (verdict.status === 'pending') {
    return {
      title: 'Pulsa dos teclas a la vez',
      text: 'Una de cada mano, por ejemplo A y ←. Mantenlas pulsadas un instante.',
    }
  }
  if (verdict.status === 'in-progress') {
    const missing = verdict.missing.map((combo) => combo.label).join(', ')
    return {
      title: `Vas ${verdict.essentialVerified} de ${verdict.essentialTotal}`,
      text:
        `Faltan: ${missing}. Si mantienes las dos teclas y no se marca, tu teclado no las detecta ` +
        'a la vez (ghosting) y podrías tener problemas para jugar con ellas.',
    }
  }
  const extras =
    verdict.extraVerified === verdict.extraTotal
      ? ' También detecta tres y cuatro teclas a la vez.'
      : verdict.extraVerified > 0
        ? ` Combinaciones de tres y cuatro teclas: ${verdict.extraVerified} de ${verdict.extraTotal} (opcional).`
        : ' Las combinaciones de tres y cuatro teclas son opcionales.'
  return {
    title: 'Tu teclado sirve para jugar',
    text: `Detecta una tecla de cada mano a la vez.${extras}`,
  }
}

const HAND_NAMES = { left: 'Mano izquierda', right: 'Mano derecha' } as const

// Las cuatro teclas del juego agrupadas por mano. Cada `<kbd>` lleva su `event.code` en `data-code`
// para que la pantalla que lo use pueda iluminarlo al pulsarla.
export function renderHands(): string {
  return (['left', 'right'] as const)
    .map((hand) => {
      const keys = TEST_KEYS.filter((key) => key.hand === hand)
        .map((key) => `<kbd data-code="${key.code}">${key.label}</kbd>`)
        .join('')
      return `
        <div class="hand">
          <span class="hand-head"><span class="hand-dot hand-dot--${hand}" aria-hidden="true"></span>${HAND_NAMES[hand]}</span>
          <span class="keys">${keys}</span>
        </div>`
    })
    .join('')
}

function comboItems(snapshot: KeyTestSnapshot, essential: boolean): string {
  return snapshot.combos
    .filter((state) => state.combo.essential === essential)
    .map((state) => {
      const classes = [state.verified ? 'ok' : '', state.active ? 'active' : ''].filter(Boolean).join(' ')
      const mark = state.verified
        ? '<span class="kt-check" aria-hidden="true">✓</span><span class="sr-only"> conseguida</span>'
        : ''
      return `<li${classes ? ` class="${classes}"` : ''}><span>${state.combo.label}</span>${mark}</li>`
    })
    .join('')
}

export function showKeyTest(container: HTMLElement, onBack: () => void): () => void {
  const hands = renderHands()

  container.innerHTML = `
    <main class="kt card">
      <header class="card-header">
        <p class="eyebrow">Antes de empezar</p>
        <h1>Probar teclas</h1>
        <p class="lead">
          Pulsa las teclas del juego. Mantén una de cada mano a la vez para comprobar que tu teclado
          las detecta juntas.
        </p>
      </header>

      <section class="hands" aria-label="Teclas del juego">${hands}
      </section>

      <div id="kt-verdict" class="kt-verdict" role="status" data-status="pending">
        <p class="kt-verdict-title"></p>
        <p class="kt-verdict-text"></p>
      </div>

      <section class="kt-group">
        <h2>Una tecla de cada mano</h2>
        <ul id="kt-essential" class="kt-combos"></ul>
      </section>

      <section class="kt-group">
        <h2>Tres y cuatro teclas <span class="optional">(opcional)</span></h2>
        <ul id="kt-extra" class="kt-combos"></ul>
      </section>

      <p class="menu-hint">Máximo detectado a la vez: <strong id="kt-max">0</strong> teclas</p>

      <div class="kt-actions">
        <button type="button" id="kt-reset">Reiniciar prueba</button>
        <button type="button" id="kt-back" class="primary">Volver al menú</button>
      </div>
    </main>
  `
  container.append(createThemeToggle())

  const verdictBox = container.querySelector<HTMLElement>('#kt-verdict')
  const verdictTitle = container.querySelector<HTMLElement>('.kt-verdict-title')
  const verdictText = container.querySelector<HTMLElement>('.kt-verdict-text')
  const essentialList = container.querySelector<HTMLUListElement>('#kt-essential')
  const extraList = container.querySelector<HTMLUListElement>('#kt-extra')
  const maxEl = container.querySelector<HTMLElement>('#kt-max')
  const resetButton = container.querySelector<HTMLButtonElement>('#kt-reset')
  const backButton = container.querySelector<HTMLButtonElement>('#kt-back')
  if (
    !verdictBox || !verdictTitle || !verdictText || !essentialList || !extraList || !maxEl ||
    !resetButton || !backButton
  ) {
    throw new Error('Faltan elementos de la pantalla de prueba de teclas')
  }
  const keyElements = new Map(
    [...container.querySelectorAll<HTMLElement>('kbd[data-code]')].map((el) => [el.dataset.code ?? '', el]),
  )

  const test = createKeyTest()
  let lastVerdict = ''

  const render = (): void => {
    const snapshot = test.snapshot()
    const down = new Set(snapshot.pressed.map((key) => key.code))
    for (const [code, el] of keyElements) el.classList.toggle('is-down', down.has(code))

    essentialList.innerHTML = comboItems(snapshot, true)
    extraList.innerHTML = comboItems(snapshot, false)
    maxEl.textContent = String(snapshot.maxSimultaneous)

    // El mensaje solo se reescribe si cambia, para que el lector de pantalla no lo repita a cada tecla.
    const { title, text } = describeVerdict(snapshot.verdict)
    const key = `${snapshot.verdict.status}|${title}|${text}`
    if (key !== lastVerdict) {
      lastVerdict = key
      verdictBox.dataset.status = snapshot.verdict.status
      verdictTitle.textContent = title
      verdictText.textContent = text
    }
  }

  const lifetime = new AbortController()
  const { signal } = lifetime
  // Se bloquea el comportamiento del navegador (desplazar con las flechas) solo para las teclas del juego.
  window.addEventListener(
    'keydown',
    (event) => {
      if (!isTestKey(event.code)) return
      event.preventDefault()
      test.keyDown(event.code)
      render()
    },
    { signal },
  )
  window.addEventListener(
    'keyup',
    (event) => {
      if (!isTestKey(event.code)) return
      test.keyUp(event.code)
      render()
    },
    { signal },
  )
  // Al perder el foco no llegan los keyup: se sueltan todas las teclas.
  window.addEventListener(
    'blur',
    () => {
      test.releaseAll()
      render()
    },
    { signal },
  )

  resetButton.addEventListener('click', () => {
    test.reset()
    render()
    resetButton.blur() // para que Espacio o Intro no lo vuelvan a pulsar durante la prueba
  })
  backButton.addEventListener('click', onBack)

  render()
  return () => lifetime.abort()
}
