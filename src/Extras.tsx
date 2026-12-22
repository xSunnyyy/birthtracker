import { useEffect, useId, useRef, useState } from 'react'
import { Icon, NOT_SAVED, WARNING } from './App'
import { addPhoto, deletePhoto, readPhoto, save, useItems, type Items } from './db'

type EntryId = Extract<keyof Items, `child-${number}/${string}`>

/** Saves itself when someone leaves the box, the screen, or the app, so a note is never lost. */
export function Note({ owner, label = 'Note' }: { owner: EntryId; label?: string }) {
  const stored = useItems().get(`${owner}/note`)?.text ?? ''
  const [text, setText] = useState(stored)
  const [failed, setFailed] = useState(false)
  const id = useId()
  const latest = useRef({ text, stored })
  latest.current = { text, stored }

  const flush = () => {
    const { text, stored } = latest.current
    if (text.trim() === stored) return
    save(`${owner}/note`, { text: text.trim() }).then(() => setFailed(false), () => setFailed(true))
  }
  useEffect(() => {
    document.addEventListener('visibilitychange', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      flush()
    }
  }, [])

  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <textarea id={id} rows={3} value={text} onChange={(e) => setText(e.target.value)} onBlur={flush} />
      {failed && <p role="alert" className="message red"><Icon d={WARNING} />{NOT_SAVED}</p>}
    </div>
  )
}

export function Photos({ owner }: { owner: EntryId }) {
  const keys = useItems().photosOf(owner)
  const [status, setStatus] = useState<'busy' | string>('')

  const add = async (files: FileList) => {
    setStatus('busy')
    let problem = ''
    for (const file of files) {
      const small = await compress(file).catch(() => undefined)
      if (!small) { problem = "That photo couldn't be opened. Try a different one."; continue }
      await addPhoto(owner, await small.arrayBuffer(), small.type).catch(() => (problem = NOT_SAVED))
    }
    setStatus(problem)
  }

  return (
    <div>
      {keys.length > 0 && <ul className="photos">{keys.map((k, i) => <li key={k}><PhotoView id={k} label={`Photo ${i + 1}`} /></li>)}</ul>}
      <label className="button quiet file">
        <Icon d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" />
        {status === 'busy' ? 'Saving photo…' : 'Add photo'}
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={status === 'busy'}
          onChange={(e) => {
            // The list empties when the input is cleared, so clear it only after reading.
            if (e.target.files?.length) void add(e.target.files).finally(() => (e.target.value = ''))
          }}
        />
      </label>
      <div role="alert">{status && status !== 'busy' && <p className="message red"><Icon d={WARNING} />{status}</p>}</div>
    </div>
  )
}

/** Shrinks to a size where hospital print stays readable. Redrawing also drops the photo's location data. */
async function compress(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fff' // JPEG has no transparency
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('encode failed'))), 'image/jpeg', 0.8))
}

function PhotoView({ id, label }: { id: string; label: string }) {
  const [url, setUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let made: string | undefined
    let gone = false
    readPhoto(id).then((p) => {
      if (p && !gone) setUrl((made = URL.createObjectURL(new Blob([p.data], { type: p.type }))))
    }, () => {})
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [id])

  return (
    <>
      <button type="button" className="thumb" aria-label={`Open ${label.toLowerCase()}`} onClick={() => dialog.current?.showModal()}>
        {url && <img src={url} alt="" />}
      </button>
      <dialog ref={dialog} className="sheet viewer" aria-label={label}>
        {url && <img src={url} alt={label} />}
        {failed && <p role="alert" className="message red"><Icon d={WARNING} />That didn't delete. Try again.</p>}
        <button type="button" className="button quiet" onClick={() => dialog.current?.close()}>Close</button>
        <button type="button" className="button text red" onClick={() => {
          if (confirm('Delete this photo? This cannot be undone.')) deletePhoto(id).catch(() => setFailed(true))
        }}>Delete photo</button>
      </dialog>
    </>
  )
}
