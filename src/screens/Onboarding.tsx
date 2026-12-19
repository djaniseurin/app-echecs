import { useState } from 'react'
import { Dragon, Scene } from '../components/art'
import { changeSettings } from '../lib/store'

/** Premier lancement, en trois écrans. Ne s'affiche que si la progression est vide. */
export function Onboarding() {
  const [step, setStep] = useState(0)
  const done = () => void changeSettings({ onboarded: true })
  const pages = [
    {
      title: 'Voici ton œuf de dragon',
      text: 'Il éclot quand tu maîtrises ta première variante.',
      art: (
        <div className="lieu">
          <Scene place="sicilian" />
          <Dragon stage={0} width={190} anim="balance" />
        </div>
      ),
    },
    {
      title: 'Une ouverture, un lieu',
      text: "L'île de la Sicilian Defense contre 1.e4, le palais de la King's Indian contre 1.d4, et huit autres lieux à découvrir.",
      art: (
        <div className="lieu double">
          <Scene place="sicilian" />
          <Scene place="kings-indian" />
        </div>
      ),
    },
    {
      title: 'Un peu chaque jour',
      text: 'Une variante réussie revient de plus en plus tard. Ta progression reste sur ce téléphone.',
      art: (
        <div className="lieu delais">
          <Scene place="kings-indian" />
          <ol aria-label="Délais entre deux révisions">
            {[1, 3, 7, 14, 30].map((n) => (
              <li key={n}>
                <b>{n}</b>
                {n > 1 ? 'jours' : 'jour'}
              </li>
            ))}
          </ol>
        </div>
      ),
    },
  ]
  const page = pages[step]
  return (
    <div className="screen">
      <div className="accueil-neuf">
        <button type="button" className="passer" onClick={done}>Passer</button>
        {page.art}
        <div>
          <h1>{page.title}</h1>
          <p>{page.text}</p>
          <span className="points" aria-label={`Écran ${step + 1} sur 3`}>
            {pages.map((_, i) => (
              <i key={i} className={i === step ? 'on' : ''} />
            ))}
          </span>
        </div>
        <footer className="actions">
          <button
            type="button"
            className="button primary big"
            onClick={() => (step < 2 ? setStep(step + 1) : done())}
          >
            {step < 2 ? 'Suivant' : 'Commencer'}
          </button>
        </footer>
      </div>
    </div>
  )
}
