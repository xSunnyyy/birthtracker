import { useState, type FormEvent } from 'react'
import { goHome, Icon, NOT_SAVED, TopBar, WARNING } from './App'
import { save, useItems, type Question } from './db'
import { showTime } from './items'
import { localMinute } from './tasks'

type Asked = Question & { id: string }

/** Unanswered first in the order they were asked, then the most recent answers. */
export function listQuestions(items: ReadonlyMap<string, unknown>) {
  const all = [...items].filter(([k]) => k.startsWith('question/')).map(([k, v]): Asked => ({ ...(v as Question), id: k.slice(9) })).filter((q) => !q.deleted)
  return {
    open: all.filter((q) => !q.answer).sort((a, b) => a.createdAt - b.createdAt),
    answered: all.filter((q) => q.answer).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '') || b.createdAt - a.createdAt),
  }
}

// An unsent question survives switching tabs or an app update.
const draft = {
  get: () => { try { return sessionStorage.getItem('question') ?? '' } catch { return '' } },
  set: (s: string) => { try { sessionStorage.setItem('question', s) } catch { /* only the draft is lost */ } },
}

export function Questions() {
  const { items } = useItems()
  const { open, answered } = listQuestions(items)
  const [text, setText] = useState(draft.get)
  const [failed, setFailed] = useState(false)
  const type = (s: string) => { setText(s); draft.set(s); setFailed(false) }

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return document.getElementById('question')?.focus()
    try {
      await save(`question/${crypto.randomUUID()}`, { text: text.trim(), createdAt: Date.now() })
      type('')
    } catch { setFailed(true) }
  }
  const list = (title: string, qs: Asked[]) => qs.length > 0 && (
    <section>
      <h2>{title}</h2>
      <ul className="card glass rows links">
        {qs.map((q) => (
          <li key={q.id}>
            <a href={`#questions/${q.id}`}>
              <h3>{q.text}</h3>
              {q.answer
                ? <><span className="answer">{q.answer}</span><span className="note">{[q.by, q.at && showTime(q.at)].filter(Boolean).join(', ')}</span></>
                : <span>Add answer</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <>
      <h1>Questions</h1>
      <form className="ask" onSubmit={add}>
        <label htmlFor="question" className="field-label">What do you want to ask?</label>
        <textarea id="question" rows={2} value={text} onChange={(e) => type(e.target.value)} />
        <div role="alert">{failed && <p className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}</div>
        <button className="button primary">Add question</button>
      </form>
      <div className="groups">
        {list('To ask', open)}
        {list('Answered', answered)}
      </div>
    </>
  )
}

export function Answer({ id }: { id: string }) {
  const saved = useItems().get(`question/${id}`)!
  const [text, setText] = useState(saved.text)
  const [answer, setAnswer] = useState(saved.answer ?? '')
  const [by, setBy] = useState(saved.by ?? '')
  const [at, setAt] = useState(saved.at ?? localMinute())
  const [problem, setProblem] = useState('')

  const store = (q: Question) => save(`question/${id}`, q).then(() => goHome('questions'), () => setProblem(NOT_SAVED))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setProblem('Enter the question.')
    if (at > localMinute()) return setProblem("That time is in the future. Check the date.")
    // Without an answer it goes back to being unanswered, so who and when no longer apply.
    void store({
      text: text.trim(), createdAt: saved.createdAt,
      ...(answer.trim() && { answer: answer.trim(), ...(by.trim() && { by: by.trim() }), ...(at && { at }) }),
    })
  }

  return (
    <main className="entry">
      <TopBar onClose={() => goHome('questions')} />
      <form onSubmit={submit} noValidate>
        <h1>{saved.answer ? 'Edit answer' : 'Add answer'}</h1>
        <label htmlFor="q-text" className="field-label">Question</label>
        <textarea id="q-text" rows={2} value={text} onChange={(e) => { setText(e.target.value); setProblem('') }} />
        <label htmlFor="q-answer" className="field-label">Answer</label>
        <textarea id="q-answer" rows={3} autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <label htmlFor="q-by" className="field-label">Who said it (optional)</label>
        <input id="q-by" className="text-input" autoComplete="off" maxLength={80} value={by} onChange={(e) => setBy(e.target.value)} />
        <label htmlFor="q-at" className="field-label">When</label>
        <input id="q-at" className="date-input" type="datetime-local" max={localMinute()} value={at} onChange={(e) => { setAt(e.target.value); setProblem('') }} />
        <p className={problem ? 'message red' : 'message'} aria-live="polite">{problem && <><Icon d={WARNING} />{problem}</>}</p>
        <button className="button primary">Save</button>
        <button type="button" className="button text red" onClick={() => {
          if (confirm('Delete this question?')) void store({ ...saved, deleted: true })
        }}>Delete question</button>
      </form>
    </main>
  )
}
