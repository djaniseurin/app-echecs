import { useState } from 'react'
import { Dragon, Icon, Scene } from '../components/art'
import { Pips, plural } from '../components/ui'
import { describeDue } from '../lib/dates'
import { MASTERED_LEVEL } from '../lib/progress'
import type { Line } from '../lib/repertoire'
import { feel, play } from '../lib/sound'
import { STAGES, ordinal } from '../lib/stage'
import type { saveResult } from '../lib/store'

interface Action {
  label: string
  action: () => void
}

/** Fin de variante, puis, si le dragon a grandi, l'écran du nouveau stade. */
export function Finish({ line, errors, outcome, primary, secondary }: {
  line: Line
  errors: number
  outcome: ReturnType<typeof saveResult>
  primary: Action
  secondary: Action
}) {
  const [showStage, setShowStage] = useState(false)
  const { before, after, today, stageBefore, stageAfter } = outcome
  const from = before?.level ?? 0
  const grew = stageAfter > stageBefore

  if (showStage) return <NewStage stage={stageAfter} line={line} onContinue={primary.action} />

  let gain = `Niveau ${after.level}`
  if (after.level !== from) gain = `Niveau ${from} → ${after.level}`
  else if (errors === 0 && before && before.due > today) gain = `Révision en avance : tu restes au niveau ${after.level}`
  if (after.level >= MASTERED_LEVEL) gain += ', maîtrisée'

  return (
    <div className="screen">
      <div className="lieu plein">
        <Scene place={line.opening} />
        <Dragon
          stage={stageBefore}
          mood={errors === 0 ? 'bravo' : 'explique'}
          width={226}
          anim={errors === 0 ? (stageBefore === 0 ? 'balance' : 'bond') : 'respire'}
        />
      </div>
      <main className="feuille fin">
        <h1>{errors === 0 ? 'Sans faute' : plural(errors, 'erreur')}</h1>
        <p>{line.name}</p>
        <p className="gain">
          <Pips level={after.level} />
          <b>{gain}</b>
        </p>
        <p className="retenir"><b>À retenir</b> {line.takeaway}</p>
        <p className="date">
          <Icon name="clock" />
          {describeDue(after.due, today)}
        </p>
      </main>
      <footer className="actions row">
        <button type="button" className="button" onClick={secondary.action}>{secondary.label}</button>
        <button
          type="button"
          className="button primary"
          onClick={() => {
            if (!grew) return primary.action()
            setShowStage(true)
            play('level')
            feel('level')
          }}
        >
          {primary.label}
        </button>
      </footer>
    </div>
  )
}

function NewStage({ stage, line, onContinue }: { stage: number; line: Line; onContinue: () => void }) {
  const next = STAGES[stage + 1]
  const at = STAGES[stage].at
  const title = stage === 1 ? "L'œuf a éclos" : stage === 4 ? 'Najdorf est adulte' : 'Najdorf a grandi'
  const done = at === 1 ? 'Tu as maîtrisé ta première variante.' : `Tu as maîtrisé ${at} variantes.`
  return (
    <div className="screen">
      <div className="lieu tout">
        <Scene place={line.opening} />
        <div className="rayons" aria-hidden="true" />
        <div className="evolution">
          <h1>{title}</h1>
          <p>
            {done} {next ? `Najdorf grandira à la ${ordinal(next.at)}.` : 'Il a fini de grandir.'}
          </p>
          <Dragon stage={stage} mood="bravo" width={270} anim="naitre" />
        </div>
        <footer className="actions">
          <button type="button" className="button primary big" onClick={onContinue}>Continuer</button>
        </footer>
      </div>
    </div>
  )
}
