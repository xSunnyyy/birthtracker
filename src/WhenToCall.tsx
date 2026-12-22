import { Icon } from './App'
import { PEOPLE, type Sign } from './whenToCall.content'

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
              <h3><Icon d="M12 4l9 16H3zM12 10v4M12 17v.5" />Call 911</h3>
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
