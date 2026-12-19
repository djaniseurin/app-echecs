import { afterEach, describe, expect, it } from 'vitest'
import { addDays, describeDue, isDay, toDay } from '../src/lib/dates'
import {
  emptyProgress,
  masteredCount,
  nextProgress,
  pickSurprise,
  recordResult,
  reviewQueue,
  streak,
  type Progress,
} from '../src/lib/progress'
import { lines, linesOf } from '../src/lib/repertoire'

const T = '2026-03-10'
const at = (level: number, due = T) => ({ level, due, firstSeen: '2026-01-01', lastPlayed: '2026-03-01' })

describe('Niveaux', () => {
  it.each([
    [0, 1, '2026-03-11'],
    [1, 2, '2026-03-13'],
    [2, 3, '2026-03-17'],
    [3, 4, '2026-03-24'],
    [4, 5, '2026-04-09'],
    [5, 5, '2026-04-09'],
  ])('sans faute : niveau %i → %i, à revoir le %s', (from, to, due) => {
    expect(nextProgress(at(from), 0, T)).toMatchObject({ level: to, due })
  })

  it('première fois sans faute : niveau 1, à revoir demain', () => {
    expect(nextProgress(undefined, 0, T)).toEqual({ level: 1, due: '2026-03-11', firstSeen: T, lastPlayed: T })
  })

  it.each([1, 2])('%i erreur(s) : même niveau, à revoir demain', (errors) => {
    expect(nextProgress(at(3), errors, T)).toMatchObject({ level: 3, due: '2026-03-11' })
  })

  it.each([3, 8])('%i erreurs : un niveau de moins, à revoir demain', (errors) => {
    expect(nextProgress(at(3), errors, T)).toMatchObject({ level: 2, due: '2026-03-11' })
  })

  it('ne descend jamais sous 0', () => {
    expect(nextProgress(at(0), 5, T).level).toBe(0)
  })

  it('rejouée sans faute avant sa date : ni niveau ni date ne changent', () => {
    expect(nextProgress(at(2, '2026-03-11'), 0, T)).toMatchObject({ level: 2, due: '2026-03-11' })
  })

  it('en retard et sans faute : le délai part du jour de la révision', () => {
    expect(nextProgress(at(1, '2026-02-01'), 0, T)).toMatchObject({ level: 2, due: '2026-03-13' })
  })

  it('est maîtrisée à partir du niveau 3, alternatives exclues', () => {
    const ls = linesOf('sicilian')
    const p: Progress = { variants: { 'sic-dra': at(3), 'sic-bow': at(2), 'sic-naj': at(5) }, puzzles: {}, days: [], stage: 0 }
    expect(masteredCount(ls, p)).toEqual({ mastered: 1, total: ls.filter((l) => !l.alternative).length })
  })
})

describe('Dates locales', () => {
  const tz = process.env.TZ
  afterEach(() => {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  })

  it.each(['Europe/Paris', 'America/Los_Angeles', 'Pacific/Auckland'])(
    '%s : le jour change à minuit, heure locale',
    (zone) => {
      process.env.TZ = zone
      const before = new Date(2026, 2, 10, 23, 59, 59)
      const after = new Date(2026, 2, 11, 0, 0, 0)
      expect(before.getHours()).toBe(23)
      expect(toDay(before)).toBe('2026-03-10')
      expect(toDay(after)).toBe('2026-03-11')

      // Réussie à 23 h 59 : pas encore due la veille, due dès minuit.
      const p = recordResult(emptyProgress(), 'sic-dra', 0, toDay(before))
      const dueIds = (d: Date) => reviewQueue(lines, p, toDay(d)).filter((i) => !i.isNew).map((i) => i.line.id)
      expect(dueIds(before)).toEqual([])
      expect(dueIds(after)).toEqual(['sic-dra'])
    },
  )

  it("le test de minuit utilise bien l'heure locale et non UTC", () => {
    process.env.TZ = 'Europe/Paris'
    const d = new Date('2026-07-01T22:30:00Z')
    expect(toDay(d)).toBe('2026-07-02')
  })

  it("traverse les changements d'heure, les mois et les années bissextiles", () => {
    process.env.TZ = 'Europe/Paris'
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('refuse les dates impossibles', () => {
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-02-28')).toBe(true)
  })

  it('décrit la prochaine révision', () => {
    expect(describeDue('2026-03-09', T)).toBe("À revoir aujourd'hui")
    expect(describeDue('2026-03-11', T)).toBe('À revoir demain')
    expect(describeDue('2026-03-13', T)).toBe('À revoir dans 3 jours')
    expect(describeDue('2026-04-01', T)).toBe('À revoir le 1er avril')
  })
})

describe('Réviser aujourd’hui', () => {
  const ids = (p: Progress, day: string) => reviewQueue(lines, p, day).map((i) => i.line.id)

  it('propose une seule nouvelle variante par jour, dans l’ordre des données', () => {
    let p = emptyProgress()
    expect(ids(p, T)).toEqual(['sic-dra'])
    p = recordResult(p, 'sic-dra', 0, T)
    expect(ids(p, T)).toEqual([])
    expect(ids(p, '2026-03-11')).toEqual(['sic-dra', 'sic-bow'])
  })

  it('ne propose jamais une alternative, même due', () => {
    const p = recordResult(emptyProgress(), 'sic-naj', 4, T)
    expect(ids(p, '2026-05-01')).toEqual(['sic-dra'])
    const all: Progress = {
      variants: Object.fromEntries(lines.map((l) => [l.id, at(1, '2026-01-02')])),
      puzzles: {},
      days: [],
      stage: 0,
    }
    expect(reviewQueue(lines, all, T)).toHaveLength(lines.filter((l) => !l.alternative).length)
    expect(reviewQueue(lines, all, T).some((i) => i.line.alternative)).toBe(false)
  })
})

describe('Jours d’affilée', () => {
  it('compte aujourd’hui ou hier comme fin de série', () => {
    expect(streak([], T)).toBe(0)
    expect(streak(['2026-03-08', '2026-03-09', T], T)).toBe(3)
    expect(streak(['2026-03-08', '2026-03-09'], T)).toBe(2)
    expect(streak(['2026-03-07', '2026-03-08'], T)).toBe(0)
    expect(streak(['2026-03-07', '2026-03-09'], T)).toBe(1)
  })
})

describe('Variante surprise', () => {
  const ls = linesOf('sicilian')
  it('ne tire jamais une alternative ni deux fois de suite la même', () => {
    for (let i = 0; i < 1000; i++) {
      const l = pickSurprise(ls, emptyProgress(), 'sic-dra', () => i / 1000)
      expect(l.alternative).toBe(false)
      expect(l.id).not.toBe('sic-dra')
    }
  })
  it('favorise les variantes les moins connues', () => {
    const p: Progress = { variants: { 'sic-dra': at(5), 'sic-bow': at(0) }, puzzles: {}, days: [], stage: 0 }
    const count: Record<string, number> = {}
    for (let i = 0; i < 6000; i++) {
      const { id } = pickSurprise(ls, p, undefined, () => i / 6000)
      count[id] = (count[id] ?? 0) + 1
    }
    expect(count['sic-bow']).toBeGreaterThan(5 * count['sic-dra'])
  })
})
