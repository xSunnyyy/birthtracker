import '@fontsource-variable/bricolage-grotesque/wght.css'
import '@fontsource-variable/figtree/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { blocked, load } from './db'
import { registerServiceWorker } from './pwa'
import './style.css'

const root = createRoot(document.getElementById('root')!)

registerServiceWorker().catch(() => {}) // the app still works online without it

let waiting = false
blocked.then(() => {
  waiting = true
  root.render(
    <main className="page">
      <h1>Close other First Light windows</h1>
      <p>An older version is still open in another tab or window. Finish there, close it, and this one will continue on its own.</p>
    </main>,
  )
})

const start = (): Promise<void> =>
  load().then(
    () => {
      root.render(<StrictMode><App /></StrictMode>)
      // Entrance motion belongs to the first open only, not to every tab change.
      setTimeout(() => document.documentElement.classList.add('settled'), 800)
    },
    () => {
      if (!waiting) root.render(
        <main className="page">
          <h1>First Light can't open its storage</h1>
          <p>It will keep trying. If this stays here, close First Light fully and open it again. If that doesn't help, turn off private browsing or free up space on this device.</p>
        </main>,
      )
      return new Promise((r) => setTimeout(r, 1000)).then(start)
    },
  )
void start()
