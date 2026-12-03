import type { Hand } from '../types.ts'

export interface Tone {
  readonly frequency: number // Hz
  readonly endFrequency: number // Hz
  readonly pan: number
  readonly gain: number // volumen máximo, de 0 a 1
  readonly duration: number // segundos
}

// Pitido de error de cada mano: más grave y por la izquierda para la izquierda, más agudo y por la
// derecha para la derecha, así se distingue cuál se ha salido incluso sin mirar. Valores iniciales,
// a afinar al oído.
export const ERROR_TONES: Readonly<Record<Hand, Tone>> = {
  left: { frequency: 300, endFrequency: 220, pan: -0.7, gain: 0.18, duration: 0.14 },
  right: { frequency: 440, endFrequency: 330, pan: 0.7, gain: 0.18, duration: 0.14 },
}

// Segundos mínimos entre dos pitidos de la misma mano. El margen de reentrada ya evita contar
// errores repetidos, pero con teclas alternadas rápido aún podrían encadenarse muchos.
export const ERROR_SOUND_COOLDOWN = 0.15

// Lo que el sonido necesita del audio del navegador. Se puede sustituir en los tests.
export interface AudioBackend {
  now(): number
  isRunning(): boolean
  resume(): void
  play(tone: Tone, delay?: number): void
}

export interface ErrorSound {
  unlock(): void
  playError(hand: Hand): void
  setEnabled(enabled: boolean): void
  preview(): void
}

export const PREVIEW_GAP = 0.12

// El audio se crea al primer `unlock()`, no al importar el módulo. Un fallo del audio nunca debe
// romper el juego, por eso los errores se descartan: sin sonido, el ejercicio sigue igual.
export function createErrorSound(
  createBackend: () => AudioBackend | null = createWebAudioBackend,
): ErrorSound {
  let backend: AudioBackend | null = null
  let enabled = true
  const lastPlayed: Record<Hand, number> = { left: -Infinity, right: -Infinity }

  return {
    setEnabled(value) {
      enabled = value
    },
    preview() {
      const audio = backend
      if (audio === null) return
      try {
        audio.play(ERROR_TONES.left)
        audio.play(ERROR_TONES.right, ERROR_TONES.left.duration + PREVIEW_GAP)
      } catch {
        // Sin audio disponible.
      }
    },
    unlock() {
      try {
        backend ??= createBackend()
        backend?.resume()
      } catch {
        // Sin audio disponible.
      }
    },
    playError(hand) {
      const audio = backend
      if (!enabled || audio === null) return
      try {
        // Suspendido, el reloj no avanza y el pitido quedaría en cola hasta reanudar: se descarta.
        if (!audio.isRunning()) return
        const now = audio.now()
        if (now - lastPlayed[hand] < ERROR_SOUND_COOLDOWN) return
        lastPlayed[hand] = now
        audio.play(ERROR_TONES[hand])
      } catch {
        // Sin audio disponible.
      }
    },
  }
}

const ATTACK_SECONDS = 0.005
const SILENCE = 0.0001

// Audio real del navegador (Web Audio). Devuelve null si no está disponible.
export function createWebAudioBackend(): AudioBackend | null {
  if (typeof AudioContext === 'undefined') return null
  let ctx: AudioContext
  try {
    ctx = new AudioContext()
  } catch {
    return null
  }

  return {
    now: () => ctx.currentTime,
    isRunning: () => ctx.state === 'running',
    resume() {
      if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => undefined)
    },
    play(tone, delay = 0) {
      const start = ctx.currentTime + delay
      const end = start + tone.duration

      const oscillator = ctx.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(tone.frequency, start)
      oscillator.frequency.exponentialRampToValueAtTime(tone.endFrequency, end)

      // Ataque casi instantáneo y caída exponencial: un golpe seco, sin chasquido al empezar ni al acabar.
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(SILENCE, start)
      gain.gain.linearRampToValueAtTime(tone.gain, start + ATTACK_SECONDS)
      gain.gain.exponentialRampToValueAtTime(SILENCE, end)

      const nodes: AudioNode[] = [oscillator, gain]
      oscillator.connect(gain)
      const panner = ctx.createStereoPanner()
      panner.pan.setValueAtTime(tone.pan, start)
      gain.connect(panner)
      panner.connect(ctx.destination)
      nodes.push(panner)

      oscillator.onended = () => nodes.forEach((node) => node.disconnect())
      oscillator.start(start)
      oscillator.stop(end + 0.02)
    },
  }
}
