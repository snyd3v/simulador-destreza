import type { Hand } from '../types.ts'

export interface TestKey {
  readonly code: string // event.code
  readonly label: string
  readonly hand: Hand
}

// Las cuatro teclas del juego, en el orden en que se muestran.
export const TEST_KEYS: readonly TestKey[] = [
  { code: 'KeyA', label: 'A', hand: 'left' },
  { code: 'KeyD', label: 'D', hand: 'left' },
  { code: 'ArrowLeft', label: '←', hand: 'right' },
  { code: 'ArrowRight', label: '→', hand: 'right' },
]

const KEY_BY_CODE: ReadonlyMap<string, TestKey> = new Map(TEST_KEYS.map((key) => [key.code, key]))

export function isTestKey(code: string): boolean {
  return KEY_BY_CODE.has(code)
}

export interface Combo {
  readonly id: string
  readonly codes: readonly string[]
  readonly label: string
  readonly essential: boolean
}

function combo(codes: readonly string[], essential: boolean): Combo {
  return {
    id: codes.join('+'),
    codes,
    label: codes.map((code) => KEY_BY_CODE.get(code)?.label ?? code).join(' + '),
    essential,
  }
}

export const COMBOS: readonly Combo[] = [
  combo(['KeyA', 'ArrowLeft'], true),
  combo(['KeyD', 'ArrowRight'], true),
  combo(['KeyA', 'ArrowRight'], true),
  combo(['KeyD', 'ArrowLeft'], true),
  combo(['KeyA', 'KeyD', 'ArrowLeft'], false),
  combo(['KeyA', 'KeyD', 'ArrowRight'], false),
  combo(['KeyA', 'ArrowLeft', 'ArrowRight'], false),
  combo(['KeyD', 'ArrowLeft', 'ArrowRight'], false),
  combo(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'], false),
]

// pending: aún no se ha pulsado nada. in-progress: faltan combinaciones esenciales. ok: se han
// conseguido las cuatro esenciales, así que el teclado sirve para jugar.
export type KeyTestStatus = 'pending' | 'in-progress' | 'ok'

export interface KeyTestVerdict {
  readonly status: KeyTestStatus
  readonly essentialVerified: number
  readonly essentialTotal: number
  readonly extraVerified: number
  readonly extraTotal: number
  // Combinaciones esenciales que aún no se han conseguido.
  readonly missing: readonly Combo[]
}

export interface ComboState {
  readonly combo: Combo
  readonly verified: boolean
  readonly active: boolean
}

export interface KeyTestSnapshot {
  readonly pressed: readonly TestKey[]
  readonly maxSimultaneous: number
  readonly combos: readonly ComboState[]
  readonly verdict: KeyTestVerdict
}

export interface KeyTest {
  keyDown(code: string): void
  keyUp(code: string): void
  releaseAll(): void
  reset(): void
  snapshot(): KeyTestSnapshot
}

export function createKeyTest(): KeyTest {
  const pressed = new Set<string>()
  const verified = new Set<string>()
  let maxSimultaneous = 0

  const isHeld = (candidate: Combo): boolean => candidate.codes.every((code) => pressed.has(code))

  return {
    keyDown(code) {
      if (!KEY_BY_CODE.has(code)) return
      pressed.add(code)
      maxSimultaneous = Math.max(maxSimultaneous, pressed.size)
      for (const candidate of COMBOS) if (isHeld(candidate)) verified.add(candidate.id)
    },
    keyUp(code) {
      pressed.delete(code)
    },
    releaseAll() {
      pressed.clear()
    },
    reset() {
      pressed.clear()
      verified.clear()
      maxSimultaneous = 0
    },
    snapshot() {
      const combos = COMBOS.map((candidate) => ({
        combo: candidate,
        verified: verified.has(candidate.id),
        active: isHeld(candidate),
      }))
      const essential = combos.filter((state) => state.combo.essential)
      const extra = combos.filter((state) => !state.combo.essential)
      const essentialVerified = essential.filter((state) => state.verified).length
      const anyTried = maxSimultaneous > 0
      return {
        pressed: TEST_KEYS.filter((key) => pressed.has(key.code)),
        maxSimultaneous,
        combos,
        verdict: {
          status: essentialVerified === essential.length ? 'ok' : anyTried ? 'in-progress' : 'pending',
          essentialVerified,
          essentialTotal: essential.length,
          extraVerified: extra.filter((state) => state.verified).length,
          extraTotal: extra.length,
          missing: essential.filter((state) => !state.verified).map((state) => state.combo),
        },
      }
    },
  }
}
