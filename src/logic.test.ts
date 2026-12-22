import { expect, test } from 'vitest'
import { checkBirth, checkItem, ITEMS, showValue, statusOf, trim } from './items'
import { addDays, arcDots, deadline, groupOf, groupTasks, seedTasks } from './tasks'
import { checkApgar, checkBilirubin, checkGestation, checkLength, checkWeight, otherLength, otherWeight, toGrams } from './units'
import { PEOPLE } from './whenToCall.content'

const lb = (l: string, oz: string) => ({ unit: 'lb' as const, lb: l, oz })
const kg = (k: string) => ({ unit: 'kg' as const, kg: k })

test('weight converts both ways and carries rounded ounces', () => {
  expect(otherWeight(lb('7', '6'))).toBe('3.35 kg')
  expect(otherWeight(kg('3.35'))).toBe('7 lb 6.2 oz')
  expect(otherWeight(kg('3.6287'))).toBe('8 lb 0 oz')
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

const item = (id: string) => ITEMS.find((i) => i.id === id)!

test('length converts both ways and catches impossible values', () => {
  expect(otherLength({ unit: 'in', in: '20' })).toBe('50.8 cm')
  expect(otherLength({ unit: 'cm', cm: '50.8' })).toBe('20.0 in')
  const check = checkLength(30, 62, 80)
  expect(check({ unit: 'in', in: '50' }).error).toBeTruthy() // cm typed as inches
  expect(check({ unit: 'cm', cm: '20' }).warning).toBeTruthy() // inches typed as cm
  expect(check({ unit: 'in', in: '20' })).toEqual({})
})

test('gestation, Apgar and bilirubin reject impossible input', () => {
  expect(checkGestation({ weeks: '39', days: '7' }).error).toBeTruthy()
  expect(checkGestation({ weeks: '4', days: '2' }).error).toBeTruthy()
  expect(checkGestation({ weeks: '39' })).toEqual({})
  expect(checkApgar({ one: '11' }).error).toBeTruthy()
  expect(checkApgar({ one: '8.5' }).error).toBeTruthy()
  expect(checkApgar({ one: '0', five: '10' })).toEqual({})
  expect(checkBilirubin({ mgdl: '-1' }).error).toBeTruthy()
  expect(checkBilirubin({ mgdl: '7.2' })).toEqual({})
})

test('a blank box is never shown as zero', () => {
  expect(showValue(item('gestation'), { weeks: '39' })).toBe('39 weeks')
  expect(showValue(item('gestation'), { weeks: '39', days: '0' })).toBe('39 weeks 0 days')
  expect(showValue(item('apgar'), { five: '9' })).toBe('9 at 5 minutes')
})

test('only the chosen unit or answer is saved', () => {
  expect(trim(item('weight'), { unit: 'kg', kg: '3.350', lb: '7', oz: '6' })).toEqual({ unit: 'kg', kg: '3.350' })
  const at = '2026-06-01T10:00'
  expect(trim(item('vitamin-k'), { choice: 'given', at })).toEqual({ choice: 'given', at })
  expect(trim(item('vitamin-k'), { choice: 'declined', at })).toEqual({ choice: 'declined' })
})

test('times cannot be in the future, and one before birth only warns', () => {
  const now = new Date(2026, 5, 3)
  const check = (at: string) => checkItem(item('vitamin-k'), { choice: 'given', at }, '2026-06-01T08:00', now)
  expect(check('2026-06-04T08:00').error).toBeTruthy()
  expect(check('2026-06-01T07:00').warning).toBeTruthy()
  expect(check('2026-06-01T09:00')).toEqual({})
})

test('follow-up means repeat, waiting, or not yet', () => {
  const of = (choice: string, id = 'hearing') => statusOf(item(id), { choice })
  expect([of('passed'), of('repeat'), of('waiting'), of('not-yet')]).toEqual(['complete', 'follow-up', 'follow-up', 'follow-up'])
  expect([of('declined', 'vitamin-k'), of('not-yet', 'vitamin-k')]).toEqual(['complete', 'follow-up'])
  expect(statusOf(item('hearing'), null)).toBe('missing')
})
