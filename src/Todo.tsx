import { useState } from 'react'
import { Icon } from './App'
import { addDays, arcDots, daysBetween, deadline, groupTasks, localDay, seedTasks, type Task } from './tasks'

// Sample data for the design checkpoint. Add ?day=6 (or 41, or none) to the address to preview other days.
const preview = new URLSearchParams(location.search).get('day') ?? '2'
const today = localDay()
const birth = preview === 'none' ? undefined : addDays(today, -Number(preview))
const sample: Task[] = [...seedTasks(birth), { id: 'car-seat', title: 'Put the car seat in the car', done: true }]

const WARNING = 'M12 4l9 16H3zM12 10v4M12 17v.5'
const CHECK = 'M6 12.500l4 4 8-9'

export function Todo() {
  const [tasks, setTasks] = useState(sample)
  const [home, setHome] = useState(Number(preview) > 3)
  const groups = groupTasks(tasks, today, home)

  const toggle = (id: string) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
    // The row moves to another group, so keep keyboard and screen reader focus with it.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#task-${id} button`)?.focus({ preventScroll: true }))
  }

  return (
    <div className="todo-grid">
      <Header tasks={tasks} />
      <div className="groups">
        {groups.map((g, i) => {
          const big = i === 0 && g.name !== 'Done' ? g.tasks[0] : undefined
          const rest = g.tasks.filter((t) => t !== big)
          return (
            <section key={g.name} aria-labelledby={`g-${i}`} className={g.name === 'Done' ? 'done-group' : ''}>
              <h2 id={`g-${i}`} className={g.name === 'Overdue' ? 'overdue' : ''}>
                {g.name === 'Overdue' && <Icon d={WARNING} />}
                {g.name}
              </h2>
              {big && (
                <div className="card glass urgent" id={`task-${big.id}`}>
                  <h3>{big.title}</h3>
                  <Meta task={big} home={home} hideDeadline={g.name === 'Before you leave'} />
                  <button className="button primary" onClick={() => toggle(big.id)}>
                    <Icon d={CHECK} />
                    Mark done
                  </button>
                </div>
              )}
              {rest.length > 0 && (
                <ul className="card glass rows">
                  {rest.map((t) => (
                    <li key={t.id} id={`task-${t.id}`}>
                      <button className="check" aria-pressed={!!t.done} aria-label={`${t.title}, done`} onClick={() => toggle(t.id)}>
                        <span><Icon d={CHECK} /></span>
                      </button>
                      <div>
                        <h3>{t.title}</h3>
                        {!t.done && <Meta task={t} home={home} hideDeadline={g.name === 'Before you leave'} />}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {g.name === 'Before you leave' && (
                <button className="button quiet" onClick={() => setHome(true)}>We're home</button>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Meta({ task, home, hideDeadline }: { task: Task; home: boolean; hideDeadline: boolean }) {
  const d = deadline(task, today, home)
  return (
    <>
      {!hideDeadline && (
        <p className={d.urgent ? 'deadline red' : 'deadline'}>
          {d.urgent && <Icon d={WARNING} />}
          {d.text}
        </p>
      )}
      {task.note && <p className="note">{task.note}</p>}
    </>
  )
}

function Header({ tasks }: { tasks: Task[] }) {
  if (!birth)
    return (
      <header className="arc-header no-birth">
        <h1>When was your baby born?</h1>
        <p>The birth date sets every deadline below.</p>
        <button className="button quiet">Add birth date</button>
      </header>
    )
  const day = daysBetween(birth, today)
  if (day > 30) return <header className="arc-header collapsed"><h1>Day {day}</h1></header>
  return <Arc day={day} tasks={tasks} />
}

const W = 360
const H = 158
const at = (day: number) => {
  const a = Math.PI * (1 - day / 30)
  return { x: W / 2 + (W / 2 - 16) * Math.cos(a), y: H - 20 - (H - 44) * Math.sin(a) }
}

function Arc({ day, tasks }: { day: number; tasks: Task[] }) {
  const now = at(day)
  return (
    <header className="arc-header">
      <div className="arc">
        <div className="stage">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs>
            <radialGradient id="glow">
              <stop offset="0" stopColor="var(--action)" stopOpacity=".55" />
              <stop offset="1" stopColor="var(--action)" stopOpacity="0" />
            </radialGradient>
          </defs>
          {Array.from({ length: 61 }, (_, i) => {
            const p = at(i / 2)
            return <circle key={i} className={i / 2 <= day ? 'tick past' : 'tick'} cx={p.x} cy={p.y} r="1.4" style={{ animationDelay: `${i * 5}ms` }} />
          })}
          <circle className="mark" cx={now.x} cy={now.y} r="24" fill="url(#glow)" />
          <circle className="mark" cx={now.x} cy={now.y} r="7.5" fill="var(--action)" />
        </svg>
        {arcDots(tasks, birth!).map((d) => {
          const p = at(d.day)
          const done = d.tasks.every((t) => t.done)
          return (
            <button
              key={d.day}
              className={done ? 'dot dim' : 'dot'}
              style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
              aria-label={`Day ${d.day}: ${d.tasks.map((t) => t.title).join(', ')}${done ? ', done' : ''}`}
              onClick={() => {
                const el = document.getElementById(`task-${d.tasks[0].id}`)
                const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
                el?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
                el?.querySelector('button')?.focus({ preventScroll: true })
              }}
            >
              <span>{d.tasks.length > 1 ? d.tasks.length : ''}</span>
            </button>
          )
        })}
        <h1>Day {day}</h1>
        </div>
        <p className="ends" aria-hidden="true"><span>Birth</span><span>Day 30</span></p>
      </div>
    </header>
  )
}
