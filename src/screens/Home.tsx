import { Dragon, Icon, Scene } from '../components/art'
import { Link, Tabs } from '../components/ui'
import { masteredCount, reviewQueue, streak } from '../lib/progress'
import { lines, linesOf, openings, type Opening } from '../lib/repertoire'
import { navigate } from '../lib/router'
import { reviewOptions, useStore } from '../lib/store'
import { useToday } from '../lib/useToday'

/** Les ouvertures de l'accueil, rangées par camp et par premier coup des blancs. */
const SECTIONS: { title: string; ids: Opening[] }[] = [
  { title: 'Noirs contre 1.e4', ids: openings.filter((o) => o.side === 'b' && o.against === '1.e4').map((o) => o.id) },
  { title: 'Noirs contre 1.d4', ids: openings.filter((o) => o.side === 'b' && o.against === '1.d4').map((o) => o.id) },
  { title: 'Avec les blancs', ids: openings.filter((o) => o.side === 'w').map((o) => o.id) },
]

export function Home() {
  const { progress, applyUpdate, settings } = useStore()
  const today = useToday()
  const queue = reviewQueue(lines, progress, today, reviewOptions(settings))
  const hasNew = queue.some((i) => i.isNew)
  const days = streak(progress.days, today)
  // Le décor est le lieu de la première variante à revoir.
  const place: Opening = queue[0]?.line.opening ?? settings.openings[0] ?? 'kings-indian'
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
        {SECTIONS.filter((section) => section.ids.length).map((section) => (
          <section key={section.title} className="groupe" aria-labelledby={`g-${section.title}`}>
            <h2 id={`g-${section.title}`}>{section.title}</h2>
            <div className="lieux">
              {section.ids.map((opening) => {
                const info = openings.find((o) => o.id === opening)!
                const { mastered, total } = masteredCount(linesOf(opening), progress)
                return (
                  <Link key={opening} to={`/ouverture/${opening}`} className="carte-lieu" label={`${info.name}, ${mastered} sur ${total} maîtrisées`}>
                    <Scene place={opening} />
                    <b>{info.shortName}</b>
                    <small>{mastered} / {total} maîtrisées</small>
                    <span className="bar" aria-hidden="true">
                      <i style={{ width: `${(mastered / total) * 100}%` }} />
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
      </main>
      <div className="pied">
        <Tabs current="openings" />
      </div>
    </div>
  )
}
