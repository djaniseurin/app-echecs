import { useEffect, useRef, useState } from 'react'
import { Icon, type Anim, type Mood } from '../components/art'
import { Board } from '../components/Board'
import { Coach, Header } from '../components/ui'
import { isBlackPly, moveLabel, type Line } from '../lib/repertoire'
import { feel, moveSound, play } from '../lib/sound'
import { saveResult, useStore } from '../lib/store'
import { advance, askHint, playBlack, startTraining, type Training } from '../lib/training'
import { Finish } from './Finish'

/** Temps avant que l'application enchaîne seule. Toucher l'écran la fait enchaîner tout de suite. */
function pause(t: Training): number {
  if (t.ply === 0) return 600
  const lineOver = t.ply === t.line.plies.length
  return t.phase === 'replay' || lineOver ? 2500 : 1000
}

export interface TrainProps {
  line: Line
  parent: string
  /** Variante surprise : le nom et les commentaires de White restent cachés jusqu'à la fin. */
  secret?: boolean
  onFinish: () => void
  finishLabel: string
  onNext?: () => void
  nextLabel?: string
  onRestart: () => void
}

export function Train({ line, parent, secret = false, onFinish, finishLabel, onNext, nextLabel, onRestart }: TrainProps) {
  const { progress } = useStore()
  const [t, setT] = useState(() => startTraining(line))
  const [rejected, setRejected] = useState<{ from: string; to: string; n: number; kind: 'wrong' | 'other' }>()
  const [good, setGood] = useState<string>()
  const [event, setEvent] = useState(0)
  const [outcome, setOutcome] = useState<ReturnType<typeof saveResult>>()
  const advancedAt = useRef(0)
  const done = t.phase === 'done'
  const auto = t.awaiting === 'auto' && !done

  function moveOn() {
    const next = advance(t)
    if (next === t) return
    setT(next)
    setRejected(undefined)
    setGood(undefined)
    if (next.phase === 'done') play('done')
    else if (next.ply > t.ply) play(moveSound(line.plies[next.ply - 1].san))
  }

  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(moveOn, pause(t))
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, auto])

  function onMove(from: string, to: string) {
    const { training, result } = playBlack(t, from, to)
    if (result === 'illegal') return
    setT(training)
    setEvent((n) => n + 1)
    if (result === 'good') {
      setRejected(undefined)
      setGood(to)
      play('good')
      feel('good')
      // Enregistré dès la fin de la variante, même si tu quittes avant de rejouer tes erreurs.
      if (training.phase === 'main' && training.ply === line.plies.length) {
        setOutcome(saveResult(line.id, training.errors))
      }
    } else {
      setGood(undefined)
      setRejected((r) => ({ from, to, n: (r?.n ?? 0) + 1, kind: result }))
      if (result === 'wrong') {
        play('wrong')
        feel('wrong')
      }
    }
  }

  function onHint() {
    // Le toucher qui vient de faire jouer White ne doit pas aussi coûter un indice.
    if (performance.now() - advancedAt.current < 400) return
    setT(askHint(t))
    setRejected(undefined)
    setEvent((n) => n + 1)
  }

  if (done && outcome) {
    return (
      <Finish
        line={line}
        errors={t.errors}
        outcome={outcome}
        primary={onNext ? { label: nextLabel!, action: onNext } : { label: finishLabel, action: onFinish }}
        secondary={onNext ? { label: finishLabel, action: onFinish } : { label: 'Rejouer', action: onRestart }}
      />
    )
  }

  const expected = line.plies[t.ply]
  const last = t.ply > 0 ? line.plies[t.ply - 1] : undefined
  const blackMoves = line.plies.length / 2
  const step = t.phase === 'replay' ? `${t.replayIndex + 1}/${t.missed.length}` : `${Math.floor(t.ply / 2)}/${blackMoves}`

  // Ton dernier coup puis la réponse de White : les deux commentaires restent lisibles.
  const whiteIndex = t.awaiting === 'black' ? t.ply - 1 : -1
  const blackIndex = t.awaiting === 'black' ? (t.phase === 'main' ? t.ply - 2 : -1) : t.ply - 1
  const line1 = blackIndex >= 1 && isBlackPly(blackIndex) ? line.plies[blackIndex] : undefined

  const justPlayed = t.awaiting === 'auto' && t.ply > 0 && isBlackPly(t.ply - 1)
  let mood: Mood = t.ply === 0 ? 'reflechit' : 'explique'
  let anim: Anim | undefined
  if (t.notice?.kind === 'wrong') [mood, anim] = ['oups', 'secoue']
  else if (t.hint > 0) mood = 'astuce'
  else if (justPlayed) [mood, anim] = ['bravo', progress.stage === 0 ? 'balance' : 'bond']

  return (
    <div
      className="screen seance"
      onPointerDownCapture={(e) => {
        if (!auto || (e.target as Element).closest('.header')) return
        advancedAt.current = performance.now()
        moveOn()
      }}
    >
      <Header
        title={secret ? 'Variante surprise' : line.name}
        subtitle={t.phase === 'replay' ? 'Coups à reprendre' : secret ? 'Trouve les coups, le nom vient à la fin' : line.trigger}
        parent={parent}
        side={<span className="step" aria-label={`Coup ${step.replace('/', ' sur ')}`}>{step}</span>}
      />
      <Board
        fen={line.fens[t.ply]}
        lastMove={last}
        interactive={t.awaiting === 'black'}
        hintFrom={t.awaiting === 'black' && t.hint >= 1 ? expected.from : undefined}
        hintTo={t.awaiting === 'black' && t.hint === 2 ? expected.to : undefined}
        rejected={rejected}
        good={good}
        onMove={onMove}
      />
      <main className="panel">
        <Coach stage={progress.stage} mood={mood} anim={anim} animKey={event} good={justPlayed && !t.notice}>
          {t.notice && <p className={`notice ${t.notice.kind}`}>{t.notice.text}</p>}
          {t.ply === 0 && <p>White commence. Tu joues les noirs.</p>}
          {line1 && (
            <p>
              <b>{moveLabel(blackIndex, line1.san)}</b> {line1.comment}
            </p>
          )}
          {whiteIndex >= 0 && (
            <p className="blanc">
              <b>{moveLabel(whiteIndex, line.plies[whiteIndex].san)}</b> {secret ? '' : line.plies[whiteIndex].comment}
            </p>
          )}
          {t.phase === 'replay' && t.awaiting === 'black' && !t.notice && <p>Ce coup t'a échappé. Retrouve la réponse des noirs.</p>}
        </Coach>
      </main>
      <footer className="actions">
        <button type="button" className="button" disabled={t.hint === 2 || t.awaiting !== 'black'} onClick={onHint}>
          <Icon name="hint" />
          {t.hint === 0 ? 'Indice' : t.hint === 1 ? 'Montrer la case' : 'Joue le coup entouré'}
        </button>
      </footer>
    </div>
  )
}
