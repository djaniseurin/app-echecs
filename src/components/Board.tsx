import { Chess, type Square } from 'chess.js'
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Piece, isBlackPiece, pieceName, type PieceCode } from './Piece'

type Side = 'w' | 'b'

/** Cases dans l'ordre d'affichage. Côté noir : la rangée 1 en haut, la colonne h à gauche. */
const FROM_BLACK = Array.from({ length: 64 }, (_, i) => `${'hgfedcba'[i % 8]}${Math.floor(i / 8) + 1}`)
const VIEW: Record<Side, string[]> = { b: FROM_BLACK, w: [...FROM_BLACK].reverse() }
const fileOf = (sq: string) => 'abcdefgh'.indexOf(sq[0])
const isDark = (sq: string) => (fileOf(sq) + Number(sq[1])) % 2 === 1

export function parseFen(fen: string): Record<string, PieceCode> {
  const pieces: Record<string, PieceCode> = {}
  fen.split(' ')[0].split('/').forEach((rank, i) => {
    let file = 0
    for (const c of rank) {
      if (/\d/.test(c)) file += Number(c)
      else pieces['abcdefgh'[file++] + (8 - i)] = c
    }
  })
  return pieces
}

interface Move {
  from: string
  to: string
}

/** Décalage de départ d'une pièce qui glisse vers sa case, en nombre de cases. */
const slide = ({ from, to }: Move, side: Side) => {
  const sign = side === 'w' ? 1 : -1
  return {
    '--dx': sign * (fileOf(from) - fileOf(to)),
    '--dy': sign * (Number(to[1]) - Number(from[1])),
  } as CSSProperties
}

interface Props {
  fen: string
  /** Camp du joueur, affiché en bas. */
  side?: Side
  lastMove?: Move
  animate?: boolean
  interactive?: boolean
  hintFrom?: string
  hintTo?: string
  /** Mauvais coup à montrer puis à annuler. `n` change à chaque essai. */
  rejected?: Move & { n: number; kind: 'wrong' | 'other' }
  /** Case d'arrivée d'un bon coup : éclat vert. */
  good?: string
  /** `dropped` : la pièce a été posée au doigt, sans glisser jusqu'à sa case. */
  onMove?: (from: string, to: string, dropped: boolean) => void
  /** Coup impossible tenté : case d'arrivée interdite pour la pièce choisie. */
  onIllegal?: () => void
}

