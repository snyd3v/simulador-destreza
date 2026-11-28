// Segundos de la cuenta regresiva inicial.
export const COUNTDOWN_SECONDS = 3

// Segundos de la cuenta corta al reanudar tras una pausa.
export const RESUME_COUNTDOWN_SECONDS = 3

// Número que se muestra tras `elapsedSeconds` desde el inicio de la cuenta: 3, 2, 1 y luego null
// (cuenta terminada). Cada número dura un segundo completo.
export function countdownValue(elapsedSeconds: number, total: number = COUNTDOWN_SECONDS): number | null {
  const remaining = total - Math.max(0, elapsedSeconds)
  return remaining > 0 ? Math.ceil(remaining) : null
}
