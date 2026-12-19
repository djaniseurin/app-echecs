import { Dragon, Icon, Scene } from '../components/art'
import { Link, Tabs } from '../components/ui'
import { masteredCount, reviewQueue, streak } from '../lib/progress'
import { lines, linesOf, type Opening } from '../lib/repertoire'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { useToday } from '../lib/useToday'

/** Noms courts : les deux cartes tiennent côte à côte. */
const SHORT: Record<Opening, string> = { sicilian: 'Sicilian Defense', 'kings-indian': "King's Indian" }

export function Home() {
  const { progress, applyUpdate } = useStore()
  const today = useToday()
  const queue = reviewQueue(lines, progress, today)
  const hasNew = queue.some((i) => i.isNew)
  const days = streak(progress.days, today)
  // Le décor est le lieu de la première variante à revoir.
  const place: Opening = queue[0]?.line.opening ?? 'kings-indian'
  const message =
    queue.length === 0
      ? 'Tout est fait. Reviens demain.'
      : queue.length === 1
        ? hasNew ? 'Une nouvelle variante t\'attend.' : 'Une variante t\'attend.'
        : `${queue.length} variantes t'attendent${hasNew ? ', dont une nouvelle' : ''}.`

  return (
    <div className="screen">
      <header className="lieu accueil">
        <Scene place={place} />
        <div className="haut">
          <h1>Mes ouvertures</h1>
          <Link to="/reglages" className="rond" label="Réglages">
            <Icon name="settings" />
          </Link>
        </div>
        <p className="serie">
          <Icon name="flame" />
          <b>{days > 1 ? `${days} jours` : `${days} jour`}</b> d'affilée
        </p>
        <div className="duo">
          <Dragon stage={progress.stage} mood={queue.length ? 'explique' : 'bravo'} width={176} anim="respire" />
          <p className="bulle gauche">{message}</p>
        </div>
      </header>
      <main className="feuille">
        {applyUpdate && (
          <div className="banner">
            <p>Une nouvelle version est prête.</p>
            <button type="button" className="button" onClick={applyUpdate}>Mettre à jour</button>
          </div>
        )}
        {queue.length ? (
          <button type="button" className="button primary big" onClick={() => navigate('/revision')}>
            Réviser aujourd'hui
          </button>
        ) : (
          <button type="button" className="button primary big" onClick={() => navigate(`/surprise/${place}`)}>
            Variante surprise
          </button>
        )}
        <div className="lieux">
          {(['sicilian', 'kings-indian'] as const).map((opening) => {
            const { mastered, total } = masteredCount(linesOf(opening), progress)
            return (
              <Link key={opening} to={`/ouverture/${opening}`} className="carte-lieu">
                <Scene place={opening} />
                <b>{SHORT[opening]}</b>
                <small>{mastered} / {total} maîtrisées</small>
                <span className="bar" aria-hidden="true">
                  <i style={{ width: `${(mastered / total) * 100}%` }} />
                </span>
              </Link>
            )
          })}
        </div>
      </main>
      <div className="pied">
        <Tabs current="openings" />
      </div>
    </div>
  )
}
