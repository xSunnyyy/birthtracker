import { useState, type FormEvent } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { save, useItems } from './db'
import { checkWeight, otherUnit, type Weight } from './units'

export function WeightEntry({ onClose }: { onClose: () => void }) {
  const saved = useItems().get('child-1/weight')
  const [unit, setUnit] = useState<'lb' | 'kg'>(saved?.unit ?? 'lb')
  // Each unit keeps its own draft, so switching back never alters what was typed.
  const [v, setV] = useState({ lb: '', oz: '', kg: '', ...saved })
  const [tried, setTried] = useState(false)
  const [failed, setFailed] = useState(false)

  const weight: Weight = unit === 'lb' ? { unit, lb: v.lb, oz: v.oz } : { unit, kg: v.kg }
  const empty = unit === 'lb' ? !v.lb && !v.oz : !v.kg
  const { error, warning } = checkWeight(weight)
  // Don't scold an empty screen until they try to save it.
  const problem = failed ? NOT_SAVED : (tried || !empty) && error

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (error) {
      setTried(true)
      document.querySelector<HTMLInputElement>('.measure input')?.focus()
      return
    }
    try {
      await save('child-1/weight', weight)
      onClose()
    } catch {
      setFailed(true)
    }
  }

  const field = (key: 'lb' | 'oz' | 'kg', label: string, short: string, mode: 'numeric' | 'decimal') => (
    <label>
      <span aria-hidden="true">{short}</span>
      <input
        value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
        inputMode={mode}
        autoComplete="off"
        maxLength={5}
        placeholder="0"
        aria-label={label}
        aria-invalid={!!problem}
        aria-describedby="weight-message"
      />
    </label>
  )

  return (
    <main className="entry">
      <button className="icon-button" aria-label="Close" onClick={onClose}>
        <Icon d="M6 6l12 12M18 6L6 18" />
      </button>
      <form onSubmit={submit} noValidate>
        <h1>Birth weight</h1>
        <fieldset className="segments">
          <legend className="sr">Unit</legend>
          {(['lb', 'kg'] as const).map((u) => (
            <label key={u}>
              <input type="radio" name="unit" checked={unit === u} onChange={() => setUnit(u)} />
              <span>{u === 'lb' ? 'lb and oz' : 'kg'}</span>
            </label>
          ))}
        </fieldset>
        <div className="measure">
          {unit === 'lb'
            ? <>{field('lb', 'Pounds', 'lb', 'numeric')}{field('oz', 'Ounces', 'oz', 'decimal')}</>
            : field('kg', 'Kilograms', 'kg', 'decimal')}
        </div>
        <p id="weight-message" className={problem ? 'message red' : 'message'} aria-live="polite">
          {problem ? <><Icon d={WARNING} />{problem}</>
            : empty ? "It's on the crib card."
            : <><strong>{otherUnit(weight)}</strong>{warning && <span>{warning}</span>}</>}
        </p>
        <button className="button primary">Save and next</button>
        <button type="button" className="button text" onClick={onClose}>Skip for now</button>
      </form>
    </main>
  )
}
