import { expect, test } from 'vitest'
import type { ChildId, TaskEdit } from './db'
import { toIcs } from './ics'
import { settle } from './items'
import { buildTasks, editOf } from './todos'

const one: { id: ChildId; name: string }[] = [{ id: 'child-1', name: 'Baby 1' }]
const two: typeof one = [...one, { id: 'child-2', name: 'Ada' }]
const build = (saved: Record<string, unknown>, children = one) => buildTasks(new Map(Object.entries(saved)), children).tasks
const find = (tasks: ReturnType<typeof build>, id: string) => tasks.find((t) => t.id === id)!
const birth = (day: string) => ({ at: `${day}T10:00` })

test('correcting the birth date moves only the deadlines nobody edited', () => {
  const before = find(build({ 'child-1/birth': birth('2026-06-01') }), 'insurance')
  expect(before.due).toBe('2026-07-01')
  const edit = editOf(before, { title: before.title, note: before.note!, due: '2026-06-20' })
  expect(edit).toEqual({ due: '2026-06-20' }) // the unchanged title and note keep following the app

  const after = build({ 'child-1/birth': birth('2026-06-03'), 'task/insurance': edit, 'task/mom-3-weeks': { title: 'See Dr. Lee' } })
  expect(find(after, 'insurance').due).toBe('2026-06-20')
  expect(find(after, 'mom-3-weeks')).toMatchObject({ title: 'See Dr. Lee', due: '2026-06-24' }) // renamed, date still follows
  expect(find(after, 'pediatrician').due).toBe('2026-06-08')
})

test('a removed deadline stays removed', () => {
  const t = find(build({ 'child-1/birth': birth('2026-06-01') }), 'insurance')
  const edit = editOf(t, { title: t.title, note: t.note!, due: '' })
  expect(find(build({ 'child-1/birth': birth('2026-06-09'), 'task/insurance': edit }), 'insurance').due).toBeUndefined()
})

test('a repeat or waiting result makes exactly one to-do, and passing completes it', () => {
  const linked = (hearing: unknown, extra = {}) => build({ 'child-1/hearing': hearing, ...extra }).filter((t) => t.result)
  expect(linked({ choice: 'not-yet' })).toEqual([])
  expect(linked({ choice: 'repeat' })).toMatchObject([{ title: 'Repeat hearing screen', done: false }])

  const waiting = settle({ choice: 'waiting' }, { choice: 'repeat' })
  expect(linked(waiting)).toMatchObject([{ title: 'Get hearing screen result', done: false }])
  const passed = settle({ choice: 'passed' }, waiting)
  expect(linked(passed)).toMatchObject([{ title: 'Get hearing screen result', done: true }])
  expect(settle({ choice: 'passed' }, passed)).toEqual(passed) // saving again changes nothing
  expect(settle({ choice: 'passed' }, { choice: 'not-yet' })).toEqual({ choice: 'passed' }) // never had a to-do

  // Ticking the to-do can't hide an unresolved result, and deleting it doesn't bring it back.
  expect(linked({ choice: 'repeat' }, { 'task/child-1/hearing:repeat': { done: true } })).toMatchObject([{ done: false }])
  expect(linked({ choice: 'repeat' }, { 'task/child-1/hearing:repeat': { deleted: true } })).toEqual([])
})

test('each child gets their own baby tasks, and mom gets one set', () => {
  const tasks = build({ 'child-1/birth': birth('2026-06-01'), 'task/insurance': { done: true } }, two)
  expect(tasks.filter((t) => t.title === 'Add baby to insurance').map((t) => [t.who, !!t.done, t.due])).toEqual([
    ['Baby 1', true, '2026-07-01'],
    ['Ada', false, '2026-07-01'], // borrows the sibling's date until Ada's is entered
  ])
  expect(tasks.filter((t) => t.title.startsWith("Mom's"))).toHaveLength(2)
  expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length)
})

test('added and deleted tasks', () => {
  const custom: TaskEdit = { custom: true, title: 'Return the pump', due: '2026-06-09' }
  const tasks = build({ 'task/abc': custom, 'task/records': { deleted: true } })
  expect(find(tasks, 'abc')).toMatchObject({ title: 'Return the pump', due: '2026-06-09' })
  expect(find(tasks, 'records')).toBeUndefined()
})

test('calendar file has only open, dated tasks and follows the format', () => {
  const ics = toIcs(build({
    'child-1/birth': birth('2026-06-01'),
    'task/mom-12-weeks': { done: true },
    'task/abc': { custom: true, title: 'Call; ask about lab, records', note: 'é'.repeat(60) + '\nBring card', due: '2026-12-31' },
  }), new Date('2026-06-02T12:00:00Z'))
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4)
  expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101')
  expect(ics).toContain('SUMMARY:Call\\; ask about lab\\, records')
  expect(ics.replaceAll('\r\n ', '')).toContain(`DESCRIPTION:${'é'.repeat(60)}\\nBring card`)
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
})
