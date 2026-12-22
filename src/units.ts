// Values are stored exactly as typed. The other unit is always derived, never saved.
export type Weight = { unit: 'lb'; lb: string; oz: string } | { unit: 'kg'; kg: string }

const G_PER_LB = 453.59237
const G_PER_OZ = G_PER_LB / 16

/** Plain decimal only. Accepts a comma, which some phone keypads offer instead of a point. */
const num = (s: string) => (/^\d*[.,]?\d*$/.test(s.trim()) && /\d/.test(s) ? Number(s.trim().replace(',', '.')) : NaN)

export function toGrams(w: Weight): number {
  if (w.unit === 'kg') return num(w.kg) * 1000
  return num(w.lb || '0') * G_PER_LB + num(w.oz || '0') * G_PER_OZ
}

export function otherUnit(w: Weight): string {
  const g = toGrams(w)
  if (w.unit === 'lb') return `${(g / 1000).toFixed(2)} kg`
  // Round total ounces first, so 15.96 oz carries to the next pound instead of showing "16 oz".
  const tenths = Math.round((g / G_PER_OZ) * 10)
  return `${Math.floor(tenths / 160)} lb ${(tenths % 160) / 10} oz`
}

export type Check = { error?: string; warning?: string }

export function checkWeight(w: Weight): Check {
  if (w.unit === 'lb') {
    if (!w.lb && !w.oz) return { error: 'Enter the weight, or skip for now.' }
    if (w.lb && !/^\d+$/.test(w.lb.trim())) return { error: 'Pounds must be a whole number.' }
    const oz = num(w.oz || '0')
    if (Number.isNaN(oz)) return { error: 'Ounces must be a number.' }
    if (oz >= 16) return { error: 'Ounces go up to 15.9. For 16 oz, add 1 to pounds.' }
  } else if (!w.kg) return { error: 'Enter the weight, or skip for now.' }

  const g = toGrams(w)
  if (Number.isNaN(g)) return { error: 'Enter a number, like 3.35.' }
  if (g <= 0) return { error: 'Weight must be more than zero.' }
  if (g > 12000) return { error: 'That is too high for a birth weight. Check the unit.' }
  // Wide on purpose: this catches typos and unit mix-ups. It is not a medical range.
  if (g < 1000 || g > 6000) return { warning: 'Check this against the crib card. If it matches, save it.' }
  return {}
}
