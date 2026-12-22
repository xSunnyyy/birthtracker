import { useState, type FormEvent } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { save, useItems } from './db'
import { checkBirth, localMinute } from './tasks'

export function BirthEntry({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const saved = useItems().get('child-1/birth')
  const [value, setValue] = useState(saved ?? '')
  const [problem, setProblem] = useState('')
  const { error, warning } = checkBirth(value)
  const shown = problem || (value && error)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (error) return setProblem(error)
    try {
      await save('child-1/birth', value)
      onSaved()
    } catch {
      setProblem(NOT_SAVED)
    }
  }
  const change = (v: string) => { setValue(v); setProblem('') }

  return (
    <main className="entry">
      <button className="icon-button" aria-label="Close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      <form onSubmit={submit} noValidate>
        <h1>Birth date and time</h1>
        <input
          className="date-input"
          type="datetime-local"
          aria-label="Birth date and time"
          aria-describedby="birth-message"
          aria-invalid={!!shown}
          max={localMinute()}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        <button type="button" className="button text" onClick={() => change(localMinute())}>Use current time</button>
        <p id="birth-message" className={shown ? 'message red' : 'message'} aria-live="polite">
          {shown ? <><Icon d={WARNING} />{shown}</> : (value && warning) || 'This sets every deadline.'}
        </p>
        <button className="button primary">Save and next</button>
        <button type="button" className="button text" onClick={onSaved}>Skip for now</button>
      </form>
    </main>
  )
}
