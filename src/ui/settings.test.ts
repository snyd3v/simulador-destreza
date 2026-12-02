import { describe, expect, it } from 'vitest'
import { MAX_DURATION, MIN_DURATION } from '../game/difficulty.ts'
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  parseSettings,
  saveSettings,
  updateSettings,
  type Settings,
  type SettingsStorage,
} from './settings.ts'

// Almacenamiento falso en memoria; `broken` simula uno que lanza al usarlo.
function fakeStorage(initial?: string, broken = false): { storage: SettingsStorage; data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(SETTINGS_STORAGE_KEY, initial)
  const storage: SettingsStorage = broken
    ? {
        getItem: () => {
          throw new Error('bloqueado')
        },
        setItem: () => {
          throw new Error('bloqueado')
        },
      }
    : { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }
  return { storage, data }
}

const custom: Settings = { durationSeconds: 180, difficulty: 'hard', sound: false }

describe('DEFAULT_SETTINGS', () => {
  it('son 2 minutos, nivel Normal y sonido activado', () => {
    expect(DEFAULT_SETTINGS).toEqual({ durationSeconds: 120, difficulty: 'normal', sound: true })
  })
})

describe('parseSettings', () => {
  it('sin texto, o con texto corrupto, devuelve los valores por defecto', () => {
    for (const raw of [null, undefined, '', 'no es json', '{', 'null', '42', '"easy"', '[1, 2]', 'true']) {
      expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS)
    }
  })

  it('lee unas preferencias válidas', () => {
    expect(parseSettings(JSON.stringify(custom))).toEqual(custom)
  })

  it('completa con los valores por defecto los campos que faltan', () => {
    expect(parseSettings('{"difficulty":"easy"}')).toEqual({ ...DEFAULT_SETTINGS, difficulty: 'easy' })
    expect(parseSettings('{"sound":false}')).toEqual({ ...DEFAULT_SETTINGS, sound: false })
  })

  it('un campo inválido vuelve a su valor por defecto sin afectar a los demás', () => {
    const raw = JSON.stringify({ durationSeconds: 'larga', difficulty: 'imposible', sound: 'sí' })
    expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings(JSON.stringify({ ...custom, difficulty: 'imposible' }))).toEqual({
      ...custom,
      difficulty: DEFAULT_SETTINGS.difficulty,
    })
  })

  it('lleva la duración a los límites y al paso', () => {
    expect(parseSettings('{"durationSeconds":10}').durationSeconds).toBe(MIN_DURATION)
    expect(parseSettings('{"durationSeconds":9999}').durationSeconds).toBe(MAX_DURATION)
    expect(parseSettings('{"durationSeconds":100}').durationSeconds).toBe(105)
  })

  it('ignora campos desconocidos', () => {
    expect(parseSettings(JSON.stringify({ ...custom, extra: 1 }))).toEqual(custom)
  })
})

describe('loadSettings', () => {
  it('lee lo guardado', () => {
    const { storage } = fakeStorage(JSON.stringify(custom))
    expect(loadSettings(storage)).toEqual(custom)
  })

  it('sin nada guardado devuelve los valores por defecto', () => {
    expect(loadSettings(fakeStorage().storage)).toEqual(DEFAULT_SETTINGS)
  })

  it('sin almacenamiento, o con uno bloqueado, devuelve los valores por defecto', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(loadSettings(fakeStorage(undefined, true).storage)).toEqual(DEFAULT_SETTINGS)
  })
})

describe('saveSettings', () => {
  it('guarda en la clave `settings` y se puede volver a leer', () => {
    const { storage, data } = fakeStorage()
    saveSettings(custom, storage)
    expect(data.has('settings')).toBe(true)
    expect(loadSettings(storage)).toEqual(custom)
  })

  it('no falla sin almacenamiento o con uno bloqueado', () => {
    expect(() => saveSettings(custom, null)).not.toThrow()
    expect(() => saveSettings(custom, fakeStorage(undefined, true).storage)).not.toThrow()
  })
})

describe('updateSettings', () => {
  it('cambia solo los campos indicados y conserva el resto', () => {
    const { storage } = fakeStorage(JSON.stringify(custom))
    const next = updateSettings({ sound: true }, storage)
    expect(next).toEqual({ ...custom, sound: true })
    expect(loadSettings(storage)).toEqual(next)
  })

  it('parte de los valores por defecto si no había nada guardado', () => {
    const { storage } = fakeStorage()
    expect(updateSettings({ difficulty: 'easy' }, storage)).toEqual({ ...DEFAULT_SETTINGS, difficulty: 'easy' })
  })

  it('normaliza lo que se guarda', () => {
    const { storage } = fakeStorage()
    expect(updateSettings({ durationSeconds: 5000 }, storage).durationSeconds).toBe(MAX_DURATION)
    expect(loadSettings(storage).durationSeconds).toBe(MAX_DURATION)
  })

  it('con almacenamiento bloqueado devuelve igualmente las preferencias nuevas', () => {
    const next = updateSettings({ durationSeconds: 90 }, fakeStorage(undefined, true).storage)
    expect(next).toEqual({ ...DEFAULT_SETTINGS, durationSeconds: 90 })
  })
})
