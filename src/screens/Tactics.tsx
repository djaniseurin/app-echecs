import { useEffect, useRef, useState } from 'react'
import { Dragon, Icon, Scene, type IconName, type Mood, type Anim } from '../components/art'
import { Board } from '../components/Board'
import { Coach, Header, Link, Tabs, plural } from '../components/ui'
import { toDay } from '../lib/dates'
import { recordPuzzle } from '../lib/progress'
import {
  THEMES, expectedMove, nextPuzzle, opponentMoves, puzzleHint, puzzles, puzzlesOf, solvedCount, startPuzzle, tryMove,
  type Puzzle, type Theme,
} from '../lib/puzzles'
import { goBack, navigate } from '../lib/router'
import { arrival, feel, moveSound, play, soundOf } from '../lib/sound'
import { changeProgress, getState, useStore } from '../lib/store'

export default function Tactics({ page, theme }: { page: 'home' | 'play'; theme?: string }) {
  if (page === 'home') return <TacticsHome />
  const known = theme && Object.hasOwn(THEMES, theme) ? (theme as Theme) : undefined
  return <Session key={known ?? 'tout'} theme={known} />
}

const THEME_ICONS: Record<Theme, IconName> = { hangingPiece: 'target', fork: 'fork', pin: 'pin', mateIn1: 'star', mateIn2: 'crown' }

function TacticsHome() {
  const { progress } = useStore()
  const solved = solvedCount(puzzles, progress)
  return (
    <div className="screen">
      <header className="lieu accueil court">
        <Scene place="tactique" />
        <div className="haut">
          <h1>Tactique</h1>
        </div>
        <p className="serie">
          <b>{solved}</b> / {puzzles.length.toLocaleString('fr-FR').replace('\u202f', '\u00a0')} exercices réussis
        </p>
        <div className="duo">
          <Dragon stage={progress.stage} mood="reflechit" width={132} anim="respire" />
          <p className="bulle gauche">Trouve le meilleur coup.</p>
        </div>
      </header>
      <main className="feuille themes">
        {(Object.keys(THEMES) as Theme[]).map((theme) => {
          const all = puzzlesOf(theme)
          const done = solvedCount(all, progress)
          return (
            <Link key={theme} to={`/tactique/${theme}`} label={`${THEMES[theme].name}, ${done} sur ${all.length} réussis`}>
              <Icon name={THEME_ICONS[theme]} />
              <b>{THEMES[theme].name}</b>
              <small>{done} / {all.length}</small>
              <span className="bar" aria-hidden="true"><i style={{ width: `${(done / all.length) * 100}%` }} /></span>
            </Link>
          )
        })}
        <p className="source">
          Exercices classés de {puzzles[0].rating} à {puzzles[puzzles.length - 1].rating} Elo (échelle Lichess), issus de
          la base de puzzles de Lichess, database.lichess.org, placée dans le domaine public (CC0).
        </p>
      </main>
      <div className="pied">
        <footer className="actions avec-onglets">
          <button type="button" className="button primary" onClick={() => navigate('/tactique/tout')}>S'exercer</button>
        </footer>
        <Tabs current="tactics" />
      </div>
    </div>
  )
}

function Session({ theme }: { theme?: Theme }) {
  const draw = () => nextPuzzle(puzzlesOf(theme), getState().progress, toDay())
  const [{ puzzle, round }, setCurrent] = useState(() => ({ puzzle: draw(), round: 0 }))
  if (!puzzle) {
    const left = puzzlesOf(theme).length - solvedCount(puzzlesOf(theme), getState().progress)
    return (
      <div className="screen">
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
  const { progress } = useStore()
  const [rejected, setRejected] = useState<{ from: string; to: string; n: number; kind: 'wrong' }>()
  const [good, setGood] = useState<string>()
  const [event, setEvent] = useState(0)
  const advancedAt = useRef(0)
  const auto = a.awaiting === 'auto'
  const done = a.awaiting === 'done'
  const side = a.side === 'w' ? 'White' : 'les noirs'

  function opponent() {
    const next = opponentMoves(a)
    setA(next)
    const move = next.played.at(-1)
    if (move) play(moveSound(move.san), arrival())
  }

  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(opponent, 800)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, auto])

  function onMove(from: string, to: string, dropped: boolean) {
    const { attempt, result } = tryMove(a, from, to)
    if (result === 'illegal') return void play('wrong')
    setA(attempt)
    setEvent((n) => n + 1)
    if (result === 'wrong') {
      setGood(undefined)
      setRejected((r) => ({ from, to, n: (r?.n ?? 0) + 1, kind: 'wrong' }))
      play('wrong')
      feel('wrong')
      return
    }
    setRejected(undefined)
    setGood(to)
    play(soundOf(a.fens.at(-1)!, from, to), arrival(dropped))
    feel('good')
    if (attempt.awaiting === 'done') {
      const today = toDay()
      void changeProgress((p) => recordPuzzle(p, puzzle.id, attempt.errors === 0, today))
    }
  }

  function onHint() {
    if (performance.now() - advancedAt.current < 400) return
    setA(puzzleHint(a))
    setRejected(undefined)
    setEvent((n) => n + 1)
  }

  const last = a.played.at(-1)
  const mine = a.awaiting === 'me'
  const expected = expectedMove(a)
  const opponentSan = mine && last ? `${a.side === 'w' ? '...' : ''}${last.san}` : ''
  let mood: Mood = mine ? 'reflechit' : 'explique'
  let anim: Anim | undefined
  if (a.notice) [mood, anim] = ['oups', 'secoue']
  else if (a.hint > 0 && mine) mood = 'astuce'
  else if (done || (auto && a.played.length > 0)) [mood, anim] = ['bravo', progress.stage === 0 ? 'balance' : 'bond']

  return (
    <div
      className="screen seance"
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
        good={good}
        onMove={onMove}
        onIllegal={() => play('wrong')}
      />
      <main className="panel">
        <Coach stage={progress.stage} mood={mood} anim={anim} animKey={event} good={done && a.errors === 0}>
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
              <p><b>{THEMES[puzzle.theme].name}</b> {THEMES[puzzle.theme].text}</p>
            </>
          )}
        </Coach>
      </main>
      <footer className={`actions ${done ? 'row' : ''}`}>
        {done ? (
          <>
            <button type="button" className="button" onClick={() => goBack('/tactique')}>Arrêter</button>
            <button type="button" className="button primary" onClick={onNext}>Suivant</button>
          </>
        ) : (
          <button type="button" className="button" disabled={a.hint === 2} onClick={onHint}>
            <Icon name="hint" />
            {a.hint === 0 ? 'Indice' : a.hint === 1 ? 'Montrer la case' : 'Joue le coup entouré'}
          </button>
        )}
      </footer>
    </div>
  )
}
