import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION,
  clampDuration,
  parseDifficulty,
} from '../game/difficulty.ts'
import type { ExerciseOptions } from '../types.ts'

// Preferencias que se recuerdan entre visitas: lo último que se eligió para el ejercicio y el sonido.
export interface Settings extends ExerciseOptions {
  readonly sound: boolean
}

export const SETTINGS_STORAGE_KEY = 'settings'

export const DEFAULT_SETTINGS: Settings = {
  durationSeconds: DEFAULT_DURATION,
  difficulty: DEFAULT_DIFFICULTY,
  sound: true,
}

// Lo único que se necesita del almacenamiento. Se puede sustituir en los tests.
export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'> | null

// Almacenamiento real del navegador; null si está bloqueado (p. ej. navegación privada estricta).
export function browserStorage(): SettingsStorage {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Interpreta el texto guardado. Cada campo se valida por separado: si uno es inválido vuelve a su
// valor por defecto sin perder los demás. Con texto ausente o corrupto, todo es por defecto.
export function parseSettings(raw: string | null | undefined): Settings {
  let data: unknown = null
  try {
    data = raw ? JSON.parse(raw) : null
  } catch {
    data = null
  }
  const record: Record<string, unknown> =
    typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : {}

  const { durationSeconds, difficulty, sound } = record
  return {
    durationSeconds:
      typeof durationSeconds === 'number' ? clampDuration(durationSeconds) : DEFAULT_SETTINGS.durationSeconds,
    difficulty: parseDifficulty(difficulty) ?? DEFAULT_SETTINGS.difficulty,
    sound: typeof sound === 'boolean' ? sound : DEFAULT_SETTINGS.sound,
  }
}

export function loadSettings(storage: SettingsStorage = browserStorage()): Settings {
  try {
    return parseSettings(storage?.getItem(SETTINGS_STORAGE_KEY))
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings, storage: SettingsStorage = browserStorage()): void {
  try {
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Sin almacenamiento la app funciona igual, solo que no recuerda lo elegido.
  }
}

// Cambia solo los campos indicados, guarda el resultado y lo devuelve.
export function updateSettings(patch: Partial<Settings>, storage: SettingsStorage = browserStorage()): Settings {
  const current = loadSettings(storage)
  const next = parseSettings(JSON.stringify({ ...current, ...patch }))
  saveSettings(next, storage)
  return next
}
