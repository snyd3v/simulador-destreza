import { describe, expect, it } from 'vitest'
import {
  ERROR_SOUND_COOLDOWN,
  ERROR_TONES,
  PREVIEW_GAP,
  createErrorSound,
  type AudioBackend,
  type Tone,
} from './sound.ts'

// Audio falso: guarda lo que se «reproduce» y deja controlar el reloj y si está en marcha.
function fakeBackend(options: { running?: boolean } = {}) {
  let time = 0
  let running = options.running ?? true
  let resumed = 0
  const played: Tone[] = []
  const delays: number[] = []
  const backend: AudioBackend = {
    now: () => time,
    isRunning: () => running,
    resume: () => void resumed++,
    play: (tone, delay = 0) => {
      played.push(tone)
      delays.push(delay)
    },
  }
  return {
    backend,
    played,
    delays,
    advance: (seconds: number) => void (time += seconds),
    setRunning: (value: boolean) => void (running = value),
    resumeCalls: () => resumed,
  }
}

describe('ERROR_TONES', () => {
  it('la mano izquierda suena más grave y por la izquierda; la derecha, más aguda y por la derecha', () => {
    expect(ERROR_TONES.left.frequency).toBeLessThan(ERROR_TONES.right.frequency)
    expect(ERROR_TONES.left.pan).toBeLessThan(0)
    expect(ERROR_TONES.right.pan).toBeGreaterThan(0)
  })

  it('son pitidos que bajan de tono, cortos y de volumen moderado', () => {
    for (const tone of Object.values(ERROR_TONES)) {
      expect(tone.endFrequency).toBeLessThan(tone.frequency)
      expect(tone.endFrequency).toBeGreaterThan(0)
      expect(tone.duration).toBeGreaterThan(0)
      expect(tone.duration).toBeLessThanOrEqual(0.25)
      expect(tone.gain).toBeGreaterThan(0)
      expect(tone.gain).toBeLessThanOrEqual(0.3)
      expect(Math.abs(tone.pan)).toBeLessThanOrEqual(1)
    }
  })

  it('el pitido de una mano termina antes de que pueda empezar otro de la misma mano', () => {
    for (const tone of Object.values(ERROR_TONES)) {
      expect(tone.duration).toBeLessThanOrEqual(ERROR_SOUND_COOLDOWN)
    }
  })
})

describe('createErrorSound: preparación', () => {
  it('no crea el audio hasta el primer unlock', () => {
    let created = 0
    const sound = createErrorSound(() => {
      created++
      return fakeBackend().backend
    })
    sound.playError('left')
    expect(created).toBe(0)
    sound.unlock()
    expect(created).toBe(1)
  })

  it('crea el audio una sola vez y lo reanuda en cada unlock', () => {
    const fake = fakeBackend()
    let created = 0
    const sound = createErrorSound(() => {
      created++
      return fake.backend
    })
    sound.unlock()
    sound.unlock()
    sound.unlock()
    expect(created).toBe(1)
    expect(fake.resumeCalls()).toBe(3)
  })

  it('sin unlock previo no suena nada', () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.playError('left')
    sound.playError('right')
    expect(fake.played).toEqual([])
  })

  it('si el navegador no tiene audio, todo se ignora sin fallar', () => {
    const sound = createErrorSound(() => null)
    expect(() => {
      sound.unlock()
      sound.playError('left')
    }).not.toThrow()
  })

  it('si crear el audio falla, no rompe el juego', () => {
    const sound = createErrorSound(() => {
      throw new Error('sin audio')
    })
    expect(() => {
      sound.unlock()
      sound.playError('right')
    }).not.toThrow()
  })
})

