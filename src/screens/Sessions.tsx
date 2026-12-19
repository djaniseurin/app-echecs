import { useState } from 'react'
import { toDay } from '../lib/dates'
import { pickSurprise, reviewQueue } from '../lib/progress'
import { lines, linesOf, type Opening } from '../lib/repertoire'
import { goBack } from '../lib/router'
import { getState, reviewOptions } from '../lib/store'
import { Learn } from './Learn'
import { Train, type TrainProps } from './Train'
import { Header } from '../components/ui'

const queue = () => reviewQueue(lines, getState().progress, toDay(), reviewOptions())
const firstDue = () => queue()[0]

/** « Réviser aujourd'hui » : enchaîne les variantes dues, puis les nouvelles du jour. */
export function Review() {
  const [item, setItem] = useState(firstDue)
  const [learning, setLearning] = useState(item?.isNew ?? false)
  const home = () => goBack('/')

  if (!item) {
    return (
      <div className="screen">
        <Header title="Réviser aujourd'hui" parent="/" />
        <main><p className="empty">Tout est fait pour aujourd'hui. Reviens demain.</p></main>
      </div>
    )
  }
  if (learning) {
    return <Learn key={item.line.id} line={item.line} parent="/" isNew onTrain={() => setLearning(false)} />
  }
  const next = () => {
    const following = firstDue()
    if (!following) return home()
    setItem(following)
    setLearning(following.isNew)
  }
  return (
    <TrainWithNext key={item.line.id} line={item.line} parent="/" onFinish={home} finishLabel="Arrêter" onNext={next} nextLabel="Continuer" />
  )
}

/** Remplace « Continuer » par « Terminer » quand il ne reste plus rien à revoir. */
function TrainWithNext(props: Omit<TrainProps, 'onRestart'>) {
  const [round, setRound] = useState(0)
  const more = queue().some((i) => i.line.id !== props.line.id)
  return (
    <Train
      key={round}
      {...props}
      onRestart={() => setRound(round + 1)}
      {...(more ? {} : { onNext: undefined, finishLabel: 'Terminer' })}
    />
  )
}

export function Surprise({ opening }: { opening: Opening }) {
  const draw = (previous?: string) => pickSurprise(linesOf(opening), getState().progress, previous)
  const [{ line, round }, setDraw] = useState(() => ({ line: draw(), round: 0 }))
  const parent = `/ouverture/${opening}`
  return (
    <Train
      key={round}
      line={line}
      parent={parent}
      secret
      onFinish={() => goBack(parent)}
      finishLabel="Terminer"
      onNext={() => setDraw({ line: draw(line.id), round: round + 1 })}
      nextLabel="Une autre"
      onRestart={() => {}}
    />
  )
}
