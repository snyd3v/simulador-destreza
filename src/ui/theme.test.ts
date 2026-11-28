import { describe, expect, it } from 'vitest'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  currentTheme,
  initTheme,
  oppositeTheme,
  parseTheme,
  readStoredTheme,
  resolveTheme,
  setTheme,
  toggleTheme,
  type Theme,
  type ThemeEnv,
} from './theme.ts'

// Entorno falso: almacenamiento en memoria, <html> simulado y cambios del sistema a demanda.
function fakeEnv(options: { stored?: string; system?: Theme; storage?: 'ok' | 'none' | 'broken' } = {}) {
  const data = new Map<string, string>()
  if (options.stored !== undefined) data.set(THEME_STORAGE_KEY, options.stored)
  const listeners: Array<(theme: Theme) => void> = []
  let system: Theme = options.system ?? 'dark'

  const storage: ThemeEnv['storage'] =
    options.storage === 'none'
      ? null
      : options.storage === 'broken'
        ? {
            getItem: () => {
              throw new Error('bloqueado')
            },
            setItem: () => {
              throw new Error('bloqueado')
            },
          }
        : { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }

  const env: ThemeEnv = {
    storage,
    root: { dataset: {} },
    systemTheme: () => system,
    onSystemChange: (listener) => void listeners.push(listener),
  }
  const changeSystem = (theme: Theme): void => {
    system = theme
    listeners.forEach((listener) => listener(theme))
  }
  return { env, data, changeSystem }
}

describe('parseTheme', () => {
  it('acepta solo light y dark', () => {
    expect(parseTheme('light')).toBe('light')
    expect(parseTheme('dark')).toBe('dark')
    for (const value of ['Light', 'auto', '', null, undefined, 1]) expect(parseTheme(value)).toBeNull()
  })
})

describe('resolveTheme', () => {
  it('gana lo guardado sobre el sistema', () => {
    expect(resolveTheme('light', 'dark')).toBe('light')
    expect(resolveTheme('dark', 'light')).toBe('dark')
  })

  it('sin valor guardado válido usa el del sistema', () => {
    expect(resolveTheme(null, 'light')).toBe('light')
    expect(resolveTheme('basura', 'dark')).toBe('dark')
  })
})

describe('oppositeTheme', () => {
  it('alterna entre los dos temas', () => {
    expect(oppositeTheme('dark')).toBe('light')
    expect(oppositeTheme('light')).toBe('dark')
  })
})

describe('applyTheme y currentTheme', () => {
  it('aplica el tema en data-theme y lo lee de vuelta', () => {
    const { env } = fakeEnv()
    applyTheme('light', env)
    expect(env.root.dataset.theme).toBe('light')
    expect(currentTheme(env)).toBe('light')
  })

  it('el tema actual es oscuro si todavía no se aplicó ninguno', () => {
    expect(currentTheme(fakeEnv().env)).toBe('dark')
  })
})

describe('readStoredTheme', () => {
  it('lee el tema guardado si es válido', () => {
    expect(readStoredTheme(fakeEnv({ stored: 'light' }).env)).toBe('light')
  })

  it('ignora valores inválidos, la ausencia de almacenamiento y los errores', () => {
    expect(readStoredTheme(fakeEnv({ stored: 'x' }).env)).toBeNull()
    expect(readStoredTheme(fakeEnv({ storage: 'none' }).env)).toBeNull()
    expect(readStoredTheme(fakeEnv({ storage: 'broken' }).env)).toBeNull()
  })
})

describe('initTheme', () => {
  it('sin preferencia guardada usa el tema del sistema', () => {
    const { env } = fakeEnv({ system: 'light' })
    expect(initTheme(env)).toBe('light')
    expect(env.root.dataset.theme).toBe('light')
  })

  it('con preferencia guardada ignora el sistema', () => {
    const { env } = fakeEnv({ stored: 'dark', system: 'light' })
    expect(initTheme(env)).toBe('dark')
    expect(env.root.dataset.theme).toBe('dark')
  })

  it('sigue los cambios del sistema mientras el usuario no haya elegido', () => {
    const { env, changeSystem } = fakeEnv({ system: 'dark' })
    initTheme(env)
    changeSystem('light')
    expect(env.root.dataset.theme).toBe('light')
  })

  it('deja de seguir al sistema cuando el usuario elige un tema', () => {
    const { env, changeSystem } = fakeEnv({ system: 'dark' })
    initTheme(env)
    setTheme('dark', env)
    changeSystem('light')
    expect(env.root.dataset.theme).toBe('dark')
  })

  it('funciona sin almacenamiento disponible', () => {
    const { env } = fakeEnv({ storage: 'broken', system: 'light' })
    expect(() => initTheme(env)).not.toThrow()
    expect(env.root.dataset.theme).toBe('light')
  })
})

describe('setTheme y toggleTheme', () => {
  it('setTheme aplica y guarda el tema', () => {
    const { env, data } = fakeEnv()
    setTheme('light', env)
    expect(env.root.dataset.theme).toBe('light')
    expect(data.get(THEME_STORAGE_KEY)).toBe('light')
  })

  it('toggleTheme alterna, guarda y devuelve el nuevo tema', () => {
    const { env, data } = fakeEnv({ system: 'dark' })
    initTheme(env)
    expect(toggleTheme(env)).toBe('light')
    expect(data.get(THEME_STORAGE_KEY)).toBe('light')
    expect(toggleTheme(env)).toBe('dark')
    expect(env.root.dataset.theme).toBe('dark')
  })

  it('sigue aplicando el tema aunque el almacenamiento falle', () => {
    const { env } = fakeEnv({ storage: 'broken' })
    expect(() => setTheme('light', env)).not.toThrow()
    expect(env.root.dataset.theme).toBe('light')
  })
})
