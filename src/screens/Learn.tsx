import { useEffect, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { Header, Icon } from '../components/ui'
import { isBlackPly, moveLabel, type Line } from '../lib/repertoire'
import { play } from '../lib/sound'

export function Learn({ line, parent, isNew = false, onTrain }: {
  line: Line
  parent: string
  isNew?: boolean
  onTrain: () => void
}) {
  // Nombre de demi-coups affichés : 0 = position de départ.
  const [{ ply, forward }, setView] = useState({ ply: 0, forward: false })
  const list = useRef<HTMLOListElement>(null)
  const last = line.plies.length
  const current = ply > 0 ? line.plies[ply - 1] : undefined

  const go = (to: number) => {
    const next = Math.min(last, Math.max(0, to))
    if (next === ply) return
    setView({ ply: next, forward: next === ply + 1 })
    play('move')
  }

  useEffect(() => {
    const box = list.current
    const item = box?.querySelector<HTMLElement>('[aria-current]')
    if (!box) return
    box.scrollTop = item ? item.offsetTop - (box.clientHeight - item.clientHeight) / 2 : 0
  }, [ply])

  return (
    <div className="game">
      <Header title={line.name} subtitle={isNew ? `Nouvelle variante : ${line.trigger}` : line.trigger} parent={parent} />
      <Board fen={line.fens[ply]} lastMove={current} animate={forward} />
      <main className="panel">
        <div className="comment" aria-live="polite">
          {current ? (
            <p>
              <b>{moveLabel(ply - 1, current.san)}</b> {current.comment}
            </p>
          ) : (
            <p>Avance coup par coup avec la flèche, ou touche un coup dans la liste.</p>
          )}
          {ply === last && <p className="takeaway"><b>À retenir</b> {line.takeaway}</p>}
        </div>
        <ol className="moves" aria-label="Liste des coups" ref={list}>
          {line.plies.map((p, i) => (
            <li key={i}>
              <button type="button" aria-current={i === ply - 1 ? 'step' : undefined} onClick={() => go(i + 1)}>
                {!isBlackPly(i) && <span>{i / 2 + 1}.</span>}
                {p.san}
              </button>
            </li>
          ))}
        </ol>
      </main>
      <footer className="actions row">
        <button type="button" className="button square-button" aria-label="Revenir au début" disabled={ply === 0} onClick={() => go(0)}>
          <Icon name="first" />
        </button>
        <button type="button" className="button square-button" aria-label="Coup précédent" disabled={ply === 0} onClick={() => go(ply - 1)}>
          <Icon name="prev" />
        </button>
        <button type="button" className={`button ${ply === last ? 'primary' : ''}`} onClick={onTrain}>M'entraîner</button>
        <button type="button" className="button square-button strong" aria-label="Coup suivant" disabled={ply === last} onClick={() => go(ply + 1)}>
          <Icon name="next" />
        </button>
      </footer>
    </div>
  )
}
