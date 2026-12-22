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

blocked.then(() =>
  root.render(
    <main className="page">
      <h1>Close other First Light windows</h1>
      <p>An older version is still open in another tab or window. Finish there, close it, and this one will continue on its own.</p>
    </main>,
  ),
)

load()
  .then(() => root.render(<StrictMode><App /></StrictMode>))
  .catch(() =>
    root.render(
      <main className="page">
        <h1>First Light can't open its storage</h1>
        <p>This browser is blocking on-device storage, so nothing could be saved. Turn off private browsing, or free up space on this device, then open the app again.</p>
      </main>,
    ),
  )
  // Entrance motion belongs to the first open only, not to every tab change.
  .finally(() => setTimeout(() => document.documentElement.classList.add('settled'), 800))
