import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import cartes from '../art/cartes.json'
import cartesLieux from '../art/cartes-lieux.json'
import { Dragon, Icon, Scene, type IconName } from '../components/art'
import { MiniBoard } from '../components/Board'
import { Pips, levelText } from '../components/ui'
import type { Day } from '../lib/dates'
import { masteredCount, MASTERED_LEVEL, reviewQueue, type Progress } from '../lib/progress'
import { getOpening, groupsOf, lines, linesOf, type Line, type Opening } from '../lib/repertoire'
import { goBack, navigate } from '../lib/router'
import { reviewOptions, useStore } from '../lib/store'
import { useToday } from '../lib/useToday'

interface Zone {
  height: number
  background: string
  color: string | null
  bord: string | null
  viewBox: string
  decor: string
  subtitle: string
}

/** Cartes du kit (Sicilian, King's Indian) et des lieux dessinés ensuite. */
const MAPS = { ...cartesLieux, ...cartes } as Record<string, { zones: Zone[]; lefts: number[] }>

const STEP = 122
const FIRST = 118
/** Positions de secours, si le nombre de variantes ne correspond plus à la maquette. */
const LEFTS = [30, 66, 36, 68, 32, 64, 34, 66]

interface StepState {
  className: string
  label: string
  icon?: IconName
  level: number
}

function stepState(line: Line, progress: Progress, today: Day, newIds: Set<string>): StepState {
  const v = progress.variants[line.id]
  const level = v?.level ?? 0
  if (line.alternative) return { className: 'alternative', label: v ? `Niveau ${level}` : 'Pour plus tard', icon: 'book', level }
  if (!v) {
    return newIds.has(line.id)
      ? { className: 'suivante', label: 'Nouvelle du jour', icon: 'star', level }
      : { className: 'nouvelle', label: 'À découvrir', icon: 'pawn', level }
  }
  if (v.due <= today) return { className: 'due', label: 'À revoir', icon: 'review', level }
  if (level >= MASTERED_LEVEL) return { className: 'maitrisee', label: 'Maîtrisée', icon: 'check', level }
  return { className: 'cours', label: `Niveau ${level}`, level }
}

export function OpeningPage({ opening, selected, ideas = false }: { opening: Opening; selected?: Line; ideas?: boolean }) {
  const { progress, settings } = useStore()
  const info = getOpening(opening)!
  const today = useToday()
  const here = useRef<HTMLElement>(null)
  const { mastered, total } = masteredCount(linesOf(opening), progress)
  const newIds = new Set(reviewQueue(lines, progress, today, reviewOptions(settings)).filter((i) => i.isNew).map((i) => i.line.id))
  const map = MAPS[opening]

  // Hauteur de chaque zone : 96 px + 122 px par étape, comme dans la maquette.
  let top = 0
  let index = 0
  const zones = groupsOf(opening).map(({ group, lines: ls }, z) => {
    const zone = { ...map.zones[Math.min(z, map.zones.length - 1)], group, top, height: 96 + STEP * ls.length }
    const steps = ls.map((line, i) => {
      const left = map.lefts.length === linesOf(opening).length ? map.lefts[index] : LEFTS[index % LEFTS.length]
      index++
      return { line, left, top: top + FIRST + STEP * i, state: stepState(line, progress, today, newIds) }
    })
    top += zone.height
    return { zone, steps }
  })
  const height = top
  const steps = zones.flatMap((z) => z.steps)
  // Le dragon attend à côté de la première variante à revoir, sinon de la nouvelle du jour.
  const dragonStep = steps.find((s) => s.state.className === 'due') ?? steps.find((s) => s.state.className === 'suivante')

  // Chemin pointillé d'une étape à la suivante, dans chaque zone.
  const trace = zones
    .map(({ steps: ss }) =>
      ss
        .map((s, i) => {
          const x = +(s.left * 3.6).toFixed(1)
          if (i === 0) return `M${x} ${s.top}`
          const p = ss[i - 1]
          const px = +(p.left * 3.6).toFixed(1)
          return `C${px} ${p.top + 62} ${x} ${s.top - 60} ${x} ${s.top}`
        })
        .join(' '),
    )
    .join(' ')

  // À l'ouverture, la page se place sur l'étape du dragon.
  useLayoutEffect(() => {
    here.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div className="screen carte">
      <header className="lieu entete">
        <Scene place={opening} />
        <button type="button" className="rond" aria-label="Retour" onClick={() => goBack('/')}>
          <Icon name="back" />
        </button>
        <div>
          <h1>{info.name}</h1>
          <p>
            {mastered} {mastered > 1 ? 'variantes maîtrisées' : 'variante maîtrisée'} sur {total}
          </p>
        </div>
      </header>
      <main className="chemin" style={{ height }}>
        {zones.map(({ zone }) => (
          <section
            key={zone.group}
            className="zone"
            style={{ height: zone.height, background: zone.background, color: zone.color ?? undefined }}
          >
            {zone.bord && (
              <svg className="bord" viewBox="0 0 360 30" preserveAspectRatio="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: zone.bord }} />
            )}
            <svg
              className="decor"
              // Les décors des nouveaux lieux sont dessinés sur une grande hauteur, coupée à celle de la zone.
              viewBox={zone.viewBox === '0 0 360 1400' ? `0 0 360 ${zone.height}` : zone.viewBox}
              preserveAspectRatio={zone.viewBox === '0 0 360 1400' ? 'xMidYMin slice' : undefined}
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: zone.decor }}
            />
            <h2>{zone.group}</h2>
            <p>{zone.subtitle}</p>
          </section>
        ))}
        <svg className="trace" viewBox={`0 0 360 ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden="true">
          <path d={trace} />
        </svg>
        {steps.map(({ line, left, top: y, state }) => (
          <a
            key={line.id}
            ref={dragonStep?.line.id === line.id ? (here as React.Ref<HTMLAnchorElement>) : undefined}
            href={`#/ouverture/${opening}/${line.id}`}
            className={`etape ${state.className}`}
            style={{ left: `${left}%`, top: y }}
            aria-label={`${line.name}, ${state.label}`}
            onClick={(e) => {
              e.preventDefault()
              navigate(`/ouverture/${opening}/${line.id}`)
            }}
          >
            <span className="jeton">
              <svg viewBox="0 0 72 72" aria-hidden="true">
                <circle className="fond" cx="36" cy="36" r="32" />
                {state.level > 0 && (
                  <circle className="niveau" cx="36" cy="36" r="32" pathLength="5" strokeDasharray={`${state.level} 5`} />
                )}
              </svg>
              {state.icon ? <Icon name={state.icon} /> : <b>{state.level}</b>}
            </span>
            <span className="nom" aria-hidden="true">
              <b>{line.name}</b>
              <small>{state.label}</small>
            </span>
          </a>
        ))}
        {dragonStep && (
          <span className="ici" style={{ left: `${dragonStep.left < 50 ? 66 : 38}%`, top: dragonStep.top }}>
            <Dragon stage={progress.stage} width={124} anim="respire" hidden />
          </span>
        )}
      </main>
      <footer className="actions pied row">
        <button type="button" className="button" onClick={() => navigate(`/ouverture/${opening}/idees`)}>
          <Icon name="book" />
          Les idées clés
        </button>
        <button type="button" className="button" onClick={() => navigate(`/surprise/${opening}`)}>
          <Icon name="surprise" />
          Variante surprise
        </button>
      </footer>
      {selected && <Sheet key={selected.id} line={selected} progress={progress} today={today} />}
      {ideas && (
        <Drawer parent={`/ouverture/${opening}`} labelledBy="idees-titre" className="idees">
          <h2 id="idees-titre">Les idées clés</h2>
          <p className="sous-titre">{info.name}, {info.side === 'w' ? 'avec les blancs' : `contre ${info.against}`}</p>
          <ol>
            {info.ideas.map((idea) => (
              <li key={idea.title}>
                <b>{idea.title}</b>
                <p>{idea.text}</p>
              </li>
            ))}
          </ol>
        </Drawer>
      )}
    </div>
  )
}

