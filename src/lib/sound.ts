import { getState } from './store'

// Sons fabriqués par le navigateur : aucun fichier audio à charger.
let ctx: AudioContext | undefined

function tone(freq: number, start: number, length: number, type: OscillatorType, volume: number) {
  if (!ctx) return
  const at = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + length)
}

/** Petite vibration, si le téléphone le permet (Safari sur iPhone ne le permet pas). */
export function feel(kind: 'good' | 'wrong' | 'level') {
  if (!getState().settings.vibrate || !navigator.vibrate) return
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  navigator.vibrate({ good: 12, wrong: 30, level: [20, 40, 20] }[kind])
}

/** Son d'un coup joué, selon sa notation : prise, échec ou coup simple. */
export const moveSound = (san: string) => (/[+#]/.test(san) ? 'check' : san.includes('x') ? 'capture' : 'move')

export function play(sound: 'move' | 'capture' | 'check' | 'good' | 'wrong' | 'done' | 'level') {
  if (!getState().settings.sound) return
  // Avant le premier toucher, les navigateurs interdisent le son.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    if (sound === 'move') tone(210, 0, 0.09, 'triangle', 0.35)
    if (sound === 'wrong') {
      tone(170, 0, 0.12, 'sine', 0.3)
      tone(130, 0.1, 0.18, 'sine', 0.3)
    }
    if (sound === 'capture') {
      tone(150, 0, 0.07, 'triangle', 0.4)
      tone(95, 0.03, 0.1, 'sine', 0.35)
    }
    if (sound === 'check') {
      tone(523, 0, 0.08, 'triangle', 0.22)
      tone(392, 0.08, 0.12, 'triangle', 0.22)
    }
    if (sound === 'good') {
      tone(587, 0, 0.07, 'sine', 0.14)
      tone(880, 0.06, 0.12, 'sine', 0.12)
    }
    if (sound === 'level') {
      tone(392, 0, 0.16, 'triangle', 0.2)
      tone(523, 0.12, 0.16, 'triangle', 0.2)
      tone(659, 0.24, 0.16, 'triangle', 0.2)
      tone(1047, 0.36, 0.5, 'triangle', 0.18)
    }
    if (sound === 'done') {
      tone(392, 0, 0.18, 'triangle', 0.22)
      tone(523, 0.12, 0.18, 'triangle', 0.22)
      tone(659, 0.24, 0.32, 'triangle', 0.22)
    }
  } catch {
    // Le son n'est jamais indispensable.
  }
}
