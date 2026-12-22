import { useState } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { save, useItems } from './db'
import { InstallCard } from './InstallCard'
import { arcDots, daysBetween, deadline, groupTasks, localDay, seedTasks, type Task } from './tasks'

const CHECK = 'M6 12.5l4 4 8-9'

export function Todo() {
  const { get, empty } = useItems()
  const [failed, setFailed] = useState(false)
  const today = localDay()
  const birth = get('child-1/birth')?.at.slice(0, 10)
  const home = get('home') ?? false
  // Dates come from the birth date every time, so correcting it moves every deadline.
  const tasks = seedTasks(birth).map((t) => ({ ...t, ...get(`task/${t.id}`) }))
  const groups = groupTasks(tasks, today, home)

  const attempt = async (saving: Promise<void>) => {
    try { await saving; setFailed(false) } catch { setFailed(true) }
  }
  const toggle = async (t: Task) => {
    await attempt(save(`task/${t.id}`, { done: !t.done }))
    // The row moves to another group, so keep keyboard and screen reader focus with it.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#task-${t.id} button`)?.focus({ preventScroll: true }))
  }

  return (
    <div className="todo-grid">
      <Header tasks={tasks} birth={birth} today={today} empty={empty} />
      <div className="groups">
        {birth && <InstallCard empty={empty} />}
        <div role="alert">{failed && <p className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}</div>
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
                  <Meta today={today} task={big} home={home} hideDeadline={g.name === 'Before you leave'} />
                  <button className="button primary" onClick={() => toggle(big)}>
                    <Icon d={CHECK} />
                    Mark done
                  </button>
                </div>
              )}
              {rest.length > 0 && (
                <ul className="card glass rows">
                  {rest.map((t) => (
                    <li key={t.id} id={`task-${t.id}`}>
                      <button className="check" aria-pressed={!!t.done} aria-label={`${t.title}, done`} onClick={() => toggle(t)}>
                        <span><Icon d={CHECK} /></span>
                      </button>
                      <div>
                        <h3>{t.title}</h3>
                        {!t.done && <Meta today={today} task={t} home={home} hideDeadline={g.name === 'Before you leave'} />}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {g.name === 'Before you leave' && (
                <button className="button quiet" onClick={() => attempt(save('home', true))}>We're home</button>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Meta({ task, today, home, hideDeadline }: { task: Task; today: string; home: boolean; hideDeadline: boolean }) {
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

function Header({ tasks, birth, today, empty }: { empty: boolean; tasks: Task[]; birth?: string; today: string }) {
  if (!birth)
    return (
      <header className="arc-header no-birth">
        <InstallCard empty={empty} />
        <h1>When was your baby born?</h1>
        <p>The birth date sets every deadline below.</p>
        <a className="button quiet" href="#record/child-1/birth">Add birth date</a>
      </header>
    )
  const day = daysBetween(birth, today)
  if (day > 30) return <header className="arc-header collapsed"><h1>Day {day}</h1></header>
  return <Arc day={day} tasks={tasks} birth={birth} />
}

const W = 360
const H = 158
const at = (day: number) => {
  const a = Math.PI * (1 - day / 30)
  return { x: W / 2 + (W / 2 - 16) * Math.cos(a), y: H - 20 - (H - 44) * Math.sin(a) }
}

function Arc({ day, tasks, birth }: { day: number; tasks: Task[]; birth: string }) {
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
        {arcDots(tasks, birth).map((d) => {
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
