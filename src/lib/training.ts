import { Chess } from 'chess.js'
import { OPENINGS, linesPlaying, moveLabel, type Line } from './repertoire'

/**
 * Déroulement d'un entraînement, sans écran ni minuterie.
 * awaiting : « me » = à toi de jouer ; « auto » = l'application enchaîne avec advance().
 */
export interface Training {
  line: Line
  phase: 'main' | 'replay' | 'done'
  awaiting: 'me' | 'auto'
  /** Nombre de demi-coups joués : la position affichée est line.fens[ply]. */
  ply: number
  /** Erreurs comptées pour le niveau, uniquement pendant la première partie. */
  errors: number
  /** Coups ratés, dans l'ordre. */
  missed: number[]
  /** Position dans `missed` pendant la reprise des coups ratés. */
  replayIndex: number
  /** Mauvais essais sur le coup en cours. */
  tries: number
  /** Aide visible : 0 rien, 1 la pièce, 2 la pièce et la case. */
  hint: 0 | 1 | 2
  hintCounted: boolean
  notice: { kind: 'wrong' | 'other'; text: string } | null
}

export type MoveResult = 'good' | 'wrong' | 'other' | 'illegal'

const freshMove = { tries: 0, hint: 0 as const, hintCounted: false, notice: null }

export function startTraining(line: Line): Training {
  return {
    line,
    phase: 'main',
    // Avec les blancs, tu joues le premier coup ; avec les noirs, l'application commence.
    awaiting: line.side === 'w' ? 'me' : 'auto',
    ply: 0,
    errors: 0,
    missed: [],
    replayIndex: 0,
    ...freshMove,
  }
}

/** L'adversaire joue, ou on passe au coup raté suivant, ou on termine. */
export function advance(t: Training): Training {
  if (t.awaiting !== 'auto' || t.phase === 'done') return t
  if (t.phase === 'main') {
    if (t.ply < t.line.plies.length) {
      return { ...t, ply: t.ply + 1, awaiting: 'me', ...freshMove }
    }
    return goToMissed(t, 0)
  }
  return goToMissed(t, t.replayIndex + 1)
}

function goToMissed(t: Training, index: number): Training {
  if (index >= t.missed.length) {
    return { ...t, phase: 'done', ply: t.line.plies.length, awaiting: 'auto', ...freshMove }
  }
  return { ...t, phase: 'replay', replayIndex: index, ply: t.missed[index], awaiting: 'me', ...freshMove }
}

function countError(t: Training): Training {
  if (t.phase !== 'main') return t
  return {
    ...t,
    errors: t.errors + 1,
    missed: t.missed.includes(t.ply) ? t.missed : [...t.missed, t.ply],
  }
}

export function playMine(
  t: Training,
  from: string,
  to: string,
): { training: Training; result: MoveResult } {
  if (t.awaiting !== 'me') return { training: t, result: 'illegal' }
  const expected = t.line.plies[t.ply]

  let san: string
  try {
    san = new Chess(t.line.fens[t.ply]).move({ from, to, promotion: 'q' }).san
  } catch {
    return { training: t, result: 'illegal' }
  }

  if (from === expected.from && to === expected.to) {
    return {
      training: { ...t, ply: t.ply + 1, awaiting: 'auto', ...freshMove },
      result: 'good',
    }
  }

  const others = linesPlaying(expected.key, from, to)
  if (others.length) {
    const text = `${describeOther(others, t.line)} ${
      t.line.alternative ? 'La variante que tu travailles' : 'Ton répertoire'
    } joue ${moveLabel(t.ply, expected.san)}.`
    return { training: { ...t, notice: { kind: 'other', text } }, result: 'other' }
  }

  const tries = t.tries + 1
  const showPiece = tries >= 2
  const text = showPiece
    ? `${moveLabel(t.ply, san)} n'est pas le coup. La pièce à jouer est entourée.`
    : `${moveLabel(t.ply, san)} n'est pas le coup. Essaie encore.`
  return {
    training: {
      ...countError(t),
      tries,
      hint: showPiece && t.hint === 0 ? 1 : t.hint,
      notice: { kind: 'wrong', text },
    },
    result: 'wrong',
  }
}

/** Premier appui : la pièce. Deuxième : la case. Une seule erreur par coup pour l'indice. */
export function askHint(t: Training): Training {
  if (t.awaiting !== 'me' || t.hint === 2) return t
  const counted = t.hintCounted ? t : countError(t)
  return { ...counted, hintCounted: true, hint: t.hint === 0 ? 1 : 2, notice: null }
}

function describeOther(others: Line[], current: Line): string {
  const main = others.find((l) => !l.alternative)
  if (main && main.opening !== current.opening) return `Ce coup est celui d'une autre de tes ouvertures, la ${OPENINGS[main.opening]}.`
  if (main) return `Ce coup est celui de ton répertoire principal (${OPENINGS[main.opening]}).`
  return `Ce coup mène à la ${others.map((l) => l.name).join(' ou à la ')}.`
}
