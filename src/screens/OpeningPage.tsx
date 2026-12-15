import { Header, Level, Link, plural } from '../components/ui'
import { masteredCount } from '../lib/progress'
import { OPENINGS, groupsOf, linesOf, type Opening } from '../lib/repertoire'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { useToday } from '../lib/useToday'

export function OpeningPage({ opening }: { opening: Opening }) {
  const { progress } = useStore()
  const today = useToday()
  const { mastered, total } = masteredCount(linesOf(opening), progress)
  return (
    <div className="page">
      <Header
        title={OPENINGS[opening]}
        subtitle={`${plural(mastered, 'variante maîtrisée', 'variantes maîtrisées')} sur ${total}`}
        parent="/"
      />
      <main>
        {groupsOf(opening).map(({ group, lines }) => (
          <section key={group} className="group">
            <h2>{group}</h2>
            {lines.some((l) => l.alternative) && (
              <p className="note">Jamais proposées dans les révisions. Ouvre-les quand tu veux.</p>
            )}
            <ul>
              {lines.map((line) => (
                <li key={line.id} className="variant">
                  <h3>{line.name}</h3>
                  <p className="trigger">{line.trigger}</p>
                  <Level progress={progress.variants[line.id]} today={today} />
                  <div className="variant-actions">
                    <Link to={`/apprendre/${line.id}`} label={`Apprendre ${line.name}`}>Apprendre</Link>
                    <Link to={`/entrainer/${line.id}`} label={`M'entraîner sur ${line.name}`}>M'entraîner</Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <footer className="actions">
        <button type="button" className="button primary" onClick={() => navigate(`/surprise/${opening}`)}>
          Variante surprise
        </button>
      </footer>
    </div>
  )
}
