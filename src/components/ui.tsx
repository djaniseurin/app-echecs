import type { ReactNode } from 'react'
import { describeDue } from '../lib/dates'
import { MAX_LEVEL, type VariantProgress } from '../lib/progress'
import { goBack, navigate } from '../lib/router'

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  first: 'M18 5l-7 7 7 7M6 5v14',
  book: 'M12 6.5C10 5 7 4.5 4 4.5v13c3 0 6 .5 8 2 2-1.5 5-2 8-2v-13c-3 0-6 .5-8 2zM12 6.5v13',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 14.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
}

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

export function Link({ to, className, children, label }: {
  to: string
  className?: string
  children: ReactNode
  label?: string
}) {
  return (
    <a
      href={`#${to}`}
      className={className}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault()
        navigate(to)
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
      <button type="button" className="icon-button" aria-label="Retour" onClick={() => goBack(parent)}>
        <Icon name="back" />
      </button>
      <div className="header-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {side}
    </header>
  )
}

export function Level({ progress, today }: { progress?: VariantProgress; today: string }) {
  if (!progress) return <p className="level">Pas encore travaillée</p>
  return (
    <p className="level">
      <span className="pips" aria-hidden="true">
        {Array.from({ length: MAX_LEVEL }, (_, i) => (
          <i key={i} className={i < progress.level ? 'on' : ''} />
        ))}
      </span>
      Niveau {progress.level}. {describeDue(progress.due, today)}
    </p>
  )
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`
