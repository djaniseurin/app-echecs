import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { OPENINGS, groupsOf, lines, positionKey, variants } from '../src/lib/repertoire'

describe('Répertoire', () => {
  it('contient toutes les variantes, avec des identifiants uniques', () => {
    // À mettre à jour quand tu ajoutes une variante.
    expect(variants).toHaveLength(29)
    expect(new Set(variants.map((v) => v.id)).size).toBe(variants.length)
    for (const v of variants) expect(Object.keys(OPENINGS)).toContain(v.opening)
  })

  it.each(variants.map((v) => [v.name, v] as const))('%s : chaque coup est légal', (_name, v) => {
    const chess = new Chess()
    for (const [san, comment] of v.moves) {
      const move = chess.move(san, { strict: true })
      expect(move.san.replace(/[+#]/g, '')).toBe(san.replace(/[+#]/g, ''))
      expect(comment).not.toBe('')
    }
  })

  it.each(variants.map((v) => [v.name, v] as const))('%s : finit par un coup noir', (_name, v) => {
    const chess = new Chess()
    for (const [san] of v.moves) chess.move(san)
    expect(chess.turn()).toBe('w')
    expect(chess.history({ verbose: true }).at(-1)?.color).toBe('b')
  })

  it.each(Object.keys(OPENINGS))('%s : une seule réponse noire par position', (opening) => {
    const answers = new Map<string, { san: string; name: string }>()
    const conflicts: string[] = []
    for (const line of lines.filter((l) => l.opening === opening && !l.alternative)) {
      line.plies.forEach((ply, i) => {
        if (i % 2 === 0) return
        const seen = answers.get(ply.key)
        if (seen && seen.san !== ply.san) {
          conflicts.push(`${seen.name} joue ${seen.san}, ${line.name} joue ${ply.san}`)
        }
        answers.set(ply.key, { san: ply.san, name: line.name })
      })
    }
    expect(answers.size).toBeGreaterThan(0)
    expect(conflicts).toEqual([])
  })

  it('reconnaît une même position atteinte par deux ordres de coups', () => {
    const a = new Chess()
    for (const m of ['Nf3', 'Nf6', 'd4', 'g6']) a.move(m)
    const b = new Chess()
    for (const m of ['d4', 'g6', 'Nf3', 'Nf6']) b.move(m)
    expect(positionKey(a.fen())).toBe(positionKey(b.fen()))
  })

  it('affiche les groupes dans le bon ordre, sans perdre de variante', () => {
    for (const o of ['sicilian', 'kings-indian'] as const) {
      const groups = groupsOf(o)
      expect(groups.map((g) => g.group)).toEqual([
        'À apprendre en premier',
        'Répertoire principal',
        'Alternatives',
      ])
      expect(groups.flatMap((g) => g.lines)).toHaveLength(lines.filter((l) => l.opening === o).length)
    }
  })
})
