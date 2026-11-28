import type { Direction, Hand } from '../types.ts'

// Teclas de cada mano, por `event.code`.
const HAND_KEYS: Readonly<Record<Hand, { readonly negative: string; readonly positive: string }>> = {
  left: { negative: 'KeyA', positive: 'KeyD' },
  right: { negative: 'ArrowLeft', positive: 'ArrowRight' },
}

// Teclas cuyo comportamiento del navegador (scroll, clic en botón) se bloquea durante el ejercicio.
const CAPTURED_CODES: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
])

export interface Input {
  direction(hand: Hand): Direction
  setCapturing(capturing: boolean): void
  clear(): void
  destroy(): void
}

function isKeyboardEvent(event: Event): event is KeyboardEvent {
  return typeof (event as Partial<KeyboardEvent>).code === 'string'
}

// Mantiene el conjunto de teclas pulsadas; el juego lo consulta en cada fotograma.
export function createInput(target: EventTarget = window): Input {
  const pressed = new Set<string>()
  let capturing = false
  const controller = new AbortController()
  const { signal } = controller

  target.addEventListener(
    'keydown',
    (event) => {
      if (!isKeyboardEvent(event)) return
      if (capturing && CAPTURED_CODES.has(event.code)) event.preventDefault()
      pressed.add(event.code)
    },
    { signal },
  )

  target.addEventListener(
    'keyup',
    (event) => {
      if (!isKeyboardEvent(event)) return
      if (capturing && CAPTURED_CODES.has(event.code)) event.preventDefault()
      pressed.delete(event.code)
    },
    { signal },
  )

  // Al perder el foco no llegan los keyup: sin esto quedarían teclas "pegadas".
  target.addEventListener('blur', () => pressed.clear(), { signal })

  return {
    // Si una mano tiene las dos teclas pulsadas gana la última que se pulsó. El Set conserva el
    // orden de inserción y la repetición del sistema no reordena, así que basta recorrerlo.
    direction(hand) {
      const keys = HAND_KEYS[hand]
      let direction: Direction = 0
      for (const code of pressed) {
        if (code === keys.negative) direction = -1
        else if (code === keys.positive) direction = 1
      }
      return direction
    },
    setCapturing(value) {
      capturing = value
    },
    clear() {
      pressed.clear()
    },
    destroy() {
      controller.abort()
      pressed.clear()
    },
  }
}
