import { paletteFrom, type Palette } from '../game/palette.ts'

// Lee la paleta del tema aplicado ahora en <html> (variables CSS ya resueltas).
export function readPalette(root: HTMLElement = document.documentElement): Palette {
  const styles = getComputedStyle(root)
  return paletteFrom((variable) => styles.getPropertyValue(variable))
}
