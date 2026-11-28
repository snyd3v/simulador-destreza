import '../ui/styles.css'

const KEY_LABELS: Readonly<Record<string, string>> = {
  KeyA: 'A',
  KeyD: 'D',
  ArrowLeft: '←',
  ArrowRight: '→',
}

const BLOCKED_CODES: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'])

const COMBOS: readonly (readonly string[])[] = [
  ['KeyA', 'ArrowLeft'],
  ['KeyD', 'ArrowRight'],
  ['KeyA', 'ArrowRight'],
  ['KeyD', 'ArrowLeft'],
  ['KeyA', 'KeyD', 'ArrowLeft'],
  ['KeyA', 'KeyD', 'ArrowRight'],
  ['KeyA', 'ArrowLeft', 'ArrowRight'],
  ['KeyD', 'ArrowLeft', 'ArrowRight'],
  ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'],
]

const comboLabel = (combo: readonly string[]): string =>
  combo.map((code) => KEY_LABELS[code] ?? code).join(' + ')

const comboId = (combo: readonly string[]): string => combo.join('+')

const pressed = new Set<string>()
const verified = new Set<string>()
let maxSimultaneous = 0

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')

app.innerHTML = `
  <main class="kt card">
    <h1>Prueba de teclado</h1>
    <p>Mantén pulsadas las combinaciones de la lista. Si una no se marca, tu teclado la bloquea (ghosting).</p>

    <h2>Teclas pulsadas ahora</h2>
    <p class="kt-pressed" id="pressed">—</p>
    <p>Simultáneas: <strong id="count">0</strong> · Máximo detectado: <strong id="max">0</strong></p>

    <h2>Combinaciones</h2>
    <ul class="kt-combos" id="combos"></ul>

    <button type="button" id="reset">Reiniciar prueba</button>
  </main>
`

const pressedEl = document.querySelector<HTMLElement>('#pressed')
const countEl = document.querySelector<HTMLElement>('#count')
const maxEl = document.querySelector<HTMLElement>('#max')
const combosEl = document.querySelector<HTMLUListElement>('#combos')
const resetEl = document.querySelector<HTMLButtonElement>('#reset')
if (!pressedEl || !countEl || !maxEl || !combosEl || !resetEl) {
  throw new Error('Faltan elementos de la página de prueba')
}

const comboItems = new Map<string, HTMLLIElement>()
for (const combo of COMBOS) {
  const item = document.createElement('li')
  item.textContent = comboLabel(combo)
  combosEl.appendChild(item)
  comboItems.set(comboId(combo), item)
}

function render(): void {
  const codes = [...pressed]
  pressedEl!.textContent = codes.length > 0 ? codes.join('  ') : '—'
  countEl!.textContent = String(codes.length)
  maxEl!.textContent = String(maxSimultaneous)

  for (const combo of COMBOS) {
    const item = comboItems.get(comboId(combo))
    if (!item) continue
    const active = combo.every((code) => pressed.has(code))
    item.classList.toggle('ok', verified.has(comboId(combo)))
    item.classList.toggle('active', active)
  }
}

function updateVerified(): void {
  for (const combo of COMBOS) {
    if (combo.every((code) => pressed.has(code))) verified.add(comboId(combo))
  }
}

window.addEventListener('keydown', (event: KeyboardEvent) => {
  if (BLOCKED_CODES.has(event.code)) event.preventDefault()
  pressed.add(event.code)
  maxSimultaneous = Math.max(maxSimultaneous, pressed.size)
  updateVerified()
  render()
})

window.addEventListener('keyup', (event: KeyboardEvent) => {
  pressed.delete(event.code)
  render()
})

// Si la ventana pierde el foco no llegan los keyup: se descartan las teclas.
window.addEventListener('blur', () => {
  pressed.clear()
  render()
})

resetEl.addEventListener('click', () => {
  pressed.clear()
  verified.clear()
  maxSimultaneous = 0
  render()
  resetEl.blur()
})

render()
