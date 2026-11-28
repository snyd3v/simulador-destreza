// Tiempo como mm:ss.d (décimas truncadas, para que el cronómetro nunca se adelante).
export function formatTime(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-9)
  const minutes = Math.floor(tenths / 600)
  const secs = Math.floor((tenths % 600) / 10)
  const tenth = tenths % 10
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenth}`
}

// Porcentaje (0–100) con un decimal, p. ej. "87.5 %".
export function formatPercent(percent: number): string {
  return `${Math.min(100, Math.max(0, percent)).toFixed(1)} %`
}
