import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon, leaveTo, NOT_SAVED, WARNING } from './App'
import { historyOf, save, useItems, type ChildId, type Row, type Value } from './db'
import { Note, Photos } from './Extras'
import { checkItem, fieldsOf, ITEMS, PAPERS, showTime, showValue, timeLabel, trim, type Item, type NumberItem, type PickItem } from './items'
import { localMinute } from './tasks'

type Change = (part: Value) => void

export function Entry({ child, item }: { child: ChildId; item: Item }) {
  const { get, children, photosOf } = useItems()
  const id = `${child}/${item.id}` as const
  const saved = get(id)
  const [v, setV] = useState<Value>(() => ({ ...startingUnit(item, ITEMS.map((i) => get(`${child}/${i.id}`)?.unit)), ...saved }))
  // An item that already has a value was opened to fix it, so saving goes back instead of on to the next.
  const [editing] = useState(!!saved)
  const [tried, setTried] = useState(false)
  const [failed, setFailed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Number screens open ready to type. Others move screen readers to the new question.
    (document.querySelector<HTMLElement>('.measure input') ?? heading.current)?.focus({ preventScroll: true })
  }, [])

  const { error, warning } = checkItem(item, v, get(`${child}/birth`)?.at)
  const touched = Object.keys(trim(item, v)).some((k) => k !== 'unit')
  const problem = failed ? NOT_SAVED : (tried || touched) && error
  const change: Change = (part) => { setV({ ...v, ...part }); setFailed(false) }

  const next = () => {
    const after = ITEMS.slice(ITEMS.indexOf(item) + 1).find((i) => !get(`${child}/${i.id}`))
    leaveTo(after ? `record/${child}/${after.id}` : `record/${child}`)
  }
  const back = () => leaveTo(`record/${child}`)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (error) {
      setTried(true)
      document.querySelector<HTMLInputElement>('.entry form input')?.focus()
      return
    }
    try {
      await save(id, trim(item, v))
      editing ? back() : next()
    } catch {
      setFailed(true)
    }
  }
  const time = item.type === 'datetime' ? item.label : timeLabel(item, v)
  const extras = !!get(`${id}/note`)?.text || photosOf(id).length > 0

  return (
    <main className="entry">
      <TopBar onClose={back} name={children.length > 1 ? children.find((c) => c.id === child)?.name : undefined} />
      <form onSubmit={submit} noValidate>
        <h1 ref={heading} tabIndex={-1} id="question">{item.label}</h1>
        {item.type === 'number' && <NumberInput item={item} v={v} change={change} invalid={!!problem} />}
        {item.type === 'pick' && <PickOne item={item} v={v} change={change} />}
        {time && <DateTime label={time} hideLabel={item.type === 'datetime'} at={v.at ?? ''} change={change} invalid={!!problem} />}
        <p id="message" className={problem ? 'message red' : 'message'} aria-live="polite">
          {problem ? <><Icon d={WARNING} />{problem}</>
            : !touched || error ? item.hint
            : <>{item.type === 'number' && item.other && <strong>{item.other(v)}</strong>}{warning && <span>{warning}</span>}</>}
        </p>
        <button className="button primary">{editing ? 'Save' : 'Save and next'}</button>
        {!editing && <button type="button" className="button text" onClick={next}>Skip for now</button>}
      </form>
      <details className="extras" open={extras || undefined}>
        <summary>{item.noteLabel ? 'Complications, notes and photos' : 'Note and photos'}</summary>
        <Note owner={id} label={item.noteLabel} />
        <Photos owner={id} />
      </details>
      {saved !== undefined && <Earlier item={item} id={id} current={saved} onRemoved={back} />}
    </main>
  )
}

/** Someone who used kg or cm once probably wants metric for the rest. */
function startingUnit(item: Item, used: (string | undefined)[]): Value {
  if (item.type !== 'number' || !item.units[1]) return {}
  const metric = used.some((u) => u === 'kg' || u === 'cm')
  return { unit: item.units[metric ? 1 : 0].key! }
}

