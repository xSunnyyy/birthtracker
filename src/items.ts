import type { Value } from './db'
import { localMinute } from './tasks'
import {
  checkApgar, checkBilirubin, checkGestation, checkLength, checkWeight, otherLength, otherWeight, type Check,
} from './units'

export type Field = { key: string; label: string; short: string; mode?: 'decimal' }
type Common = { id: string; label: string; hint?: string; noteLabel?: string }
/** A number screen has one set of fields, or one per unit. `timed` adds a date and time. */
export type NumberItem = Common & {
  type: 'number'
  units: { key?: string; label?: string; fields: Field[] }[]
  check(v: Value): Check
  other?(v: Value): string
  timed?: string
}
export type DateItem = Common & { type: 'datetime' }
export type Option = { key: string; label: string; followUp?: boolean; timed?: string }
export type PickItem = Common & { type: 'pick'; options: Option[] }
export type Item = NumberItem | DateItem | PickItem

const weight = {
  type: 'number',
  units: [
    { key: 'lb', label: 'lb and oz', fields: [{ key: 'lb', label: 'Pounds', short: 'lb' }, { key: 'oz', label: 'Ounces', short: 'oz', mode: 'decimal' }] },
    { key: 'kg', label: 'kg', fields: [{ key: 'kg', label: 'Kilograms', short: 'kg', mode: 'decimal' }] },
  ],
  check: checkWeight,
  other: otherWeight,
} satisfies Partial<NumberItem>

const length = (low: number, high: number, max: number) => ({
  type: 'number',
  units: [
    { key: 'in', label: 'inches', fields: [{ key: 'in', label: 'Inches', short: 'in', mode: 'decimal' }] },
    { key: 'cm', label: 'cm', fields: [{ key: 'cm', label: 'Centimeters', short: 'cm', mode: 'decimal' }] },
  ],
  check: checkLength(low, high, max),
  other: otherLength,
}) satisfies Partial<NumberItem>

const given = {
  type: 'pick',
  options: [
    { key: 'given', label: 'Given', timed: 'Date and time given' },
    { key: 'declined', label: 'Declined' },
    { key: 'not-yet', label: 'Not yet', followUp: true },
  ],
} satisfies Partial<PickItem>

const screening = (pass = 'Passed') => ({
  type: 'pick',
  options: [
    { key: 'passed', label: pass },
    { key: 'repeat', label: 'Needs a repeat', followUp: true },
    { key: 'waiting', label: 'Waiting on result', followUp: true },
    { key: 'not-yet', label: 'Not done yet', followUp: true },
  ],
}) satisfies Partial<PickItem>

const pick = (...labels: string[]) => ({ type: 'pick', options: labels.map((label) => ({ key: label, label })) }) satisfies Partial<PickItem>

export const ITEMS: Item[] = [
  { id: 'birth', label: 'Birth date and time', type: 'datetime', hint: 'This sets every deadline.' },
  { id: 'weight', label: 'Birth weight', hint: "It's on the crib card.", ...weight },
  { id: 'length', label: 'Length', hint: "It's on the crib card.", ...length(30, 62, 80) },
  { id: 'head', label: 'Head circumference', ...length(20, 42, 60) },
  {
    id: 'gestation', label: 'Gestational age', type: 'number', hint: 'How far along the pregnancy was at birth.', check: checkGestation,
    units: [{ fields: [{ key: 'weeks', label: 'Weeks', short: 'weeks' }, { key: 'days', label: 'Days', short: 'days' }] }],
  },
  {
    id: 'delivery', label: 'Delivery type', noteLabel: 'Complications or other notes',
    ...pick('Vaginal', 'Vaginal with vacuum or forceps', 'Planned C-section', 'Unplanned C-section'),
  },
  {
    id: 'apgar', label: 'Apgar scores', type: 'number', hint: 'Each score is from 0 to 10.', check: checkApgar,
    units: [{ fields: [{ key: 'one', label: 'At 1 minute', short: '1 minute' }, { key: 'five', label: 'At 5 minutes', short: '5 minutes' }] }],
  },
  { id: 'vitamin-k', label: 'Vitamin K', ...given },
  { id: 'eye-ointment', label: 'Eye ointment', ...given },
  { id: 'hepatitis-b', label: 'Hepatitis B vaccine', ...given },
  { id: 'hearing', label: 'Hearing screen', ...screening() },
  { id: 'heart', label: 'Heart screen', ...screening() },
  { id: 'blood-screen', label: 'Newborn blood screen', hint: 'The heel-prick test.', ...screening('Normal') },
  {
    id: 'bilirubin', label: 'Bilirubin', type: 'number', timed: 'Date and time measured', check: checkBilirubin,
    units: [{ fields: [{ key: 'mgdl', label: 'Bilirubin in mg/dL', short: 'mg/dL', mode: 'decimal' }] }],
  },
  { id: 'blood-type', label: "Baby's blood type", ...pick('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') },
  { id: 'discharge-weight', label: 'Discharge weight', ...weight },
]

