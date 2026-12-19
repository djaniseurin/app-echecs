import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/art'
import { Board } from '../components/Board'
import { Coach, Header } from '../components/ui'
import { isBlackPly, moveLabel, type Line } from '../lib/repertoire'
import { arrival, moveSound, play } from '../lib/sound'
import { useStore } from '../lib/store'

export function Learn({ line, parent, isNew = false, onTrain }: {
  line: Line
  parent: string
  isNew?: boolean
  onTrain: () => void
}) {
  const { progress } = useStore()
  // Nombre de demi-coups affichés : 0 = position de départ.
  const [{ ply, forward }, setView] = useState({ ply: 0, forward: false })
  const list = useRef<HTMLOListElement>(null)
  const last = line.plies.length
  const current = ply > 0 ? line.plies[ply - 1] : undefined

  const go = (to: number) => {
    const next = Math.min(last, Math.max(0, to))
    if (next === ply) return
    setView({ ply: next, forward: next === ply + 1 })
    // Un coup en avant glisse puis sonne ; revenir en arrière ou sauter ne joue aucun coup, donc aucun son.
    if (next === ply + 1) play(moveSound(line.plies[next - 1].san), arrival())
  }

  // Le coup affiché reste visible dans la bande des coups.
  useEffect(() => {
    const box = list.current
    const item = box?.querySelector<HTMLElement>('[aria-current]')?.parentElement
    if (!box) return
    box.scrollLeft = item ? item.offsetLeft - (box.clientWidth - item.clientWidth) / 2 : 0
  }, [ply])

  return (
    <div className="screen seance">
      <Header title={line.name} subtitle={isNew ? `Nouvelle variante : ${line.trigger}` : line.trigger} parent={parent} />
      <Board fen={line.fens[ply]} side={line.side} lastMove={current} animate={forward} />
      <main className="panel">
        <Coach stage={progress.stage} mood={current ? 'explique' : 'reflechit'}>
          {current ? (
            <p>
              <b>{moveLabel(ply - 1, current.san)}</b> {current.comment}
            </p>
          ) : (
            <p>Avance coup par coup avec la flèche, ou touche un coup dans la liste.</p>
          )}
          {ply === last && <p><b>À retenir</b> {line.takeaway}</p>}
        </Coach>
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
        <button type="button" className="button carre" aria-label="Revenir au début" disabled={ply === 0} onClick={() => go(0)}>
          <Icon name="first" />
        </button>
        <button type="button" className="button carre" aria-label="Coup précédent" disabled={ply === 0} onClick={() => go(ply - 1)}>
          <Icon name="prev" />
        </button>
        <button type="button" className={`button ${ply === last ? 'primary' : ''}`} onClick={onTrain}>M'entraîner</button>
        <button type="button" className="button carre fort" aria-label="Coup suivant" disabled={ply === last} onClick={() => go(ply + 1)}>
          <Icon name="next" />
        </button>
      </footer>
    </div>
  )
}
