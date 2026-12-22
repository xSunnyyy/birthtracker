import { useState } from 'react'
import { usePwa } from './pwa'

/** Shown on To do until dismissed. The plain version stays in settings. */
export function InstallCard({ empty, plain }: { empty: boolean; plain?: boolean }) {
  const { installBy, promptInstall } = usePwa()
  const [hidden, setHidden] = useState(() => {
    try { return !plain && !!localStorage.getItem('install-dismissed') } catch { return false }
  })
  if (!installBy || hidden) return null

  const ios = installBy === 'share menu'
  return (
    <section className={plain ? 'install' : 'install card glass'}>
      {plain ? <h3>Install app</h3> : <h2>{empty ? 'Install this first' : 'Install the app'}</h2>}
      <p>
        {!ios ? 'It opens from your home screen and works with no signal.'
          : empty ? 'The installed app may start empty, so add it before you enter anything.'
          : "The installed app may start empty. To bring your entries across, save a backup here, then restore it there. Both are in Settings."}
      </p>
      {ios && (
        <ol>
          <li>Open this page in Safari.</li>
          <li>Tap Share. If you don't see it, tap the ••• menu first.</li>
          <li>Tap Add to Home Screen.</li>
        </ol>
      )}
      <div className="buttons">
        {!ios && <button className="button quiet" onClick={promptInstall}>Install app</button>}
        {!plain && (
          <button
            className="button text"
            onClick={() => {
              setHidden(true)
              try { localStorage.setItem('install-dismissed', '1') } catch { /* shows again next time */ }
            }}
          >
            Not now
          </button>
        )}
      </div>
    </section>
  )
}