describe('createErrorSound: pitidos', () => {
  const ready = () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    return { fake, sound }
  }

  it('reproduce el tono de la mano que se salió', () => {
    const { fake, sound } = ready()
    sound.playError('left')
    expect(fake.played).toEqual([ERROR_TONES.left])
    sound.playError('right')
    expect(fake.played).toEqual([ERROR_TONES.left, ERROR_TONES.right])
  })

  it('no repite el pitido de una mano dentro del tiempo de enfriamiento', () => {
    const { fake, sound } = ready()
    sound.playError('left')
    fake.advance(ERROR_SOUND_COOLDOWN / 2)
    sound.playError('left')
    expect(fake.played).toHaveLength(1)
  })

  it('vuelve a sonar cuando pasa el enfriamiento', () => {
    const { fake, sound } = ready()
    sound.playError('left')
    fake.advance(ERROR_SOUND_COOLDOWN)
    sound.playError('left')
    expect(fake.played).toHaveLength(2)
  })

  it('el enfriamiento de una mano no afecta a la otra', () => {
    const { fake, sound } = ready()
    sound.playError('left')
    sound.playError('right')
    expect(fake.played).toEqual([ERROR_TONES.left, ERROR_TONES.right])
  })

  it('con el audio suspendido no suena nada ni gasta el enfriamiento', () => {
    const fake = fakeBackend({ running: false })
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    sound.playError('left')
    expect(fake.played).toEqual([])

    fake.setRunning(true) // el usuario hizo un gesto y el audio arrancó, sin que pase tiempo
    sound.playError('left')
    expect(fake.played).toEqual([ERROR_TONES.left])
  })

  it('silenciado no suena nada, y al activarlo vuelve a sonar', () => {
    const { fake, sound } = ready()
    sound.setEnabled(false)
    sound.playError('left')
    sound.playError('right')
    expect(fake.played).toEqual([])

    sound.setEnabled(true)
    sound.playError('left')
    expect(fake.played).toEqual([ERROR_TONES.left])
  })

  it('silenciar no impide crear ni reanudar el audio', () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.setEnabled(false)
    sound.unlock()
    expect(fake.resumeCalls()).toBe(1)
  })

  it('si reproducir falla, el error no llega al juego', () => {
    const sound = createErrorSound(() => ({
      now: () => 0,
      isRunning: () => true,
      resume: () => undefined,
      play: () => {
        throw new Error('fallo de audio')
      },
    }))
    sound.unlock()
    expect(() => sound.playError('left')).not.toThrow()
  })
})

describe('createErrorSound: prueba del sonido', () => {
  it('reproduce el pitido de cada mano, la izquierda primero y la derecha justo después', () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    sound.preview()
    expect(fake.played).toEqual([ERROR_TONES.left, ERROR_TONES.right])
    expect(fake.delays[0]).toBe(0)
    expect(fake.delays[1]).toBeCloseTo(ERROR_TONES.left.duration + PREVIEW_GAP, 9)
  })

  it('suena aunque los pitidos de error estén silenciados', () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    sound.setEnabled(false)
    sound.preview()
    expect(fake.played).toHaveLength(2)
  })

  it('se puede repetir sin esperar el enfriamiento', () => {
    const fake = fakeBackend()
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    sound.preview()
    sound.preview()
    expect(fake.played).toHaveLength(4)
  })

  it('con el audio aún reanudándose queda programada, sin descartarse', () => {
    const fake = fakeBackend({ running: false })
    const sound = createErrorSound(() => fake.backend)
    sound.unlock()
    sound.preview()
    expect(fake.played).toHaveLength(2)
  })

  it('sin unlock previo, o sin audio, no hace nada ni falla', () => {
    const fake = fakeBackend()
    createErrorSound(() => fake.backend).preview()
    expect(fake.played).toEqual([])

    const none = createErrorSound(() => null)
    none.unlock()
    expect(() => none.preview()).not.toThrow()
  })

  it('si reproducir falla, el error no llega a la interfaz', () => {
    const sound = createErrorSound(() => ({
      now: () => 0,
      isRunning: () => true,
      resume: () => undefined,
      play: () => {
        throw new Error('fallo de audio')
      },
    }))
    sound.unlock()
    expect(() => sound.preview()).not.toThrow()
  })
})
