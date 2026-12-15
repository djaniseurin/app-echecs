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

export function play(sound: 'move' | 'wrong' | 'done') {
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
    if (sound === 'done') {
      tone(392, 0, 0.18, 'triangle', 0.22)
      tone(523, 0.12, 0.18, 'triangle', 0.22)
      tone(659, 0.24, 0.32, 'triangle', 0.22)
    }
  } catch {
    // Le son n'est jamais indispensable.
  }
}
