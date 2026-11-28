// Tema claro/oscuro.
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme'

export function parseTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null
}

// Gana lo guardado si es válido; si no, el tema del sistema.
export function resolveTheme(stored: string | null, system: Theme): Theme {
  return parseTheme(stored) ?? system
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark'
}

// Lo que el tema necesita del navegador. Se puede sustituir en los tests.
export interface ThemeEnv {
  readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null
  readonly root: { dataset: Record<string, string | undefined> }
  systemTheme(): Theme
  onSystemChange(listener: (theme: Theme) => void): void
}

const LIGHT_QUERY = '(prefers-color-scheme: light)'

// Entorno real del navegador. Se crea al usarlo, no al importar el módulo.
export function browserEnv(): ThemeEnv {
  let storage: ThemeEnv['storage'] = null
  try {
    storage = window.localStorage
  } catch {
    storage = null
  }
  return {
    storage,
    root: document.documentElement,
    systemTheme: () => (window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark'),
    onSystemChange: (listener) => {
      window.matchMedia(LIGHT_QUERY).addEventListener('change', (event) => {
        listener(event.matches ? 'light' : 'dark')
      })
    },
  }
}

export function readStoredTheme(env: ThemeEnv = browserEnv()): Theme | null {
  try {
    return parseTheme(env.storage?.getItem(THEME_STORAGE_KEY))
  } catch {
    return null
  }
}

function saveTheme(theme: Theme, env: ThemeEnv): void {
  try {
    env.storage?.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Sin almacenamiento el tema funciona igual, solo que no se recuerda.
  }
}

export function applyTheme(theme: Theme, env: ThemeEnv = browserEnv()): void {
  env.root.dataset.theme = theme
}

// Tema aplicado ahora mismo (oscuro si todavía no se aplicó ninguno).
export function currentTheme(env: ThemeEnv = browserEnv()): Theme {
  return parseTheme(env.root.dataset.theme) ?? 'dark'
}

// Aplica el tema inicial y, mientras el usuario no elija uno, sigue los cambios del sistema.
export function initTheme(env: ThemeEnv = browserEnv()): Theme {
  const theme = resolveTheme(readStoredTheme(env), env.systemTheme())
  applyTheme(theme, env)
  env.onSystemChange((system) => {
    if (readStoredTheme(env) === null) applyTheme(system, env)
  })
  return theme
}

// Elección explícita del usuario: se aplica y se guarda.
export function setTheme(theme: Theme, env: ThemeEnv = browserEnv()): void {
  applyTheme(theme, env)
  saveTheme(theme, env)
}

// Alterna entre claro y oscuro como elección explícita y devuelve el nuevo tema.
export function toggleTheme(env: ThemeEnv = browserEnv()): Theme {
  const next = oppositeTheme(currentTheme(env))
  setTheme(next, env)
  return next
}
