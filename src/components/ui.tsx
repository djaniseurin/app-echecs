import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { describeDue } from '../lib/dates'
import { MAX_LEVEL, type VariantProgress } from '../lib/progress'
import { goBack, navigate } from '../lib/router'
import { Dragon, Icon, type Anim, type Mood } from './art'

export function Link({ to, className, children, label, style, replace }: {
  to: string
  className?: string
  children: ReactNode
  label?: string
  style?: React.CSSProperties
  replace?: boolean
}) {
  return (
    <a
      href={`#${to}`}
      className={className}
      style={style}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault()
        navigate(to, { replace })
      }}
    >
      {children}
    </a>
  )
}

export function Tabs({ current }: { current: 'openings' | 'tactics' }) {
  const tabs = [
    { id: 'openings', to: '/', icon: 'book', label: 'Ouvertures' },
    { id: 'tactics', to: '/tactique', icon: 'bolt', label: 'Tactique' },
  ] as const
  return (
    <nav className="tabs" aria-label="Sections">
      {tabs.map((t) => (
        <a
          key={t.id}
          href={`#${t.to}`}
          aria-current={t.id === current ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault()
            navigate(t.to, { replace: true })
          }}
        >
          <Icon name={t.icon} />
          {t.label}
        </a>
      ))}
    </nav>
  )
}

export function Header({ title, subtitle, parent, side }: {
  title: string
  subtitle?: string
  parent: string
  side?: ReactNode
}) {
  return (
    <header className="header">
      <button type="button" className="retour" aria-label="Retour" onClick={() => goBack(parent)}>
        <Icon name="back" />
      </button>
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {side}
    </header>
  )
}

export function Pips({ level }: { level: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: MAX_LEVEL }, (_, i) => (
        <i key={i} className={i < level ? 'on' : ''} />
      ))}
    </span>
  )
}

export function levelText(progress: VariantProgress | undefined, today: string): string {
  if (!progress) return 'Pas encore travaillée'
  return `Niveau ${progress.level}. ${describeDue(progress.due, today)}`
}

/**
 * Le dragon et sa bulle. Si le texte est long, la bulle s'agrandit et le dragon rétrécit ;
 * s'il ne tient toujours pas, le panneau défile : aucun texte n'est jamais coupé.
 */
export function Coach({ stage, mood, anim, animKey, good, children }: {
  stage: number
  mood: Mood
  anim?: Anim
  /** Change à chaque événement, pour rejouer l'animation du dragon. */
  animKey?: string | number
  good?: boolean
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const dragon = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const panel = box.current?.parentElement
    const svg = dragon.current
    if (!panel || !svg) return
    const fits = () => panel.scrollHeight <= panel.clientHeight + 1
    const fit = () => {
      panel.classList.remove('defile', 'serre')
      for (let width = 142; width >= 64; width -= 6) {
        svg.style.width = `${width}px`
        if (fits()) return
      }
      // Encore trop long : on resserre les marges, puis, en dernier recours, le panneau défile.
      panel.classList.add('serre')
      if (!fits()) panel.classList.add('defile')
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(panel)
    return () => observer.disconnect()
  })

  return (
    <div ref={box} className={`coach ${good ? 'bien' : ''}`}>
      <Dragon key={animKey} ref={dragon} stage={stage} mood={mood} width={142} anim={anim} hidden />
      <div className="bulle gauche" aria-live="polite">
        {children}
      </div>
    </div>
  )
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`
