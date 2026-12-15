import { useEffect, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { Header, plural } from '../components/ui'
import { describeDue } from '../lib/dates'
import { isBlackPly, moveLabel, type Line } from '../lib/repertoire'
import { play } from '../lib/sound'
import { saveResult } from '../lib/store'
import { advance, askHint, playBlack, startTraining, type Training } from '../lib/training'

/** Temps avant que l'application enchaîne seule. Toucher l'écran la fait enchaîner tout de suite. */
function pause(t: Training): number {
  if (t.ply === 0) return 600
  const lineOver = t.ply === t.line.plies.length
  return t.phase === 'replay' || lineOver ? 2500 : 1000
}

interface Props {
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

export function Train({ line, parent, secret = false, onFinish, finishLabel, onNext, nextLabel, onRestart }: Props) {
  const [t, setT] = useState(() => startTraining(line))
  const [rejected, setRejected] = useState<{ from: string; to: string; n: number; kind: 'wrong' | 'other' }>()
  const [outcome, setOutcome] = useState<ReturnType<typeof saveResult>>()
  const advancedAt = useRef(0)
  const done = t.phase === 'done'
  const auto = t.awaiting === 'auto' && !done

  function moveOn() {
    const next = advance(t)
    if (next === t) return
    setT(next)
    setRejected(undefined)
    play(next.phase === 'done' ? 'done' : 'move')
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
    if (result === 'good') {
      setRejected(undefined)
      play('move')
      // Enregistré dès la fin de la variante, même si tu quittes avant de rejouer tes erreurs.
      if (training.phase === 'main' && training.ply === line.plies.length) {
        setOutcome(saveResult(line.id, training.errors))
      }
    } else {
      setRejected((r) => ({ from, to, n: (r?.n ?? 0) + 1, kind: result }))
      if (result === 'wrong') play('wrong')
    }
  }

  function onHint() {
    // Le toucher qui vient de faire jouer White ne doit pas aussi coûter un indice.
    if (performance.now() - advancedAt.current < 400) return
    setT(askHint(t))
    setRejected(undefined)
  }

  const expected = line.plies[t.ply]
  const last = t.ply > 0 ? line.plies[t.ply - 1] : undefined
  const hidden = secret && !done
  const blackMoves = line.plies.length / 2
  const step = t.phase === 'replay' ? `${t.replayIndex + 1}/${t.missed.length}` : `${Math.floor(t.ply / 2)}/${blackMoves}`

  // Coup de White affiché, précédé de ton dernier coup : le commentaire reste lisible.
  const whiteIndex = !done && t.awaiting === 'black' ? t.ply - 1 : -1
  const blackIndex = t.awaiting === 'black' ? (t.phase === 'main' ? t.ply - 2 : -1) : t.ply - 1
  const line1 = blackIndex >= 1 && isBlackPly(blackIndex) ? line.plies[blackIndex] : undefined

  return (
    <div
      className="game"
      onPointerDownCapture={(e) => {
        if (!auto || (e.target as Element).closest('.header')) return
        advancedAt.current = performance.now()
        moveOn()
      }}
    >
      <Header
        title={hidden ? 'Variante surprise' : line.name}
        subtitle={
          t.phase === 'replay' ? 'Coups à reprendre' : hidden ? 'Trouve les coups, le nom vient à la fin' : line.trigger
        }
        parent={parent}
        side={!done && <span className="step" aria-label={`Coup ${step.replace('/', ' sur ')}`}>{step}</span>}
      />
      <Board
        fen={line.fens[t.ply]}
        lastMove={last}
        interactive={t.awaiting === 'black'}
        hintFrom={t.awaiting === 'black' && t.hint >= 1 ? expected.from : undefined}
        hintTo={t.awaiting === 'black' && t.hint === 2 ? expected.to : undefined}
        rejected={rejected}
        onMove={onMove}
      />
      <main className="panel scroll">
        <div className="comment" aria-live="polite">
          {t.notice && <p className={`notice ${t.notice.kind}`}>{t.notice.text}</p>}
          {t.ply === 0 && <p>White commence. Tu joues les noirs.</p>}
          {line1 && (
            <p>
              <b>{moveLabel(blackIndex, line1.san)}</b> {line1.comment}
            </p>
          )}
          {whiteIndex >= 0 && (
            <p className="white-move">
              <b>{moveLabel(whiteIndex, line.plies[whiteIndex].san)}</b>{' '}
              {hidden ? '' : line.plies[whiteIndex].comment}
            </p>
          )}
          {t.phase === 'replay' && t.awaiting === 'black' && !t.notice && (
            <p>Ce coup t'a échappé. Retrouve la réponse des noirs.</p>
          )}
          {done && outcome && (
            <>
              <p className="takeaway"><b>À retenir</b> {line.takeaway}</p>
              <p className="result">
                <b>{t.errors === 0 ? 'Sans faute.' : `${plural(t.errors, 'erreur')}.`}</b>{' '}
                {describeOutcome(outcome, t.errors)}
              </p>
            </>
          )}
        </div>
      </main>
      <footer className="actions row">
        {done ? (
          <>
            {onNext ? (
              <>
                <button type="button" className="button" onClick={onFinish}>{finishLabel}</button>
                <button type="button" className="button primary" onClick={onNext}>{nextLabel}</button>
              </>
            ) : (
              <>
                <button type="button" className="button" onClick={onRestart}>Rejouer</button>
                <button type="button" className="button primary" onClick={onFinish}>{finishLabel}</button>
              </>
            )}
          </>
        ) : (
          <button type="button" className="button" disabled={t.hint === 2} onClick={onHint}>
            {t.hint === 0 ? 'Indice' : t.hint === 1 ? 'Montrer la case' : 'Joue le coup entouré'}
          </button>
        )}
      </footer>
    </div>
  )
}

function describeOutcome({ before, after, today }: ReturnType<typeof saveResult>, errors: number): string {
  const due = `${describeDue(after.due, today)}.`
  const from = before?.level ?? 0
  if (after.level !== from) return `Niveau ${from} → ${after.level}. ${due}`
  if (errors === 0 && before && before.due > today) {
    return `Révision en avance : tu restes au niveau ${after.level}. ${due}`
  }
  return `Niveau ${after.level}. ${due}`
}
