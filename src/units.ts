import type { Value } from './db'

// Values are stored exactly as typed. The other unit is always derived, never saved.
export type Check = { error?: string; warning?: string }

const G_PER_LB = 453.59237
const G_PER_OZ = G_PER_LB / 16
const EMPTY = { error: 'Enter a number, or skip for now.' }
const RECHECK = { warning: 'Check this against the hospital papers. If it matches, save it.' }

/** Plain decimal only. Accepts a comma, which some phone keypads offer instead of a point. */
export const num = (s = '') => (/^\d*[.,]?\d*$/.test(s.trim()) && /\d/.test(s) ? Number(s.trim().replace(',', '.')) : NaN)

const whole = (s = '', max: number) => /^\d+$/.test(s.trim()) && Number(s) <= max

export const toGrams = (w: Value) =>
  w.unit === 'kg' ? num(w.kg) * 1000 : num(w.lb || '0') * G_PER_LB + num(w.oz || '0') * G_PER_OZ

export function otherWeight(w: Value): string {
  const g = toGrams(w)
  if (w.unit === 'lb') return `${(g / 1000).toFixed(2)} kg`
  // Round total ounces first, so 15.96 oz carries to the next pound instead of showing "16 oz".
  const tenths = Math.round((g / G_PER_OZ) * 10)
  return `${Math.floor(tenths / 160)} lb ${(tenths % 160) / 10} oz`
}

// The warning limits below are wide on purpose: they catch typos and unit mix-ups. They are not medical ranges.
export function checkWeight(w: Value): Check {
  if (w.unit === 'lb') {
    if (!w.lb && !w.oz) return EMPTY
    if (w.lb && !/^\d+$/.test(w.lb.trim())) return { error: 'Pounds must be a whole number.' }
    const oz = num(w.oz || '0')
    if (Number.isNaN(oz)) return { error: 'Ounces must be a number.' }
    if (oz >= 16) return { error: 'Ounces go up to 15.9. For 16 oz, add 1 to pounds.' }
  } else if (!w.kg) return EMPTY
  const g = toGrams(w)
  if (Number.isNaN(g)) return { error: 'Enter a number, like 3.35.' }
  if (g <= 0) return { error: 'Weight must be more than zero.' }
  if (g > 12000) return { error: 'That is too high for a newborn. Check the unit.' }
  return g < 1000 || g > 6000 ? RECHECK : {}
}

const toCm = (v: Value) => (v.unit === 'cm' ? num(v.cm) : num(v.in) * 2.54)

export const otherLength = (v: Value) => (v.unit === 'cm' ? `${(toCm(v) / 2.54).toFixed(1)} in` : `${toCm(v).toFixed(1)} cm`)

export const checkLength = (low: number, high: number, max: number) => (v: Value): Check => {
  if (!v[v.unit]) return EMPTY
  const cm = toCm(v)
  if (Number.isNaN(cm)) return { error: 'Enter a number, like 20.5.' }
  if (cm <= 0) return { error: 'This must be more than zero.' }
  if (cm > max) return { error: 'That is too high for a newborn. Check the unit.' }
  return cm < low || cm > high ? RECHECK : {}
}

export function checkGestation(v: Value): Check {
  if (!v.weeks && !v.days) return EMPTY
  if (!whole(v.weeks, 45) || Number(v.weeks) < 20) return { error: 'Weeks must be a whole number from 20 to 45.' }
  return v.days && !whole(v.days, 6) ? { error: 'Days go from 0 to 6. For 7 days, add 1 to weeks.' } : {}
}

export function checkApgar(v: Value): Check {
  if (!v.one && !v.five) return EMPTY
  return [v.one, v.five].some((s) => s && !whole(s, 10)) ? { error: 'Apgar scores are whole numbers from 0 to 10.' } : {}
}

export function checkBilirubin(v: Value): Check {
  if (!v.mgdl) return EMPTY
  const n = num(v.mgdl)
  if (Number.isNaN(n)) return { error: 'Enter a number, like 7.2.' }
  if (n <= 0) return { error: 'This must be more than zero.' }
  if (n > 80) return { error: 'That is too high for mg/dL. Check the unit on the report.' }
  return n > 35 ? RECHECK : {}
}
