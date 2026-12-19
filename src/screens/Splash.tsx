import { Capacitor, registerPlugin } from '@capacitor/core'
import { useEffect, useRef, useState } from 'react'
import drawing from '../splash/splash.html?raw'
import '../splash/splash.css'

/** Fin des animations du splash : le sous-titre finit d'apparaître à 1,9 s + 0,5 s. */
const ANIMATION = 2400
const FADE = 300
const REDUCED = 600

/** Le splash ne s'affiche qu'une fois par lancement : un rechargement du module = un lancement. */
let shown = false
export const splashShown = () => shown

/**
 * un bébé dragon sort de son œuf, puis fondu vers l'application.
 * L'œuf est à la place exacte de celui de l'écran de démarrage Android : aucun saut entre les deux.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)

  useEffect(() => {
    shown = true
    // Application Android : l'œuf natif reste par-dessus jusqu'à ce que le splash soit à l'écran
    // (deux images, plus une marge), puis disparaît d'un coup : pas d'image vide entre les deux.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => void nativeReady(), 60)))
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => (reduced ? finish() : leave()), reduced ? REDUCED : ANIMATION)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finish() {
    if (done.current) return
    done.current = true
    document.documentElement.classList.add('pret')
    onDone()
  }

  function leave() {
    if (leaving) return
    setLeaving(true)
    setTimeout(finish, FADE)
  }

  return (
    <div
      className={`splash ${leaving ? 'part' : ''}`}
      onPointerDown={leave}
      dangerouslySetInnerHTML={{ __html: drawing }}
    />
  )
}

/** Retire l'œuf natif de l'application Android (android/…/DemarragePlugin.java). */
const Demarrage = registerPlugin<{ pret: () => Promise<void> }>('Demarrage')
async function nativeReady() {
  if (Capacitor.isNativePlatform()) await Demarrage.pret()
}