const TopBar = ({ onClose, name }: { onClose: () => void; name?: string }) => (
  <div className="top-bar">
    <button className="icon-button" aria-label="Close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
    {name && <p>{name}</p>}
  </div>
)

function NumberInput({ item, v, change, invalid }: { item: NumberItem; v: Value; change: Change; invalid: boolean }) {
  return (
    <>
      {item.units.length > 1 && (
        <fieldset className="segments">
          <legend className="sr">Unit</legend>
          {item.units.map((u) => (
            <label key={u.key}>
              {/* Each unit keeps its own draft, so switching back never alters what was typed. */}
              <input type="radio" name="unit" checked={v.unit === u.key} onChange={() => change({ unit: u.key! })} />
              <span>{u.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="measure">
        {fieldsOf(item, v.unit).map((f) => (
          <label key={f.key}>
            <span aria-hidden="true">{f.short}</span>
            <input
              value={v[f.key] ?? ''}
              onChange={(e) => change({ [f.key]: e.target.value })}
              inputMode={f.mode ?? 'numeric'}
              autoComplete="off"
              maxLength={5}
              placeholder="0"
              aria-label={f.label}
              aria-invalid={invalid}
              aria-describedby="message"
            />
          </label>
        ))}
      </div>
    </>
  )
}

const PickOne = ({ item, v, change }: { item: PickItem; v: Value; change: Change }) => (
  <fieldset className={item.options.length > 4 ? 'picks two-up' : 'picks'} aria-labelledby="question" aria-describedby="message">
    {item.options.map((o) => (
      <label key={o.key}>
        <input type="radio" name="choice" checked={v.choice === o.key} onChange={() => change({ choice: o.key })} />
        <span>{o.label}</span>
      </label>
    ))}
  </fieldset>
)

function DateTime({ label, hideLabel, at, change, invalid }: { label: string; hideLabel: boolean; at: string; change: Change; invalid: boolean }) {
  return (
    <div className="date">
      <label htmlFor="at" className={hideLabel ? 'sr' : 'field-label'}>{label}{!hideLabel && ' (optional)'}</label>
      <input id="at" className="date-input" type="datetime-local" aria-describedby="message" aria-invalid={invalid}
        max={localMinute()} value={at} onChange={(e) => change({ at: e.target.value })} />
      <button type="button" className="button text" onClick={() => change({ at: localMinute() })}>Use current time</button>
    </div>
  )
}

/** Every earlier value and when it was saved, plus a way to take back an entry made by mistake. */
function Earlier({ item, id, current, onRemoved }: { item: Item; id: `${ChildId}/${string}`; current: Value | null; onRemoved: () => void }) {
  const [rows, setRows] = useState<Row[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => { historyOf(id).then(setRows, () => {}) }, [id, current])
  return (
    <div className="earlier">
      {rows.length > 0 && (
        <details>
          <summary>Earlier values</summary>
          <ul>
            {rows.map((r) => (
              <li key={r.updatedAt}>
                <strong>{r.value ? showValue(item, r.value as Value) : 'Removed'}</strong>
                <span>Saved {showTime(r.updatedAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {current && (
        <button className="button text" onClick={() => save(id, null).then(onRemoved, () => setFailed(true))}>Clear this answer</button>
      )}
      {failed && <p role="alert" className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}
    </div>
  )
}

export function Paper({ child, paper }: { child: ChildId; paper: (typeof PAPERS)[number] }) {
  const { children } = useItems()
  const back = () => leaveTo(`record/${child}`)
  return (
    <main className="entry">
      <TopBar onClose={back} name={children.length > 1 ? children.find((c) => c.id === child)?.name : undefined} />
      <h1>{paper.label}</h1>
      <p className="intro">Lay it flat in good light. Photos stay on this device.</p>
      <div className="extras">
        <Photos owner={`${child}/${paper.id}`} />
        <Note owner={`${child}/${paper.id}`} />
      </div>
      <button className="button primary" onClick={back}>Done</button>
    </main>
  )
}
