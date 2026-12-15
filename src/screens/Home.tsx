import { MiniBoard } from '../components/Board'
import { Icon, Link, Tabs, plural } from '../components/ui'
import { addDays } from '../lib/dates'
import { masteredCount, reviewQueue, streak } from '../lib/progress'
import { OPENINGS, getLine, lines, linesOf, type Opening } from '../lib/repertoire'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { useToday } from '../lib/useToday'

/** Position qui illustre chaque carte : variante et nombre de demi-coups, tirés des données. */
const COVER: Record<Opening, [id: string, ply: number]> = {
  sicilian: ['sic-dra', 10],
  'kings-indian': ['kid-base', 10],
}

export function Home() {
  const { progress, applyUpdate } = useStore()
  const today = useToday()
  const queue = reviewQueue(lines, progress, today)
  const hasNew = queue.some((i) => i.isNew)
  const days = streak(progress.days, today)
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  return (
    <div className="page">
      <header className="home-header">
        <h1>Mes ouvertures</h1>
        <Link to="/reglages" className="icon-button" label="Réglages">
          <Icon name="settings" />
        </Link>
      </header>
      <main>
        {applyUpdate && (
          <div className="banner">
            <p>Une nouvelle version est prête.</p>
            <button type="button" className="button small" onClick={applyUpdate}>Mettre à jour</button>
          </div>
        )}
        <section className="streak" aria-label="Régularité">
          <p>
            <strong>{days}</strong> {days > 1 ? "jours d'affilée" : "jour d'affilée"}
          </p>
          <ol aria-hidden="true">
            {week.map((day) => (
              <li key={day} className={`${progress.days.includes(day) ? 'on' : ''} ${day === today ? 'today' : ''}`}>
                {new Date(`${day}T12:00`).toLocaleDateString('fr-FR', { weekday: 'narrow' })}
              </li>
            ))}
          </ol>
        </section>

        {(Object.keys(OPENINGS) as Opening[]).map((opening) => {
          const { mastered, total } = masteredCount(linesOf(opening), progress)
          const [id, ply] = COVER[opening]
          const line = getLine(id)
          return (
            <Link key={opening} to={`/ouverture/${opening}`} className="opening-card">
              {line && <MiniBoard fen={line.fens[ply]} />}
              <div>
                <h2>{OPENINGS[opening]}</h2>
                <p>Contre {opening === 'sicilian' ? '1.e4' : '1.d4'}</p>
                <p className="count">
                  <strong>{mastered}</strong> / {total} maîtrisées
                </p>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: `${(mastered / total) * 100}%` }} />
                </div>
              </div>
            </Link>
          )
        })}
      </main>
      <footer className="actions with-tabs">
        <button
          type="button"
          className="button primary big"
          disabled={queue.length === 0}
          onClick={() => navigate('/revision')}
        >
          Réviser aujourd'hui
          <small>
            {queue.length === 0
              ? 'Tout est fait. Reviens demain.'
              : `${plural(queue.length, 'variante')}${hasNew ? (queue.length > 1 ? ', dont une nouvelle' : ' à découvrir') : ' à revoir'}`}
          </small>
        </button>
        <Tabs current="openings" />
      </footer>
    </div>
  )
}
