import type { ChildId, TaskEdit, Value } from './db'
import { ITEMS, linked } from './items'
import { seedTasks, type Task } from './tasks'

/**
 * Builds the whole to-do list from what is saved. Only a parent's own edits are stored,
 * so a corrected birth date moves every deadline they haven't edited, and a follow-up
 * can't be duplicated: it exists because the result says so.
 */
export function buildTasks(items: ReadonlyMap<string, unknown>, children: { id: ChildId; name: string }[]) {
  const value = (id: string) => items.get(id) as Value | null | undefined
  const birthOf = (c: ChildId) => value(`${c}/birth`)?.at.slice(0, 10)
  // Twins share a birth date to within a day, so one date is enough to start every deadline.
  const birth = children.map((c) => birthOf(c.id)).find(Boolean)
  const who = (name: string) => (children.length > 1 ? name : undefined)

  const tasks: Task[] = children.flatMap(({ id, name }) => [
    ...seedTasks(birthOf(id) ?? birth)
      .filter((t) => id === 'child-1' || !t.mom)
      // The first child's tasks keep the plain ids they had before more children were possible.
      .map((t) => ({ ...t, id: id === 'child-1' ? t.id : `${id}/${t.id}`, who: t.mom ? undefined : who(name) })),
    ...ITEMS.flatMap((item): Task[] => {
      const v = value(`${id}/${item.id}`)
      const reason = v && (linked(v.choice) ? v.choice : v.followed)
      if (!v || !reason) return []
      const what = item.label.toLowerCase()
      return [{
        id: `${id}/${item.id}:${reason}`,
        title: reason === 'repeat' ? `Repeat ${what}` : `Get ${what} result`,
        who: who(name),
        result: `record/${id}/${item.id}`,
        done: !linked(v.choice),
      }]
    }),
  ])

  const edits = new Map([...items].filter(([k]) => k.startsWith('task/')).map(([k, v]) => [k.slice(5), v as TaskEdit]))
  for (const [id, e] of edits) if (e.custom) tasks.push({ id, title: '' })

  return {
    birth,
    tasks: tasks
      .filter((t) => !edits.get(t.id)?.deleted)
      .map((t): Task => {
        const { title, note, due, done } = edits.get(t.id) ?? {}
        return {
          ...t,
          title: title ?? t.title,
          note: note ?? t.note,
          due: due === undefined ? t.due : (due ?? undefined), // null means a parent cleared the date
          done: t.result ? t.done : done, // only the result itself completes a follow-up
        }
      }),
  }
}

/** What to store after an edit: just the fields that changed, on top of earlier edits. */
export function editOf(before: Task, after: { title: string; note: string; due: string }, stored: TaskEdit = {}): TaskEdit {
  const edit = { ...stored }
  if (after.title !== before.title) edit.title = after.title
  if (after.note !== (before.note ?? '')) edit.note = after.note
  if (after.due !== (before.due === 'leaving' ? '' : (before.due ?? ''))) edit.due = after.due || null
  return edit
}
