import { useRef, useState } from 'react'
import { Todo } from './Todo'
import { WeightEntry } from './WeightEntry'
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
  { id: 'call', label: 'When to call', icon: 'M6 3h3l2 5-2.5 1.500a11 11 0 005 5L15 12l5 2v3a3 3 0 01-3 3A14 14 0 013 6a3 3 0 013-3z' },
] as const
type Tab = (typeof TABS)[number]['id']

const isTab = (s: string): s is Tab => TABS.some((t) => t.id === s)

export function App() {
  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1)
    return isTab(h) ? h : 'todo'
  })
  const settings = useRef<HTMLDialogElement>(null)

  const go = (t: Tab) => {
    setTab(t)
    history.replaceState(null, '', `#${t}`)
    scrollTo(0, 0)
  }

  // Entry screens show one question and nothing else, so the tab bar steps aside.
  if (tab === 'record') return <><Sky /><WeightEntry onClose={() => go('todo')} /></>

  return (
    <>
      {tab !== 'call' && <Sky />}
      <main className={`page ${tab}`}>
        <button className="icon-button settings-button" aria-label="Settings" onClick={() => settings.current?.showModal()}>
          <Icon d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />
        </button>
        {tab === 'todo' && <Todo />}
        {tab === 'questions' && <><h1>Questions</h1><p>This tab is built in phase 4.</p></>}
        {tab === 'call' && <WhenToCall />}
      </main>
      <nav className="tabs glass" aria-label="Main">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon d={t.icon} />
            {t.label}
          </button>
        ))}
      </nav>
      <dialog ref={settings} className="sheet" aria-labelledby="settings-title">
        <h2 id="settings-title">Settings</h2>
        <ThemePicker />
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
