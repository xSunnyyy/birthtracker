import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { useItems } from './db'
import { Entry, Paper } from './Entry'
import { InstallCard } from './InstallCard'
import { ITEMS, PAPERS } from './items'
import { usePwa } from './pwa'
import { Record } from './Record'
import { TaskEditor } from './TaskEditor'
import { Todo } from './Todo'
import { buildTasks } from './todos'
import { WhenToCall } from './WhenToCall'

declare global {
  interface Window {
    applyTheme(): void
  }
}

const TABS = [
  { id: 'todo', label: 'To do', icon: 'M4 6.5l1.5 1.5L8 5M4 13.5l1.5 1.5L8 12M12 7h8M12 14h8M12 20h8M5 20h1' },
  { id: 'record', label: 'Birth record', icon: 'M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM9 8h6M9 12h6M9 16h3' },
  { id: 'questions', label: 'Questions', icon: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5' },
  { id: 'call', label: 'When to call', icon: 'M6 3h3l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v3a3 3 0 01-3 3A14 14 0 013 6a3 3 0 013-3z' },
] as const

/** The address holds the screen, so the phone's back button works. */
const useRoute = () =>
  useSyncExternalStore(
    (l) => (addEventListener('hashchange', l), () => removeEventListener('hashchange', l)),
    () => location.hash.slice(1) || 'todo',
  )

/** Leaves an entry screen without keeping it in the back history. */
export const leaveTo = (route: string) => location.replace(`#${route}`)


let lastPage: string | undefined
/** Closes an entry screen onto the page it was opened from. */
export const goHome = (fallback: string) => leaveTo(lastPage ?? fallback)

export function App() {
  const route = useRoute()
  const { update } = usePwa()
  const { empty, children, items } = useItems()
  const settings = useRef<HTMLDialogElement>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)

  // An app left open overnight should show the new day when someone comes back to it.
  useEffect(() => {
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  // Braces matter: newer browsers return a promise from scrollTo, and React would call it as a cleanup.
  useEffect(() => { scrollTo(0, 0) }, [route])

  // Entry screens show one question and nothing else, so the tab bar and update notice step aside.
  const [section, ...path] = route.split('/')
  const [childId, entryId] = path
  const child = (children.find((c) => c.id === childId) ?? children[0]).id
  const item = ITEMS.find((i) => i.id === entryId)
  const paper = PAPERS.find((p) => p.id === entryId)
  if (section === 'record' && item) return <><Sky /><Entry key={route} child={child} item={item} /></>
  if (section === 'record' && paper) return <><Sky /><Paper key={route} child={child} paper={paper} /></>

  if (section === 'todo' && path.length) {
    const task = buildTasks(items, children).tasks.find((t) => t.id === path.join('/'))
    if (task || childId === 'new') return <><Sky /><TaskEditor key={route} task={task} /></>
  }

  lastPage = route
  const tab = TABS.find((t) => t.id === section)?.id ?? 'todo'
  return (
    <>
      {tab !== 'call' && <Sky />}
      <main className={`page ${tab}`}>
        <button className="icon-button settings-button" aria-label="Settings" onClick={() => settings.current?.showModal()}>
          <Icon d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />
        </button>
        {tab === 'todo' && <Todo />}
        {tab === 'record' && <Record child={child} />}
        {tab === 'questions' && <><h1>Questions</h1><p>This tab is built in phase 4.</p></>}
        {tab === 'call' && <WhenToCall />}
      </main>
      <div className="dock">
        <div role="status">
          {update && (
            <div className="update">
              <span>Update available</span>
              <button className="button" onClick={update}>Update</button>
            </div>
          )}
        </div>
        <nav className="tabs glass" aria-label="Main">
          {TABS.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? 'page' : undefined}>
              <Icon d={t.icon} />
              {t.label}
            </a>
          ))}
        </nav>
      </div>
      <dialog ref={settings} className="sheet" aria-labelledby="settings-title">
        <h2 id="settings-title">Settings</h2>
        <ThemePicker />
        <InstallCard empty={empty} plain />
        <h3>Your privacy</h3>
        <p>Everything you enter stays on this device. Nothing is uploaded, and there are no ads or tracking. If you delete the app or clear this browser's data, it is gone.</p>
        <form method="dialog">
          <button className="button quiet">Close</button>
        </form>
      </dialog>
    </>
  )
}

const Sky = () => <div className="sky" aria-hidden="true" />

export const Icon = ({ d }: { d: string }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)
export const TopBar = ({ onClose, name }: { onClose: () => void; name?: string }) => (
  <div className="top-bar">
    <button className="icon-button" aria-label="Close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
    {name && <p>{name}</p>}
  </div>
)

export const WARNING = 'M12 4l9 16H3zM12 10v4M12 17v.5'
export const NOT_SAVED = "That didn't save. Free up space on this device, then try again."

function ThemePicker() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') ?? 'system' } catch { return 'system' }
  })
  return (
    <fieldset className="segments">
      <legend>Appearance</legend>
      {['system', 'light', 'dark'].map((t) => (
        <label key={t}>
          <input
            type="radio"
            name="theme"
            checked={theme === t}
            onChange={() => {
              setTheme(t)
              try { localStorage.setItem('theme', t) } catch { /* storage blocked: stays on system */ }
              window.applyTheme()
            }}
          />
          <span>{t[0].toUpperCase() + t.slice(1)}</span>
        </label>
      ))}
    </fieldset>
  )
}
