import { expect, test } from 'vitest'
import { addDays, arcDots, checkBirth, deadline, groupOf, groupTasks, seedTasks } from './tasks'
import { checkWeight, otherUnit, toGrams } from './units'
import { PEOPLE } from './whenToCall.content'

const lb = (l: string, oz: string) => ({ unit: 'lb' as const, lb: l, oz })
const kg = (k: string) => ({ unit: 'kg' as const, kg: k })

test('weight converts both ways and carries rounded ounces', () => {
  expect(otherUnit(lb('7', '6'))).toBe('3.35 kg')
  expect(otherUnit(kg('3.35'))).toBe('7 lb 6.2 oz')
  expect(otherUnit(kg('3.6287'))).toBe('8 lb 0 oz')
  expect(toGrams(kg('3,35'))).toBeCloseTo(3350)
})

test('impossible weights are rejected, unusual ones only warn', () => {
  for (const w of [lb('7', '16'), lb('-7', '2'), lb('7', '-2'), lb('7.5', '0'), lb('', ''), lb('0', '0'), kg('-3'), kg('1e3'), kg('.'), kg('35')])
    expect(checkWeight(w).error, JSON.stringify(w)).toBeTruthy()
  expect(checkWeight(lb('7', '15.9'))).toEqual({})
  expect(checkWeight(kg('0.7'))).toHaveProperty('warning')
  expect(checkWeight(kg('0.7'))).not.toHaveProperty('error')
})

test('deadlines count from the birth date as day 0, across month and DST changes', () => {
  expect(addDays('2026-02-27', 3)).toBe('2026-03-02')
  expect(addDays('2026-03-07', 2)).toBe('2026-03-09')
  const by = Object.fromEntries(seedTasks('2026-06-01').map((t) => [t.id, t]))
  expect(by.pediatrician.due).toBe('2026-06-06')
  expect(by.insurance.due).toBe('2026-07-01')
  expect(by['mom-3-weeks'].due).toBe('2026-06-22')
  expect(by['mom-12-weeks'].due).toBe('2026-08-24')
  expect(deadline(by.insurance, '2026-06-03', false).text).toBe('28 days left')
  expect(deadline(by.pediatrician, '2026-06-06', true)).toEqual({ text: 'Today', urgent: true })
  expect(deadline(by.pediatrician, '2026-06-07', true)).toEqual({ text: '1 day overdue', urgent: true })
})

test('birth date cannot be in the future, and an old one only warns', () => {
  const now = new Date(2026, 5, 3, 9, 30)
  expect(checkBirth('', now).error).toBeTruthy()
  expect(checkBirth('2026-06-03T09:31', now).error).toBeTruthy()
  expect(checkBirth('2026-06-03T09:30', now)).toEqual({})
  expect(checkBirth('2025-06-01T09:30', now)).toEqual({ warning: expect.any(String) })
})

test('groups move with the day and with "We\'re home"', () => {
  const tasks = seedTasks('2026-06-01')
  expect(groupTasks(tasks, '2026-06-03', false).map((g) => g.name)).toEqual(['Before you leave', 'This week', 'Later'])
  expect(groupTasks(tasks, '2026-06-07', true)[0].name).toBe('Overdue')
  expect(groupOf(tasks[0], '2026-06-03', true)).toBe('This week')
  expect(seedTasks().every((t) => t.due === undefined || t.due === 'leaving')).toBe(true)
})

test('arc combines dots that would overlap and drops ones past day 30', () => {
  const due = (id: string, n: number) => ({ id, title: id, due: addDays('2026-06-01', n) })
  const dots = arcDots([due('a', 5), due('b', 6), due('c', 21), due('d', 84)], '2026-06-01')
  expect(dots.map((d) => [d.day, d.tasks.length])).toEqual([[5, 2], [21, 1]])
})

test('every warning sign has a source', () => {
  for (const p of PEOPLE) for (const s of [...p.call911, ...p.callDoctor]) expect(s.sources.length, s.sign).toBeGreaterThan(0)
})
