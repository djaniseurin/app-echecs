import type { CSSProperties } from 'react'
import shapes from '../data/pieces.json'

const KIND = { p: 'pawn', r: 'rook', b: 'bishop', n: 'knight', q: 'queen', k: 'king' } as const
// Même vocabulaire que les commentaires du répertoire.
const NAMES = {
  p: ['pion blanc', 'pion noir'],
  r: ['Rook blanche', 'Rook noire'],
  b: ['Bishop blanc', 'Bishop noir'],
  n: ['Knight blanc', 'Knight noir'],
  q: ['Queen blanche', 'Queen noire'],
  k: ['Roi blanc', 'Roi noir'],
} as const

type Kind = keyof typeof KIND
/** Lettre de la notation FEN : majuscule pour White, minuscule pour les noirs. */
export type PieceCode = string

export const isBlackPiece = (code: PieceCode | undefined) => !!code && code === code.toLowerCase()
export const pieceName = (code: PieceCode) =>
  NAMES[code.toLowerCase() as Kind][isBlackPiece(code) ? 1 : 0]

export function Piece({ code, className = '', style }: {
  code: PieceCode
  className?: string
  style?: CSSProperties
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`piece ${isBlackPiece(code) ? 'black' : 'white'} ${className}`}
      style={style}
      dangerouslySetInnerHTML={{ __html: shapes[KIND[code.toLowerCase() as Kind]] }}
    />
  )
}
