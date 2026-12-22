// Dates are local calendar days ("2026-06-03"), so time zones and daylight saving can't shift a deadline.
export type Task = {
  id: string
  title: string
  note?: string
  /** Calendar day, 'leaving' for before-discharge tasks, or undefined when there is no date yet. */
  due?: string
  done?: boolean
}
export type GroupName = 'Overdue' | 'Before you leave' | 'This week' | 'Later' | 'Done'

const DAY = 86_400_000
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`)

export const addDays = (d: string, n: number) => new Date(utc(d) + n * DAY).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY)
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The value a datetime-local input uses: local time, no time zone. */
export const localMinute = (d = new Date()) =>
  `${localDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export function checkBirth(value: string, now = new Date()): { error?: string; warning?: string } {
  if (!value || Number.isNaN(Date.parse(value))) return { error: 'Enter the date and time, or skip for now.' }
  if (value > localMinute(now)) return { error: "That's in the future. Check the date." }
  if (daysBetween(value.slice(0, 10), localDay(now)) > 100) return { warning: 'That was over 3 months ago. If the year is right, save it.' }
  return {}
}

/** Birth date is day 0, so "day 3" means three days old. */
export function seedTasks(birth?: string): Task[] {
  const day = (n: number) => (birth ? addDays(birth, n) : undefined)
  const short = (n: number) =>
    new Date(utc(addDays(birth!, n))).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
  return [
    { id: 'birth-certificate', title: 'Birth certificate form', due: 'leaving' },
    { id: 'social-security', title: 'Social Security form', due: 'leaving' },
    { id: 'records', title: 'Get copies of medical records', due: 'leaving' },
    {
      id: 'pediatrician',
      title: 'Book first pediatrician visit',
      note: birth ? `Visit ${short(3)} to ${short(5)}` : 'Visit on days 3 to 5',
      due: day(5),
    },
    { id: 'insurance', title: 'Add baby to insurance', note: "Check your plan's deadline", due: day(30) },
    { id: 'mom-3-weeks', title: "Mom's first postpartum check-in", due: day(21) },
    { id: 'mom-12-weeks', title: "Mom's full postpartum visit", due: day(84) },
  ]
}

export function groupOf(t: Task, today: string, home: boolean): GroupName {
  if (t.done) return 'Done'
  if (t.due === 'leaving') return home ? 'This week' : 'Before you leave'
  if (!t.due) return 'This week'
  const left = daysBetween(today, t.due)
  return left < 0 ? 'Overdue' : left <= 7 ? 'This week' : 'Later'
}

export function deadline(t: Task, today: string, home: boolean): { text: string; urgent: boolean } {
  if (t.due === 'leaving') return { text: home ? 'Do now' : 'Before you leave', urgent: false }
  if (!t.due) return { text: 'No date set', urgent: false }
  const left = daysBetween(today, t.due)
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  if (left < 0) return { text: `${days(-left)} overdue`, urgent: true }
  return left === 0 ? { text: 'Today', urgent: true } : { text: `${days(left)} left`, urgent: false }
}

const ORDER: GroupName[] = ['Overdue', 'Before you leave', 'This week', 'Later', 'Done']

export function groupTasks(tasks: Task[], today: string, home: boolean) {
  const key = (t: Task) => (t.due === 'leaving' ? '0' : (t.due ?? '9'))
  return ORDER.map((name) => ({
    name,
    tasks: tasks.filter((t) => groupOf(t, today, home) === name).sort((a, b) => key(a).localeCompare(key(b))),
  })).filter((g) => g.tasks.length)
}

/** Deadlines for the arc. Dots closer than `gap` days would overlap, so they share one. */
export function arcDots(tasks: Task[], birth: string, gap = 2) {
  const dots: { day: number; tasks: Task[] }[] = []
  const dated = tasks
    .filter((t) => t.due && t.due !== 'leaving')
    .map((t) => ({ t, day: daysBetween(birth, t.due!) }))
    .filter(({ day }) => day >= 0 && day <= 30)
    .sort((a, b) => a.day - b.day)
  for (const { t, day } of dated) {
    const last = dots.at(-1)
    if (last && day - last.day < gap) last.tasks.push(t)
    else dots.push({ day, tasks: [t] })
  }
  return dots
}
