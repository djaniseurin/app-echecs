import { useSyncExternalStore } from 'react'

// Navigation par « # » : fonctionne sur GitHub Pages et avec le bouton retour d'Android.
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
window.addEventListener('popstate', emit)

const depth = (): number => history.state?.depth ?? 0

export function navigate(path: string, options: { replace?: boolean } = {}) {
  if (options.replace) history.replaceState({ depth: depth() }, '', `#${path}`)
  else history.pushState({ depth: depth() + 1 }, '', `#${path}`)
  emit()
  window.scrollTo(0, 0)
}

/** Revient à l'écran précédent, ou à `parent` si l'application s'est ouverte ici. */
export function goBack(parent: string) {
  if (depth() > 0) history.back()
  else navigate(parent, { replace: true })
}

export function useRoute(): string[] {
  const hash = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => location.hash,
  )
  return hash.replace(/^#?\/?/, '').split('/').filter(Boolean)
}
