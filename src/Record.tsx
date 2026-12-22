import { useItems } from './db'
import { otherUnit } from './units'

/** Phase 1 holds the two items that prove saving works. Phase 2 adds the rest. */
export function Record() {
  const { get } = useItems()
  const weight = get('child-1/weight')
  const birth = get('child-1/birth')
  return (
    <>
      <h1>Birth record</h1>
      <a className="headline" href="#record/weight">
        <span>Birth weight</span>
        {weight ? (
          <>
            <strong>{weight.unit === 'lb' ? <>{weight.lb || 0} <small>lb</small> {weight.oz || 0} <small>oz</small></> : <>{weight.kg} <small>kg</small></>}</strong>
            <span>{otherUnit(weight)}</span>
          </>
        ) : <strong>Add</strong>}
      </a>
      <ul className="card glass rows links">
        <li>
          <a href="#record/birth">
            <h3>Birth date and time</h3>
            <span>{birth ? new Date(birth).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Add'}</span>
          </a>
        </li>
      </ul>
      {(weight || birth) && <p className="saved">Saved on this device</p>}
    </>
  )
}
