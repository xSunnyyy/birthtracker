import { Icon, WARNING } from './App'
import { CHECKED, PEOPLE, type Sign } from './whenToCall.content'

export function WhenToCall() {
  return (
    <>
      <header className="call-header">
        <h1>When to call</h1>
        <p>General information, not medical advice. If you're worried, call.</p>
      </header>
      <div className="call-grid">
        {PEOPLE.map((p) => (
          <section key={p.who} aria-labelledby={`call-${p.who}`}>
            <h2 id={`call-${p.who}`}>{p.who}</h2>
            <div className="solid emergency">
              <h3><Icon d={WARNING} />Call 911</h3>
              <Signs signs={p.call911} />
            </div>
            <div className="solid">
              <h3>Call {p.doctor} now</h3>
              <Signs signs={p.callDoctor} />
              {/* AWHONN gives this advice for mom. Using it for baby too is our call, pending review. */}
              <p className="fallback">Can't reach {p.doctor}? Call 911 or go to the emergency room.</p>
            </div>
          </section>
        ))}
      </div>
      <p className="sources">Based on guidance from the AAP, CDC and AWHONN, checked {new Date(`${CHECKED}T12:00`).toLocaleDateString('en-US', { dateStyle: 'long' })}.</p>
    </>
  )
}

const Signs = ({ signs }: { signs: Sign[] }) => (
  <ul>
    {signs.map((s) => (
      <li key={s.sign}>
        <strong>{s.sign}</strong>
        {s.detail && <span>{s.detail}</span>}
      </li>
    ))}
  </ul>
)
