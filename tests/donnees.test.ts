import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import rawOpenings from '../src/data/ouvertures.json'
import { GROUP_ORDER, OPENINGS, groupsOf, lines, openings, positionKey, variants } from '../src/lib/repertoire'

describe('Répertoire', () => {
  it('contient toutes les variantes, avec des identifiants uniques', () => {
    // À mettre à jour quand tu ajoutes une variante.
    expect(variants).toHaveLength(97)
    expect(new Set(variants.map((v) => v.id)).size).toBe(variants.length)
    for (const v of variants) expect(Object.keys(OPENINGS)).toContain(v.opening)
  })

  it('a 10 ouvertures : 8 avec les noirs, 2 avec les blancs', () => {
    expect(openings).toHaveLength(10)
    expect(openings.filter((o) => o.side === 'b')).toHaveLength(8)
    expect(openings.filter((o) => o.side === 'w').map((o) => o.id)).toEqual(['ruy-lopez', 'queens-gambit'])
  })

  it.each([...new Set(variants.map((v) => v.opening))])('%s existe dans ouvertures.json, avec au moins 4 idées', (opening) => {
    const o = rawOpenings.find((x) => x.id === opening)
    expect(o).toBeDefined()
    expect(o!.ideas.length).toBeGreaterThanOrEqual(4)
    for (const idea of o!.ideas) {
      expect(idea.title.trim()).not.toBe('')
      expect(idea.text.trim()).not.toBe('')
    }
  })

  it.each(variants.map((v) => [v.name, v] as const))('%s : chaque coup est légal', (_name, v) => {
    const chess = new Chess()
    for (const [san, comment] of v.moves) {
      const move = chess.move(san, { strict: true })
      expect(move.san.replace(/[+#]/g, '')).toBe(san.replace(/[+#]/g, ''))
      expect(comment).not.toBe('')
    }
  })

  it.each(lines.map((l) => [l.name, l] as const))('%s : finit par un coup de ton camp', (_name, line) => {
    const chess = new Chess()
    for (const [san] of line.moves) chess.move(san)
    expect(chess.history({ verbose: true }).at(-1)?.color).toBe(line.side)
  })

  it.each(openings.map((o) => o.id))('%s : une seule réponse de ton camp par position', (opening) => {
    const answers = new Map<string, { san: string; name: string }>()
    const conflicts: string[] = []
    for (const line of lines.filter((l) => l.opening === opening && !l.alternative)) {
      line.plies.forEach((ply, i) => {
        if ((i % 2 === 1) !== (line.side === 'b')) return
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

  it.each(openings.map((o) => o.id))('%s : groupes dans le bon ordre, seulement ceux présents, sans perdre de variante', (opening) => {
    const groups = groupsOf(opening).map((g) => g.group)
    const present = new Set(lines.filter((l) => l.opening === opening).map((l) => l.group))
    expect(groups).toEqual(GROUP_ORDER.filter((g) => present.has(g)))
    expect(groupsOf(opening).flatMap((g) => g.lines)).toHaveLength(lines.filter((l) => l.opening === opening).length)
  })

  it('garde les identifiants déjà joués ; kid-gru et kid-nimzo changent d’ouverture', () => {
    const ids = new Set(variants.map((v) => v.id))
    for (const id of ['sic-dra', 'sic-bow', 'sic-naj', 'kid-base', 'kid-four', 'kid-sam']) expect(ids.has(id)).toBe(true)
    expect(variants.find((v) => v.id === 'kid-gru')?.opening).toBe('grunfeld')
    expect(variants.find((v) => v.id === 'kid-nimzo')?.opening).toBe('nimzo-indian')
    expect(ids.has('kid-pirc')).toBe(false)
    expect(ids.has('kid-qid')).toBe(false)
  })
})
