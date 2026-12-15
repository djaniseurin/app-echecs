import { useEffect, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { Header, Link, Tabs, plural } from '../components/ui'
import { toDay } from '../lib/dates'
import { recordPuzzle } from '../lib/progress'
import {
  THEMES, expectedMove, nextPuzzle, opponentMoves, puzzleHint, puzzles, puzzlesOf, solvedCount, startPuzzle, tryMove,
  type Puzzle, type Theme,
} from '../lib/puzzles'
import { goBack, navigate } from '../lib/router'
import { play } from '../lib/sound'
import { changeProgress, getState, useStore } from '../lib/store'

export default function Tactics({ page, theme }: { page: 'home' | 'play'; theme?: string }) {
  if (page === 'home') return <TacticsHome />
  const known = theme && Object.hasOwn(THEMES, theme) ? (theme as Theme) : undefined
  return <Session key={known ?? 'tout'} theme={known} />
}

function TacticsHome() {
  const { progress } = useStore()
  const solved = solvedCount(puzzles, progress)
  return (
    <div className="page">
      <header className="home-header">
        <h1>Tactique</h1>
      </header>
      <main>
        <p className="total">
          <strong>{solved}</strong> / {puzzles.length} exercices réussis
        </p>
        <ul className="themes">
          {(Object.keys(THEMES) as Theme[]).map((theme) => {
            const all = puzzlesOf(theme)
            const done = solvedCount(all, progress)
            return (
              <li key={theme}>
                <Link to={`/tactique/${theme}`}>
                  <span className="theme-name">
                    <b>{THEMES[theme].name}</b>
                    <span>{done} / {all.length}</span>
                  </span>
                  <span className="bar" aria-hidden="true"><i style={{ width: `${(done / all.length) * 100}%` }} /></span>
                  <span className="theme-text">{THEMES[theme].text}</span>
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="note source">
          Exercices classés de {puzzles[0].rating} à {puzzles[puzzles.length - 1].rating} Elo (échelle Lichess), issus de
          la base de puzzles de Lichess, database.lichess.org, placée dans le domaine public (CC0).
        </p>
      </main>
      <footer className="actions with-tabs">
        <button type="button" className="button primary big" onClick={() => navigate('/tactique/tout')}>
          S'exercer
          <small>Tous les thèmes mélangés</small>
        </button>
        <Tabs current="tactics" />
      </footer>
    </div>
  )
}

function Session({ theme }: { theme?: Theme }) {
  const draw = () => nextPuzzle(puzzlesOf(theme), getState().progress, toDay())
  const [{ puzzle, round }, setCurrent] = useState(() => ({ puzzle: draw(), round: 0 }))
  if (!puzzle) {
    const left = puzzlesOf(theme).length - solvedCount(puzzlesOf(theme), getState().progress)
    return (
      <div className="page">
        <Header title={theme ? THEMES[theme].name : 'Tactique'} parent="/tactique" />
        <main>
          <p className="empty">
            {left
              ? `Tu as tout vu. ${plural(left, 'exercice raté reviendra', 'exercices ratés reviendront')} demain.`
              : 'Tu as réussi tous les exercices de cette série.'}
          </p>
        </main>
      </div>
    )
  }
  return (
    <Play key={round} puzzle={puzzle} theme={theme} onNext={() => setCurrent({ puzzle: draw(), round: round + 1 })} />
  )
}

function Play({ puzzle, theme, onNext }: { puzzle: Puzzle; theme?: Theme; onNext: () => void }) {
  const [a, setA] = useState(() => startPuzzle(puzzle))
  const [rejected, setRejected] = useState<{ from: string; to: string; n: number; kind: 'wrong' }>()
  const advancedAt = useRef(0)
  const auto = a.awaiting === 'auto'
  const done = a.awaiting === 'done'
  const side = a.side === 'w' ? 'White' : 'les noirs'

  function opponent() {
    setA(opponentMoves(a))
    play('move')
  }

  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(opponent, 800)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, auto])

  function onMove(from: string, to: string) {
    const { attempt, result } = tryMove(a, from, to)
    if (result === 'illegal') return
    setA(attempt)
    if (result === 'wrong') {
      setRejected((r) => ({ from, to, n: (r?.n ?? 0) + 1, kind: 'wrong' }))
      play('wrong')
      return
    }
    setRejected(undefined)
    play(attempt.awaiting === 'done' ? 'done' : 'move')
    if (attempt.awaiting === 'done') {
      const today = toDay()
      void changeProgress((p) => recordPuzzle(p, puzzle.id, attempt.errors === 0, today))
    }
  }

  function onHint() {
    if (performance.now() - advancedAt.current < 400) return
    setA(puzzleHint(a))
    setRejected(undefined)
  }

  const last = a.played.at(-1)
  const mine = a.awaiting === 'me'
  const expected = expectedMove(a)
  const opponentSan = mine && last ? `${a.side === 'w' ? '...' : ''}${last.san}` : ''

  return (
    <div
      className="game"
      onPointerDownCapture={(e) => {
        if (!auto || (e.target as Element).closest('.header')) return
        advancedAt.current = performance.now()
        opponent()
      }}
    >
      <Header
        title={theme || done ? THEMES[puzzle.theme].name : 'Exercice'}
        subtitle={`Tu joues ${side}`}
        parent="/tactique"
        side={<span className="step" aria-label={`Difficulté ${puzzle.rating} Elo`}>{puzzle.rating}</span>}
      />
      <Board
        fen={a.fens.at(-1)!}
        side={a.side}
        lastMove={last}
        interactive={mine}
        hintFrom={mine && a.hint >= 1 ? expected.from : undefined}
        hintTo={mine && a.hint === 2 ? expected.to : undefined}
        rejected={rejected}
        onMove={onMove}
      />
      <main className="panel scroll">
        <div className="comment" aria-live="polite">
          {a.notice && <p className="notice wrong">{a.notice}</p>}
          {a.played.length === 0 && <p>Regarde le coup de ton adversaire.</p>}
          {mine && (
            <p>
              Ton adversaire a joué <b>{opponentSan}</b>. {a.played.length > 1 ? 'Continue.' : `Trouve le meilleur coup pour ${side}.`}
            </p>
          )}
          {auto && a.played.length > 0 && <p><b>Bien joué.</b> Ton adversaire répond.</p>}
          {done && (
            <>
              <p className="result">
                <b>{a.errors === 0 ? 'Réussi.' : 'Terminé, avec de l\'aide.'}</b>{' '}
                {a.errors > 0 && !getState().progress.puzzles[puzzle.id]?.solved && 'Cet exercice reviendra un autre jour.'}
              </p>
              <p className="takeaway"><b>{THEMES[puzzle.theme].name}</b> {THEMES[puzzle.theme].text}</p>
            </>
          )}
        </div>
      </main>
      <footer className="actions row">
        {done ? (
          <>
            <button type="button" className="button" onClick={() => goBack('/tactique')}>Arrêter</button>
            <button type="button" className="button primary" onClick={onNext}>Suivant</button>
          </>
        ) : (
          <button type="button" className="button" disabled={a.hint === 2} onClick={onHint}>
            {a.hint === 0 ? 'Indice' : a.hint === 1 ? 'Montrer la case' : 'Joue le coup entouré'}
          </button>
        )}
      </footer>
    </div>
  )
}
