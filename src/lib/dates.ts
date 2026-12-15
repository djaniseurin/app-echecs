/** Un jour du calendrier local, « AAAA-MM-JJ ». Se compare comme du texte. */
export type Day = string

export function toDay(date: Date = new Date()): Day {
  const y = String(date.getFullYear()).padStart(4, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Midi évite tout décalage les jours de changement d'heure.
function fromDay(day: Day, offset = 0): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d + offset, 12)
}

export const addDays = (day: Day, n: number): Day => toDay(fromDay(day, n))

export function daysBetween(from: Day, to: Day): number {
  return Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000)
}

export function isDay(value: unknown): value is Day {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value
}

export function describeDue(due: Day, today: Day): string {
  const n = daysBetween(today, due)
  if (n <= 0) return "À revoir aujourd'hui"
  if (n === 1) return 'À revoir demain'
  if (n < 7) return `À revoir dans ${n} jours`
  const date = fromDay(due).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  return `À revoir le ${date.replace(/^1 /, '1er ')}`
}
