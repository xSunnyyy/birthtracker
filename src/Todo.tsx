import { useState } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { save, useItems } from './db'
import { InstallCard } from './InstallCard'
import { forCalendar, toIcs } from './ics'
import { BackupCard } from './Settings'
import { arcDots, daysBetween, deadline, groupTasks, localDay, type Task } from './tasks'
import { buildTasks } from './todos'

const CHECK = 'M6 12.5l4 4 8-9'

export function Todo() {
  const { get, items, children, empty } = useItems()
  const [failed, setFailed] = useState(false)
  const today = localDay()
  const home = get('home') ?? false
  const { tasks, birth } = buildTasks(items, children)
  const groups = groupTasks(tasks, today, home)
  const active = groups.filter((g) => g.name !== 'Done')
  const done = groups.find((g) => g.name === 'Done')

  const attempt = async (saving: Promise<void>) => {
    try { await saving; setFailed(false) } catch { setFailed(true) }
  }
  const toggle = async (t: Task) => {
    await attempt(save(`task/${t.id}`, { ...get(`task/${t.id}`), done: !t.done }))
    // The row moves to another group, so keep keyboard and screen reader focus with it.
    requestAnimationFrame(() => document.getElementById(`task-${t.id}`)?.querySelector('button')?.focus({ preventScroll: true }))
  }
  const rows = (list: Task[], hideDeadline = false) => list.length > 0 && (
    <ul className="card glass rows">
      {list.map((t) => (
        <li key={t.id} id={`task-${t.id}`}>
          {t.result ? (
            <a className="check" href={`#${t.result}`} data-done={t.done || undefined} aria-label={`${named(t)}, ${t.done ? 'done, open result' : 'add result'}`}>
              <span><Icon d={CHECK} /></span>
            </a>
          ) : (
            <button className="check" aria-pressed={!!t.done} data-done={t.done || undefined} aria-label={`${named(t)}, done`} onClick={() => toggle(t)}>
              <span><Icon d={CHECK} /></span>
            </button>
          )}
          <a className="task-link" href={`#todo/${t.id}`}>
            <h3>{t.title}</h3>
            <Meta today={today} task={t} home={home} hideDeadline={hideDeadline || !!t.done} />
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="todo-grid">
      <Header tasks={tasks} birth={birth} today={today} empty={empty} />
      <div className="groups">
        {birth && <InstallCard empty={empty} />}
        <div role="alert">{failed && <p className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}</div>
        {active.map((g, i) => {
          const big = i === 0 ? g.tasks[0] : undefined
          const leaving = g.name === 'Before you leave'
          return (
            <section key={g.name} aria-labelledby={`g-${i}`}>
              <h2 id={`g-${i}`} className={g.name === 'Overdue' ? 'overdue' : ''}>
                {g.name === 'Overdue' && <Icon d={WARNING} />}
                {g.name}
              </h2>
              {big && (
                <div className="card glass urgent" id={`task-${big.id}`}>
                  <h3>{big.title}</h3>
                  <Meta today={today} task={big} home={home} hideDeadline={leaving} />
                  <div className="buttons">
                    {big.result
                      ? <a className="button primary" href={`#${big.result}`}>Add result</a>
                      : <button className="button primary" onClick={() => toggle(big)}><Icon d={CHECK} />Mark done</button>}
                    <a className="button quiet" href={`#todo/${big.id}`} aria-label={`Edit ${named(big)}`}>Edit</a>
                  </div>
                </div>
              )}
              {rows(g.tasks.filter((t) => t !== big), leaving)}
              {leaving && <button className="button quiet" onClick={() => attempt(save('home', true))}>We're home</button>}
            </section>
          )
        })}
        {!active.length && <p className="all-done">Nothing left to do right now.</p>}
        <BackupCard />
        <div className="list-actions">
          <a className="button quiet" href="#todo/new">Add task</a>
          {forCalendar(tasks).length > 0 && <button className="button text" onClick={() => download(toIcs(tasks))}>Add deadlines to my calendar</button>}
          {home && <button className="button text" onClick={() => attempt(save('home', false))}>We're still at the hospital</button>}
        </div>
        {done && (
          <section aria-labelledby="g-done" className="done-group">
            <h2 id="g-done">Done</h2>
            {rows(done.tasks)}
          </section>
        )}
      </div>
    </div>
  )
}

const named = (t: Task) => (t.who ? `${t.title} for ${t.who}` : t.title)

function download(ics: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: 'first-light-deadlines.ics' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000) // iPhone reads the file after a confirmation
}

function Meta({ task, today, home, hideDeadline }: { task: Task; today: string; home: boolean; hideDeadline: boolean }) {
  const d = deadline(task, today, home)
  return (
    <>
      {task.who && <p className="deadline">{task.who}</p>}
      {!hideDeadline && (
        <p className={d.urgent ? 'deadline red' : 'deadline'}>
          {d.urgent && <Icon d={WARNING} />}
          {d.text}
        </p>
      )}
      {task.note && !task.done && <p className="note">{task.note}</p>}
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
              aria-label={`Day ${d.day}: ${d.tasks.map(named).join(', ')}${done ? ', done' : ''}`}
              onClick={() => {
                const el = document.getElementById(`task-${d.tasks[0].id}`)
                const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
                el?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
                el?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true })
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
