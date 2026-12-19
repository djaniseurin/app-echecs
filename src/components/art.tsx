import { forwardRef, type CSSProperties } from 'react'
import { STAGES } from '../lib/stage'

export type IconName =
  | 'back' | 'prev' | 'next' | 'first' | 'book' | 'bolt' | 'settings' | 'flame' | 'hint' | 'review' | 'check'
  | 'clock' | 'surprise' | 'sound' | 'mute' | 'vibrate' | 'save' | 'restore' | 'trash' | 'sun' | 'moon' | 'close'
  | 'pawn' | 'star' | 'fork' | 'pin' | 'target' | 'crown'

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <use href={`#ic-${name}`} />
  </svg>
)

/** Un lieu : l'identifiant d'une ouverture, ou « tactique ». */
export type Place = string

export const Scene = ({ place }: { place: Place }) => (
  <svg className="scene" aria-hidden="true">
    <use href={`#lieu-${place}`} width="100%" height="100%" />
  </svg>
)

export type Mood = 'explique' | 'reflechit' | 'bravo' | 'astuce' | 'oups'
export type Anim = 'respire' | 'bond' | 'secoue' | 'balance' | 'naitre'

/** Najdorf, le dragon. L'œuf n'a pas de visage : il ne change pas d'expression. */
export const Dragon = forwardRef<SVGSVGElement, { stage: number; mood?: Mood; width: number; anim?: Anim; hidden?: boolean }>(
  function Dragon({ stage, mood = 'explique', width, anim, hidden = false }, ref) {
    const id = stage === 0 ? 'dragon-oeuf' : `dragon-${STAGES[stage].id}-${mood}`
    return (
      <svg
        ref={ref}
        className={`dragon ${anim ?? ''}`}
        viewBox="0 0 200 200"
        style={{ width } as CSSProperties}
        {...(hidden ? { 'aria-hidden': true } : { role: 'img', 'aria-label': 'Najdorf' })}
      >
        <use href={`#${id}`} />
      </svg>
    )
  },
)
