import { useState } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { BackupError, readBackup, writeBackup } from './backup'
import { deleteEverything, readEverything, replaceEverything, useItems } from './db'
import { InstallCard } from './InstallCard'
import { showTime } from './items'
import { isIos } from './pwa'

const remember = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* only affects reminders */ } }
const recall = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }

/** Hands the file to the person. Returns false if they backed out. */
async function saveBackup() {
  const file = writeBackup(await readEverything())
  // An installed iPhone app has no downloads list, so the share sheet ("Save to Files") is the dependable way out.
  if (isIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return remember('last-backup', String(Date.now())), true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // Anything else, such as the tap having expired while photos were packed: download instead.
    }
  }
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  remember('last-backup', String(Date.now()))
  return true
}

function BackupButton({ onDone }: { onDone?: () => void }) {
  const [state, setState] = useState<'' | 'busy' | 'failed'>('')
  return (
    <>
      <button className="button quiet" disabled={state === 'busy'} onClick={() => {
        setState('busy')
        saveBackup().then((ok) => { setState(''); if (ok) onDone?.() }, () => setState('failed'))
      }}>{state === 'busy' ? 'Preparing…' : 'Save a backup'}</button>
      {state === 'failed' && <p role="alert" className="message red"><Icon d={WARNING} />The backup couldn't be made. Free up space on this device, then try again.</p>}
    </>
  )
}

/** Offered once there is something worth losing, until they save one or say no. */
export function BackupCard() {
  const { items } = useItems()
  const [hidden, setHidden] = useState(() => !!(recall('last-backup') || recall('backup-dismissed')))
  const entries = [...items].filter(([k, v]) => v && /^(child-|question\/)/.test(k)).length
  if (hidden || entries < 3) return null
  return (
    <section className="install card glass">
      <h2>Keep a copy</h2>
      <p>Everything is only on this device. A backup lets you get it back if the phone is lost or the app is deleted.</p>
      <div className="buttons">
        <BackupButton onDone={() => setHidden(true)} />
        <button className="button text" onClick={() => { remember('backup-dismissed', '1'); setHidden(true) }}>Not now</button>
      </div>
    </section>
  )
}

export function Settings() {
  const { empty } = useItems()
  const [, refresh] = useState(0)
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>()
  const last = recall('last-backup')

  const restore = async (file: File) => {
    setMessage(undefined)
    try {
      const b = await readBackup(file)
      const what = `the backup from ${showTime(b.exportedAt)} (${b.items.length} entries, ${b.photos.length} photos)`
      if (!confirm(empty ? `Restore ${what}?` : `Replace everything on this device with ${what}? What's here now will be deleted. To keep it, cancel and save a backup first.`)) return
      await replaceEverything(b)
      setMessage({ text: 'Backup restored.' })
    } catch (e) {
      setMessage({ text: e instanceof BackupError ? e.message : NOT_SAVED, bad: true })
    }
  }

  return (
    <>
      <h2 id="settings-title">Settings</h2>
      <ThemePicker />
      <InstallCard empty={empty} plain />

      <h3>Backup</h3>
      <p>{last ? `Last backup: ${showTime(Number(last))}.` : 'No backup saved yet.'} The file includes your photos and isn't encrypted, so keep it somewhere private.</p>
      <div className="stack">
        {!empty && <BackupButton onDone={() => refresh((n) => n + 1)} />}
        <label className="button quiet file">
          Restore from a backup
          <input type="file" accept=".json,application/json" onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void restore(file).finally(() => (e.target.value = ''))
          }} />
        </label>
      </div>
      <div role="status">{message && <p className={message.bad ? 'message red' : 'message'}>{message.bad && <Icon d={WARNING} />}{message.text}</p>}</div>

      <h3>Your privacy</h3>
      <p>Everything you enter stays on this device. Nothing is uploaded, and there are no ads or tracking. If you delete the app or clear this browser's data, it is gone.</p>
      {!empty && (
        <button className="button text red" onClick={() => {
          if (confirm('Delete everything? The birth record, to-dos, questions and photos will be removed from this device. This cannot be undone.'))
            deleteEverything().then(() => {
              for (const k of ['last-backup', 'backup-dismissed', 'install-dismissed']) try { localStorage.removeItem(k) } catch { /* nothing stored */ }
              try { sessionStorage.clear() } catch { /* nothing stored */ }
              location.hash = 'todo'
              setMessage({ text: 'Everything was deleted.' })
            }, () => setMessage({ text: "That didn't delete. Try again.", bad: true }))
        }}>Delete everything</button>
      )}
      <form method="dialog"><button className="button quiet">Close</button></form>
    </>
  )
}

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
