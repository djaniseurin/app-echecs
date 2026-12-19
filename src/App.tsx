import { Suspense, lazy, useEffect, useState } from 'react'
import { getLine, getOpening, type Line, type Opening } from './lib/repertoire'
import { goBack, navigate, useRoute } from './lib/router'
import { SPRITE } from './lib/art'
import { useStore } from './lib/store'
import { Onboarding } from './screens/Onboarding'
import { Splash, splashShown } from './screens/Splash'
import { Home } from './screens/Home'
import { Learn } from './screens/Learn'
import { OpeningPage } from './screens/OpeningPage'
import { Review, Surprise } from './screens/Sessions'
import { Settings } from './screens/Settings'
import { Train } from './screens/Train'

// Chargé à la première visite de l'onglet, depuis la mémoire du téléphone.
const Tactics = lazy(() => import('./screens/Tactics'))

const isOpening = (value: string | undefined): value is Opening => !!getOpening(value)

export function App() {
  const { ready, settings, saveFailed, progress } = useStore()
  useTheme(settings.theme)
  const fresh = !Object.keys(progress.variants).length && !Object.keys(progress.puzzles).length
  const [splash, setSplash] = useState(() => !splashShown())
  return (
    <>
      <svg className="sprite" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SPRITE }} />
      {/* L'application se prépare sous le splash, pour être prête au moment du fondu. */}
      <div inert={splash || undefined}>{ready && <Content showIntro={!settings.onboarded && fresh} saveFailed={saveFailed} />}</div>
      {splash && <Splash onDone={() => setSplash(false)} />}
    </>
  )
}

function Content({ showIntro, saveFailed }: { showIntro: boolean; saveFailed: boolean }) {
  if (showIntro) return <Onboarding />
  return (
    <>
      {saveFailed && (
        <p className="save-failed" role="alert">
          Ta progression ne peut pas être enregistrée. Vérifie que tu n'es pas en navigation privée.
        </p>
      )}
      <Screen />
    </>
  )
}

function Screen() {
  const [page, arg, third] = useRoute()
  const line = arg ? getLine(arg) : undefined
  if (page === 'ouverture' && isOpening(arg)) {
    const selected = third ? getLine(third) : undefined
    return (
      <OpeningPage key={arg} opening={arg} selected={selected?.opening === arg ? selected : undefined} ideas={third === 'idees'} />
    )
  }
  if (page === 'surprise' && isOpening(arg)) return <Surprise key={arg} opening={arg} />
  if (page === 'tactique') {
    return (
      <Suspense fallback={null}>
        <Tactics page={arg ? 'play' : 'home'} theme={arg} />
      </Suspense>
    )
  }
  if (page === 'revision') return <Review />
  if (page === 'reglages') return <Settings />
  if (page === 'apprendre' && line) {
    return (
      <Learn
        key={line.id}
        line={line}
        parent={`/ouverture/${line.opening}`}
        onTrain={() => navigate(`/entrainer/${line.id}`, { replace: true })}
      />
    )
  }
  if (page === 'entrainer' && line) return <TrainOne key={line.id} line={line} />
  return <Home />
}

function TrainOne({ line }: { line: Line }) {
  const [round, setRound] = useState(0)
  const parent = `/ouverture/${line.opening}`
  return (
    <Train
      key={round}
      line={line}
      parent={parent}
      onFinish={() => goBack(parent)}
      finishLabel="Terminer"
      onRestart={() => setRound(round + 1)}
    />
  )
}

function useTheme(theme: 'auto' | 'light' | 'dark') {
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && system.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14152e' : '#f6f6fd')
    }
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])
}
