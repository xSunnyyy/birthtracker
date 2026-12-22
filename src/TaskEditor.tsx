import { useState, type FormEvent } from 'react'
import { goHome, Icon, NOT_SAVED, TopBar, WARNING } from './App'
import { save, useItems, type TaskEdit } from './db'
import type { Task } from './tasks'
import { editOf } from './todos'

/** Edits one task, or adds one when there is no task. */
export function TaskEditor({ task }: { task?: Task }) {
  const { get } = useItems()
  const [title, setTitle] = useState(task?.title ?? '')
  const [due, setDue] = useState(task?.due === 'leaving' ? '' : (task?.due ?? ''))
  const [note, setNote] = useState(task?.note ?? '')
  const [problem, setProblem] = useState('')
  const [id] = useState(() => task?.id ?? crypto.randomUUID())

  const store = async (edit: TaskEdit) => {
    try { await save(`task/${id}`, edit); goHome('todo') } catch { setProblem(NOT_SAVED) }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setProblem('Enter what needs doing.')
    void store(editOf(task ?? { id, title: '' }, { title: title.trim(), note: note.trim(), due }, task ? get(`task/${id}`) : { custom: true }))
  }

  return (
    <main className="entry">
      <TopBar onClose={() => goHome('todo')} name={task?.who} />
      <form onSubmit={submit} noValidate>
        <h1>{task ? 'Edit task' : 'Add task'}</h1>
        <label htmlFor="title" className="field-label">Task</label>
        <input id="title" className="text-input" autoComplete="off" autoFocus={!task} maxLength={120} value={title}
          aria-invalid={!!problem} aria-describedby="message" onChange={(e) => { setTitle(e.target.value); setProblem('') }} />
        <label htmlFor="due" className="field-label">Deadline (optional)</label>
        <input id="due" className="date-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        {due && <button type="button" className="button text" onClick={() => setDue('')}>Remove deadline</button>}
        <p id="message" className={problem ? 'message red' : 'message'} aria-live="polite">
          {problem ? <><Icon d={WARNING} />{problem}</>
            : task?.due === 'leaving' && !due ? 'Due before you leave the hospital.' : null}
        </p>
        <button className="button primary">{task ? 'Save' : 'Add task'}</button>
        <label htmlFor="note" className="field-label">Note (optional)</label>
        <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        {task && (
          <button type="button" className="button text red" onClick={() => {
            if (confirm(`Delete "${task.title}"?`)) void store({ ...get(`task/${id}`), deleted: true })
          }}>Delete task</button>
        )}
      </form>
    </main>
  )
}