export const PAPERS = [
  { id: 'crib-card', label: 'Crib card' },
  { id: 'discharge-sheet', label: 'Discharge sheet' },
]

const optionOf = (item: PickItem, v: Value) => item.options.find((o) => o.key === v.choice)

export const fieldsOf = (item: NumberItem, unit?: string) => (item.units.find((u) => u.key === unit) ?? item.units[0]).fields

/** Whether this item asks for a date and time, and what to call it. */
export const timeLabel = (item: Item, v: Value) =>
  item.type === 'number' ? item.timed : item.type === 'pick' ? optionOf(item, v)?.timed : undefined

/** Only what belongs to the current choice or unit, so a half-typed other unit is never saved. */
export function trim(item: Item, v: Value): Value {
  const keys = item.type === 'datetime' ? ['at']
    : [...(item.type === 'pick' ? ['choice'] : ['unit', ...fieldsOf(item, v.unit).map((f) => f.key)]), ...(timeLabel(item, v) ? ['at'] : [])]
  return Object.fromEntries(keys.filter((k) => v[k]).map((k) => [k, v[k]]))
}

export function checkItem(item: Item, v: Value, birth?: string, now = new Date()): Check {
  if (item.type === 'datetime') return checkBirth(v.at, now)
  if (item.type === 'pick' && !optionOf(item, v)) return { error: 'Choose one, or skip for now.' }
  const result = item.type === 'number' ? item.check(v) : {}
  if (result.error || !timeLabel(item, v) || !v.at) return result
  if (v.at > localMinute(now)) return { error: "That time is in the future. Check the date." }
  return birth && v.at < birth ? { warning: 'That is before the birth time. If both are right, save it.' } : result
}

export function checkBirth(at: string | undefined, now = new Date()): Check {
  if (!at || Number.isNaN(Date.parse(at))) return { error: 'Enter the date and time, or skip for now.' }
  if (at > localMinute(now)) return { error: "That's in the future. Check the date." }
  return now.getTime() - Date.parse(at) > 100 * 86_400_000 ? { warning: 'That was over 3 months ago. If the year is right, save it.' } : {}
}

export const showTime = (at: string | number) => new Date(at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })

/** Number and unit pairs, leaving out boxes that were left empty, so the record can set the numbers large. */
export const parts = (item: NumberItem, v: Value) =>
  fieldsOf(item, v.unit).filter((f) => v[f.key]).map((f) => ({ n: v[f.key], unit: f.short }))

export function showValue(item: Item, v: Value): string {
  if (item.type === 'datetime') return showTime(v.at)
  const main = item.type === 'pick' ? (optionOf(item, v)?.label ?? '')
    : item.id === 'apgar' ? parts(item, v).map((p) => `${p.n} at ${p.unit}`).join(', ')
    : parts(item, v).map((p) => `${p.n} ${p.unit}`).join(' ')
  return v.at && timeLabel(item, v) ? `${main}, ${showTime(v.at)}` : main
}

export function statusOf(item: Item, v: Value | null | undefined): 'missing' | 'follow-up' | 'complete' {
  if (!v) return 'missing'
  return item.type === 'pick' && optionOf(item, v)?.followUp ? 'follow-up' : 'complete'
}

/** The two results that create a to-do. */
export const linked = (choice?: string) => choice === 'repeat' || choice === 'waiting'

/** Remembers which follow-up a passed result settled, in the same save, so its to-do shows as done. */
export function settle(value: Value, old: Value | null | undefined): Value {
  const followed = old && (linked(old.choice) ? old.choice : old.followed)
  return value.choice === 'passed' && followed ? { ...value, followed } : value
}