export function Board({ fen, side = 'b', lastMove, animate = true, interactive = false, hintFrom, hintTo, rejected, good, onMove, onIllegal }: Props) {
  const squares = VIEW[side]
  const pieces = useMemo(() => parseFen(fen), [fen])
  const isMine = (code: PieceCode | undefined) => !!code && isBlackPiece(code) === (side === 'b')
  const [selection, setSelection] = useState<{ fen: string; square: string } | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [focused, setFocused] = useState(side === 'b' ? 'e7' : 'e2')
  const [dropped, setDropped] = useState('')
  const grid = useRef<HTMLDivElement>(null)
  const drag = useRef<{ square: string; id: number; x: number; y: number; el: SVGElement; moving: boolean } | null>(null)
  const skipClick = useRef(false)

  // La sélection disparaît d'elle-même dès que la position change.
  const selected = interactive && selection?.fen === fen ? selection.square : null

  const targets = useMemo(() => {
    if (!selected) return new Set<string>()
    return new Set<string>(
      new Chess(fen).moves({ square: selected as Square, verbose: true }).map((m) => m.to),
    )
  }, [fen, selected])

  const select = (square: string | null) => setSelection(square ? { fen, square } : null)

  function tap(square: string) {
    if (skipClick.current) {
      skipClick.current = false
      return
    }
    setFocused(square)
    if (!interactive) return
    if (selected && targets.has(square)) {
      select(null)
      onMove?.(selected, square, false)
    } else if (isMine(pieces[square]) && square !== selected) select(square)
    else {
      if (selected && square !== selected) onIllegal?.()
      select(null)
    }
  }

  function squareAt(x: number, y: number): string | null {
    const box = grid.current!.getBoundingClientRect()
    const c = Math.floor(((x - box.left) / box.width) * 8)
    const r = Math.floor(((y - box.top) / box.height) * 8)
    return c >= 0 && c < 8 && r >= 0 && r < 8 ? squares[r * 8 + c] : null
  }

  function onPointerDown(e: PointerEvent) {
    skipClick.current = false
    if (!interactive || e.button !== 0 || drag.current) return
    const cell = (e.target as Element).closest<HTMLElement>('[data-square]')
    const square = cell?.dataset.square
    const el = cell?.querySelector<SVGElement>('.piece')
    if (!square || !el || !isMine(pieces[square])) return
    drag.current = { square, id: e.pointerId, x: e.clientX, y: e.clientY, el, moving: false }
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moving) {
      if (Math.hypot(dx, dy) < 7) return
      d.moving = true
      grid.current!.setPointerCapture(e.pointerId)
      d.el.classList.add('dragged')
      select(d.square)
    }
    // La pièce tenue grossit et monte au-dessus du doigt, pour rester visible.
    d.el.style.transform = `translate(${dx}px, ${dy - 36}px) scale(1.35)`
    setOver(squareAt(e.clientX, e.clientY))
  }

  function endDrag(e: PointerEvent, cancelled: boolean) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moving) return
    d.el.classList.remove('dragged')
    d.el.style.transform = ''
    setOver(null)
    skipClick.current = true
    const to = cancelled ? null : squareAt(e.clientX, e.clientY)
    if (to === d.square) return
    select(null)
    if (to && targets.has(to)) {
      setDropped(d.square + to)
      onMove?.(d.square, to, true)
    } else if (to) onIllegal?.()
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = squares.indexOf(focused)
    if (Math.abs(step) === 1 && Math.floor((i + step) / 8) !== Math.floor(i / 8)) return
    const next = squares[i + step]
    if (!next) return
    setFocused(next)
    grid.current!.querySelector<HTMLElement>(`[data-square="${next}"]`)?.focus()
  }

  const sliding = new Map<string, Move>()
  if (animate && lastMove && dropped !== lastMove.from + lastMove.to) {
    const { from, to } = lastMove
    sliding.set(to, lastMove)
    // Roque : la Rook glisse aussi.
    if (pieces[to]?.toLowerCase() === 'k' && from[0] === 'e' && 'gc'.includes(to[0])) {
      const rookTo = (to[0] === 'g' ? 'f' : 'd') + to[1]
      sliding.set(rookTo, { from: (to[0] === 'g' ? 'h' : 'a') + to[1], to: rookTo })
    }
  }

  return (
    <div
      ref={grid}
      className={`board ${interactive ? 'interactive' : ''}`}
      role="group"
      aria-label={`Échiquier vu côté ${side === 'b' ? 'noir' : 'blanc'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      onKeyDown={onKeyDown}
    >
      {squares.map((sq, i) => {
        const code = pieces[sq]
        const move = sliding.get(sq)
        const isRejected = rejected?.from === sq
        const classes = ['square', isDark(sq) ? 'dark' : 'light']
        if (lastMove && (sq === lastMove.from || sq === lastMove.to)) classes.push('last')
        if (sq === selected) classes.push('selected')
        if (sq === over && targets.has(sq)) classes.push('over')
        if (sq === hintFrom) classes.push('hint-from')
        if (sq === hintTo) classes.push('hint-to')
        if (targets.has(sq)) classes.push(code ? 'capture' : 'target')
        if (rejected?.to === sq) classes.push('rejected', rejected.kind)
        if (sq === good) classes.push('bien')
        const label = [
          sq,
          code ? pieceName(code) : 'vide',
          sq === selected && 'sélectionnée',
          targets.has(sq) && 'coup possible',
          sq === hintFrom && 'indice, pièce à jouer',
          sq === hintTo && "indice, case d'arrivée",
        ]
        return (
          <button
            key={sq}
            type="button"
            data-square={sq}
            className={classes.join(' ')}
            aria-label={label.filter(Boolean).join(', ')}
            aria-disabled={!interactive}
            tabIndex={sq === focused ? 0 : -1}
            onClick={() => tap(sq)}
          >
            {i % 8 === 0 && <em className="rank" aria-hidden="true">{sq[1]}</em>}
            {i >= 56 && <em className="file" aria-hidden="true">{sq[0]}</em>}
            {code && (
              <Piece
                key={isRejected ? `r${rejected.n}` : move ? fen : code}
                code={code}
                className={isRejected ? 'return' : move ? 'slide' : ''}
                style={isRejected ? slide({ from: rejected.to, to: rejected.from }, side) : move && slide(move, side)}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export function MiniBoard({ fen, lastMove, side = 'b' }: { fen: string; lastMove?: Move; side?: 'w' | 'b' }) {
  const pieces = parseFen(fen)
  const order = side === 'b' ? FROM_BLACK : [...FROM_BLACK].reverse()
  return (
    <div className="board mini" aria-hidden="true">
      {order.map((sq) => (
        <i
          key={sq}
          className={`square ${isDark(sq) ? 'dark' : 'light'} ${lastMove && (sq === lastMove.from || sq === lastMove.to) ? 'last' : ''}`}
        >
          {pieces[sq] && <Piece code={pieces[sq]} />}
        </i>
      ))}
    </div>
  )
}
