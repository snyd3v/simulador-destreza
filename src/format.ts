// Tiempo como mm:ss.d (décimas truncadas, para que el cronómetro nunca se adelante).
export function formatTime(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-9)
  const minutes = Math.floor(tenths / 600)
  const secs = Math.floor((tenths % 600) / 10)
  const tenth = tenths % 10
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenth}`
}

// Duración elegida como m:ss, sin décimas, p. ej. "2:00" o "1:30".
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

// Duración en palabras, para lectores de pantalla: "2 minutos", "1 minuto y 30 segundos".
export function describeDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const secs = total % 60
  const minutesText = `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`
  const secsText = `${secs} ${secs === 1 ? 'segundo' : 'segundos'}`
  if (minutes === 0) return secsText
  return secs === 0 ? minutesText : `${minutesText} y ${secsText}`
}

// Tasa con un decimal, p. ej. los errores por minuto: "3.5".
export function formatRate(value: number): string {
  return Math.max(0, value).toFixed(1)
}

// Porcentaje (0–100) con un decimal, p. ej. "87.5 %".
export function formatPercent(percent: number): string {
  return `${Math.min(100, Math.max(0, percent)).toFixed(1)} %`
}