/** Fiche d'une variante. */
function Sheet({ line, progress, today }: { line: Line; progress: Progress; today: Day }) {
  const v = progress.variants[line.id]
  const lastPly = line.plies.at(-1)
  return (
    <Drawer parent={`/ouverture/${line.opening}`} labelledBy="fiche-titre">
                <div className="fiche">
          <MiniBoard fen={line.fens[line.fens.length - 1]} lastMove={lastPly} side={line.side} />
          <div>
            <h2 id="fiche-titre">{line.name}</h2>
            <p>{line.trigger}</p>
          </div>
        </div>
        <p className="etat">
          {v && <Pips level={v.level} />}
          {levelText(v, today)}
        </p>
        <div className="row">
          <button type="button" className="button" onClick={() => navigate(`/apprendre/${line.id}`, { replace: true })}>
            Apprendre
          </button>
          <button type="button" className="button primary" onClick={() => navigate(`/entrainer/${line.id}`, { replace: true })}>
            M'entraîner
          </button>
        </div>
    </Drawer>
  )
}

/** Tiroir qui monte du bas et se ferme en glissant vers le bas, avec Échap ou en touchant le voile. */
function Drawer({ parent, labelledBy, className = '', children }: { parent: string; labelledBy: string; className?: string; children: React.ReactNode }) {
  const [closing, setClosing] = useState(false)
  const sheet = useRef<HTMLElement>(null)
  const drag = useRef<{ y: number; id: number } | null>(null)

  const close = () => {
    if (closing) return
    setClosing(true)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => goBack(parent), reduced ? 0 : 200)
  }

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    sheet.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div className={`voile ${closing ? 'ferme' : ''}`} onClick={close} />
      <section
        ref={sheet}
        className={`tiroir ${className} ${closing ? 'ferme' : ''}`}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={labelledBy}
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button') || sheet.current!.scrollTop > 0) return
          drag.current = { y: e.clientY, id: e.pointerId }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          const dy = Math.max(0, e.clientY - d.y)
          sheet.current!.style.transform = `translateY(${dy}px)`
        }}
        onPointerUp={(e) => {
          const d = drag.current
          drag.current = null
          if (!d) return
          if (e.clientY - d.y > 70) close()
          else sheet.current!.style.transform = ''
        }}
        onPointerCancel={() => {
          drag.current = null
          sheet.current!.style.transform = ''
        }}
      >
        <span className="poignee" aria-hidden="true" />
        {children}
      </section>
    </>
  )
}
