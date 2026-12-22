import type { Photo, Row, Stored } from './db'
import { localDay } from './tasks'

const APP = 'first-light'
const VERSION = 1

// In pieces, because spreading a whole photo into one call overflows the stack.
function toBase64(data: ArrayBuffer) {
  const bytes = new Uint8Array(data)
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer

export function writeBackup({ items, history, photos }: Stored, now = new Date()) {
  const head = JSON.stringify({ app: APP, version: VERSION, exportedAt: now.toISOString(), items, history })
  // One string per photo, so a phone never has to hold the whole file as a single string.
  const parts = photos.flatMap((p, i) => [i ? ',' : '', JSON.stringify({ ...p, data: toBase64(p.data) })])
  return new File([head.slice(0, -1), ',"photos":[', ...parts, ']}'], `first-light-backup-${localDay(now)}.json`, { type: 'application/json' })
}

export class BackupError extends Error {}

/** Reads a backup file. Everything is checked first, because one bad value could stop the app from opening. */
export async function readBackup(file: Blob): Promise<Stored & { exportedAt: string }> {
  let raw: Record<string, unknown>
  try { raw = JSON.parse(await file.text()) } catch { throw new BackupError("That file isn't a First Light backup, or it's damaged.") }
  if (raw?.app !== APP) throw new BackupError("That file isn't a First Light backup.")
  if (typeof raw.version !== 'number' || raw.version > VERSION) throw new BackupError('That backup is from a newer version. Update First Light, then try again.')
  try {
    const items = list(raw.items).map(row)
    const history = list(raw.history).map((r) => ({ ...row(r), key: text(r.key) }))
    const photos = list(raw.photos).map((p): Photo => {
      if (!/^child-[1-4]\/[\w-]+\/[\w-]+$/.test(text(p.key)) || p.type !== 'image/jpeg') throw 0
      return { key: text(p.key), type: p.type, createdAt: number(p.createdAt), data: fromBase64(text(p.data)) }
    })
    return { items, history, photos, exportedAt: new Date(text(raw.exportedAt)).toISOString() }
  } catch {
    throw new BackupError("That backup is damaged, so nothing was changed.")
  }
}

type Loose = Record<string, unknown>
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown) => { if (Array.isArray(v) && v.every(isObject)) return v as Loose[]; throw 0 }
const text = (v: unknown) => { if (typeof v === 'string') return v; throw 0 }
const number = (v: unknown) => { if (typeof v === 'number') return v; throw 0 }
const row = (r: Loose): Row => {
  if (!fits(text(r.id), r.value)) throw 0
  return { id: text(r.id), value: r.value, updatedAt: number(r.updatedAt) }
}

const optional = (v: Loose, type: string, ...keys: string[]) => keys.every((k) => v[k] === undefined || typeof v[k] === type)

/** Whether a value has the shape its id promises. See Items in db.ts. */
function fits(id: string, v: unknown): boolean {
  if (id === 'home') return typeof v === 'boolean'
  if (/^child-[1-4]\/[\w-]+(\/note)?$/.test(id)) {
    if (v === null) return true
    if (!isObject(v) || !Object.values(v).every((x) => typeof x === 'string')) return false
    return !id.endsWith('/birth') || !Number.isNaN(Date.parse(v.at as string))
  }
  if (!isObject(v)) return false
  if (/^child-[1-4]$/.test(id)) return typeof v.name === 'string'
  if (/^task\/[\w:/-]+$/.test(id))
    return optional(v, 'boolean', 'done', 'deleted', 'custom') && optional(v, 'string', 'title', 'note')
      && (v.due == null || /^\d{4}-\d\d-\d\d$/.test(String(v.due)))
  if (/^question\/[\w-]+$/.test(id))
    return typeof v.text === 'string' && typeof v.createdAt === 'number' && optional(v, 'string', 'answer', 'by', 'at') && optional(v, 'boolean', 'deleted')
  return false
}
