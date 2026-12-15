import { useEffect, useState } from 'react'
import { toDay } from './dates'

/** Jour local courant, mis à jour à minuit ou quand l'application revient au premier plan. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDay())
  useEffect(() => {
    const refresh = () => setToday(toDay())
    const timer = setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
