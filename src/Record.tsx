import { useEffect, useState } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { deleteChild, save, useItems, type ChildId } from './db'
import { ITEMS, PAPERS, parts, showValue, statusOf, type Item, type NumberItem } from './items'

export function Record({ child }: { child: ChildId }) {
  const { get, children, photosOf } = useItems()
  const of = (item: { id: string }) => get(`${child}/${item.id}`)
  const headline = ITEMS.filter((i) => i.id === 'weight' || i.id === 'length') as NumberItem[]
  const rest = ITEMS.filter((i) => !headline.includes(i as NumberItem))
  const next = ITEMS.find((i) => !of(i))
  const saved = ITEMS.some(of)

  const extrasText = (id: string) => {
    const n = photosOf(`${child}/${id}`).length
    return [get(`${child}/${id}/note`)?.text && 'Note', n && `${n} ${n === 1 ? 'photo' : 'photos'}`].filter(Boolean).join(', ')
  }
  const row = (item: { id: string; label: string }, value: string) => {
    const extras = extrasText(item.id)
    return (
      <li key={item.id}>
        <a href={`#record/${child}/${item.id}`} className={value === 'Add' ? 'add' : undefined}>
          <h3>{item.label}</h3>
          {value && <span>{value}</span>}
          {extras && <span className="note">{extras}</span>}
        </a>
      </li>
    )
  }
  const group = (title: string, items: Item[]) => items.length > 0 && (
    <section>
      <h2>{title}</h2>
      <ul className="card glass rows links">{items.map((i) => { const v = of(i); return row(i, v ? showValue(i, v) : 'Add') })}</ul>
    </section>
  )

  return (
    <>
      <h1>Birth record</h1>
      {children.length > 1 && (
        <nav className="segments children" aria-label="Children">
          {children.map((c) => <a key={c.id} href={`#record/${c.id}`} aria-current={c.id === child ? 'page' : undefined}>{c.name}</a>)}
        </nav>
      )}
      <div className="record-grid">
        <div>
          <div className="headlines">
            {headline.map((item) => {
              const v = of(item)
              return (
                <a key={item.id} href={`#record/${child}/${item.id}`}>
                  <span>{item.label}</span>
                  <strong className={v ? undefined : 'blank'}>{v ? parts(item, v).map((p) => <span key={p.unit}>{p.n} <small>{p.unit}</small> </span>) : 'Add'}</strong>
                  {v && <span>{item.other!(v)}</span>}
                </a>
              )
            })}
          </div>
          {next && <a className="button primary" href={`#record/${child}/${next.id}`}>Next: {next.label}</a>}
          {saved && <a className="button quiet summary-link" href={`#summary/${child}`}>Pediatrician summary</a>}
          {saved && <p className="saved">Saved on this device</p>}
        </div>
        <div className="groups">
          {group('Needs follow-up', rest.filter((i) => statusOf(i, of(i)) === 'follow-up'))}
          {group('Not added yet', rest.filter((i) => statusOf(i, of(i)) === 'missing'))}
          {group('Complete', rest.filter((i) => statusOf(i, of(i)) === 'complete'))}
          <section>
            <h2>Photos of papers</h2>
            <ul className="card glass rows links">{PAPERS.map((p) => row(p, extrasText(p.id) ? '' : 'Add'))}</ul>
          </section>
          <Children key={child} child={child} />
        </div>
      </div>
    </>
  )
}

function Children({ child }: { child: ChildId }) {
  const { get, children } = useItems()
  const stored = get(child)?.name ?? ''
  const [name, setName] = useState(stored)
  const [failed, setFailed] = useState(false)
  useEffect(() => setName(stored), [stored])
  const attempt = (work: Promise<void>, then?: () => void) => work.then(() => { setFailed(false); then?.() }, () => setFailed(true))
  const free = ([2, 3, 4] as const).map((n) => `child-${n}` as const).find((c) => !children.some((x) => x.id === c))
  const label = children.find((c) => c.id === child)!.name

  return (
    <section className="child-settings">
      <h2>{children.length > 1 ? 'Children' : 'Baby'}</h2>
      <label htmlFor="name" className="field-label">{children.length > 1 ? `Name for ${label}` : "Baby's name (optional)"}</label>
      <input
        id="name" className="text-input" autoComplete="off" maxLength={40} value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() !== stored && attempt(save(child, { name: name.trim() }))}
      />
      {free && (
        <button className="button quiet" onClick={() => attempt(save(free, { name: '' }), () => { location.hash = `record/${free}` })}>
          Add another child
        </button>
      )}
      {child !== 'child-1' && (
        <button className="button text red" onClick={() => {
          if (confirm(`Remove ${label}? Their whole birth record and photos will be deleted from this device. This cannot be undone.`))
            attempt(deleteChild(child), () => location.replace('#record'))
        }}>Remove {label}</button>
      )}
      {failed && <p role="alert" className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}
    </section>
  )
}
