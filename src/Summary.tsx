import { goHome, TopBar } from './App'
import { useItems, type ChildId } from './db'
import { ITEMS, showTime, showValue, statusOf } from './items'
import { listQuestions } from './Questions'

/** One printed page for the pediatrician. Always dark ink on white, whatever the theme. */
export function Summary({ child }: { child: ChildId }) {
  const { get, items, children } = useItems()
  const of = (id: string) => get(`${child}/${id}`)
  const note = (id: string) => get(`${child}/${id}/note`)?.text
  const name = get(child)?.name || (children.length > 1 ? children.find((c) => c.id === child)!.name : '')
  const recorded = ITEMS.filter((i) => of(i.id) || note(i.id))
  const pending = ITEMS.filter((i) => statusOf(i, of(i.id)) === 'follow-up')
  const missing = ITEMS.filter((i) => !of(i.id))
  const { open } = listQuestions(items)

  return (
    <main className="summary">
      <div className="no-print">
        <TopBar onClose={() => goHome(`record/${child}`)} />
        <button className="button primary" onClick={() => print()}>Print or save as PDF</button>
      </div>
      <article className="sheet-of-paper">
        <h1>{name ? `Birth summary: ${name}` : 'Birth summary'}</h1>
        <p>Entered by the parents, as of {showTime(Date.now())}. Not an official medical record.</p>

        <h2>Birth record</h2>
        {recorded.length > 0 ? (
          <dl>
            {recorded.map((i) => {
              const v = of(i.id)
              return (
                <div key={i.id}>
                  <dt>{i.label}</dt>
                  <dd>
                    {v ? showValue(i, v) : 'Not recorded'}{v && i.type === 'number' && i.other && ` (${i.other(v)})`}
                    {note(i.id) && <span>{note(i.id)}</span>}
                  </dd>
                </div>
              )
            })}
          </dl>
        ) : <p>Nothing recorded yet.</p>}
        {recorded.length > 0 && missing.length > 0 && <p>Not recorded: {missing.map((i) => i.label).join(', ')}.</p>}

        <h2>Needs follow-up</h2>
        {pending.length > 0
          ? <ul>{pending.map((i) => <li key={i.id}>{i.label}: {showValue(i, of(i.id)!)}</li>)}</ul>
          : <p>Nothing marked for follow-up.</p>}

        <h2>Questions</h2>
        {open.length > 0 ? <ul>{open.map((q) => <li key={q.id}>{q.text}</li>)}</ul> : <p>No open questions.</p>}
      </article>
    </main>
  )
}
