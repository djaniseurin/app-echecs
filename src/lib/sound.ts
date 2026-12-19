import { Chess } from 'chess.js'
import { getState } from './store'

/** Les 5 sons de l'application (public/sons/). Aucun autre son. */
export type Sound = 'move' | 'capture' | 'check' | 'wrong' | 'good'
const SOUNDS: Sound[] = ['move', 'capture', 'check', 'wrong', 'good']

/** Durée du glissement d'une pièce (.piece.slide dans styles.css) : le son part à son arrivée. */
const SLIDE = 0.18

let ctx: AudioContext | undefined
let loading: Promise<void> | undefined
const buffers = new Map<Sound, AudioBuffer>()

/**
 * Les navigateurs n'autorisent le son qu'après un toucher : au premier toucher, on crée le lecteur
 * puis on charge et décode les 5 sons une fois pour toutes. Ensuite, chaque son part sans délai.
 */
export function prepareSounds() {
  const unlock = () => {
    try {
      ctx ??= new AudioContext()
      // Safari met le lecteur en pause quand l'application passe en arrière-plan : on le relance.
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      loading ??= load(ctx)
    } catch {
      // Le son n'est jamais indispensable.
    }
  }
  addEventListener('pointerdown', unlock, { capture: true, passive: true })
  addEventListener('keydown', unlock, { capture: true, passive: true })
}

async function load(audio: AudioContext) {
  await Promise.all(
    SOUNDS.map(async (name) => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}sons/${name}.mp3`)
        buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()))
      } catch {
        // Un son manquant reste muet, sans gêner le reste.
      }
    }),
  )
}

/** Joue un son, en respectant le réglage « Sons ». `delay` en secondes. */
export function play(sound: Sound, delay = 0) {
  if (!getState().settings.sound || !ctx) return
  const buffer = buffers.get(sound)
  if (!buffer) return
  try {
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start(ctx.currentTime + delay)
  } catch {
    // Le son n'est jamais indispensable.
  }
}

/** Son d'un coup, selon sa notation : l'échec passe avant la prise ; roque et promotion font un coup simple. */
export const moveSound = (san: string): Sound => (/[+#]/.test(san) ? 'check' : san.includes('x') ? 'capture' : 'move')

/** Son du coup joué de `from` à `to` dans la position `fen`. */
export function soundOf(fen: string, from: string, to: string): Sound {
  try {
    return moveSound(new Chess(fen).move({ from, to, promotion: 'q' }).san)
  } catch {
    return 'move'
  }
}

/**
 * Délai avant le son d'un coup : la pièce glisse jusqu'à sa case, sauf si on l'y a posée au doigt
 * ou si les animations sont réduites.
 */
export function arrival(dropped = false) {
  if (dropped || matchMedia('(prefers-reduced-motion: reduce)').matches) return 0
  return SLIDE
}

/** Fin de variante : « good » si elle est finie sans faute ou maîtrisée, sinon rien. */
export const finishSound = (errors: number, level: number, masteredLevel: number): Sound | undefined =>
  errors === 0 || level >= masteredLevel ? 'good' : undefined

/** Petite vibration, si le téléphone le permet (Safari sur iPhone ne le permet pas). */
export function feel(kind: 'good' | 'wrong' | 'level') {
  if (!getState().settings.vibrate || !navigator.vibrate) return
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  navigator.vibrate({ good: 12, wrong: 30, level: [20, 40, 20] }[kind])
}
