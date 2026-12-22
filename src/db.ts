import { openDB, type DBSchema } from 'idb'
import { useSyncExternalStore } from 'react'

/** What was typed on one screen, exactly as typed. For example { unit: 'lb', lb: '7', oz: '6' }. */
export type Value = Record<string, string>
/** What a parent changed about a task. Anything missing still follows the birth date. */
export type TaskEdit = { done?: boolean; title?: string; note?: string; due?: string | null; deleted?: boolean; custom?: boolean }
export type Question = { text: string; createdAt: number; answer?: string; by?: string; at?: string; deleted?: boolean }
export type ChildId = `child-${1 | 2 | 3 | 4}`

/**
 * Every saved thing is one item with a stable id, because sharing (phase 5) syncs per item.
 * Ids that belong to a child start with its key. null means it was entered, then removed.
 */
export interface Items {
  home: boolean
  [child: `child-${number}`]: { name: string }
  [entry: `child-${number}/${string}`]: Value | null
  [task: `task/${string}`]: TaskEdit
  [question: `question/${string}`]: Question
}
type Id = keyof Items & string
export type Row = { id: string; value: unknown; updatedAt: number }
export type Photo = { key: string; data: ArrayBuffer; type: string; createdAt: number }

interface Schema extends DBSchema {
  items: { key: string; value: Row }
  history: { key: string; value: Row & { key: string }; indexes: { item: string } }
  /** Key is "<item id>/<uuid>", so one key range finds an item's photos. */
  photos: { key: string; value: Photo }
}

let onBlocked = () => {}
/** Settles if another open window is still on an older version and has to close first. */
export const blocked = new Promise<void>((r) => (onBlocked = r))

const open = () => openDB<Schema>('first-light', 2, {
  async upgrade(db, from, _to, tx) {
    if (from < 1) {
      db.createObjectStore('items', { keyPath: 'id' })
      db.createObjectStore('history', { keyPath: 'key' }).createIndex('item', 'id')
    }
    db.createObjectStore('photos', { keyPath: 'key' })
    // Version 1 kept the birth time as plain text. Every entry is now a set of fields.
    for (const name of ['items', 'history'] as const) {
      const store = tx.objectStore(name)
      for (const row of await store.getAll())
        if (row.id === 'child-1/birth' && typeof row.value === 'string') await store.put({ ...row, value: { at: row.value } } as never)
    }
  },
  blocked: () => onBlocked(),
  terminated: () => reopen(),
})
let db = open()
db.catch(() => {}) // reported by load() and save()

function reopen() {
  db.then((d) => d.close(), () => {})
  db = open()
  db.catch(() => {})
}

/**
 * Phones, iPhones above all, can drop the storage connection in the background or stop answering without an error.
 * After either one, start a new connection. Only a drop is retried here: a stall has already kept someone waiting.
 */
async function dependably<T>(work: () => Promise<T>, giveUp?: () => void): Promise<T> {
  const attempt = async () => {
    let timer: ReturnType<typeof setTimeout>
    const stalled = new Promise<'stalled'>((r) => { timer = setTimeout(r, 4000, 'stalled') })
    const result = await Promise.race([work().then((value) => ({ value })), stalled]).finally(() => clearTimeout(timer))
    if (result !== 'stalled') return result
    giveUp?.()
    reopen()
    throw new Error('Storage is not answering')
  }
  const dropped = (e: unknown) => ['InvalidStateError', 'UnknownError', 'AbortError'].includes((e as Error)?.name)
  return (await attempt().catch((e) => {
    if (!dropped(e)) throw e
    reopen()
    return attempt()
  })).value
}

let state = { items: new Map<string, unknown>(), photoKeys: [] as string[] }
const listeners = new Set<() => void>()
const otherTabs = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('first-light')
// A phone can pause a hidden window mid-read, which locks storage for the window in use. So hidden windows wait.
let stale = false
const catchUp = () => {
  if (!stale || document.visibilityState === 'hidden') return
  stale = false
  load().catch(() => { stale = true })
}
if (otherTabs) {
  otherTabs.onmessage = () => { stale = true; catchUp() }
  globalThis.document?.addEventListener('visibilitychange', catchUp)
}

export async function load() {
  let step = 'open'
  const [rows, photoKeys] = await dependably(async () => {
    step = 'open'
    const d = await db
    step = 'read'
    return Promise.all([d.getAll('items'), d.getAllKeys('photos')])
  }).catch((e) => { throw new Error(`${step}: ${e?.name}: ${e?.message}`) })
  state = { items: new Map(rows.map((r) => [r.id, r.value])), photoKeys }
  listeners.forEach((l) => l())
}

async function changed() {
  await load()
  otherTabs?.postMessage(0)
}

// Ask only once there is something worth keeping. Some browsers show a prompt.
const keep = () => void globalThis.navigator?.storage?.persist?.().catch(() => {})

/** Resolves only once the value is on disk. The previous value moves to history in the same transaction. */
export async function save<K extends Id>(id: K, value: Items[K]) {
  let abandon = () => {}
  await dependably(async () => {
    const tx = (await db).transaction(['items', 'history'], 'readwrite', { durability: 'strict' })
    tx.done.catch(() => {}) // the await below reports it
    // Once someone is told it didn't save, it must not turn up later over a newer value.
    abandon = () => { try { tx.abort() } catch { /* already finished */ } }
    const old = await tx.objectStore('items').get(id)
    if (JSON.stringify(old?.value) !== JSON.stringify(value)) {
      if (old) tx.objectStore('history').add({ ...old, key: crypto.randomUUID() })
      tx.objectStore('items').put({ id, value, updatedAt: Date.now() })
    }
    await tx.done
  }, () => abandon())
  await changed()
  keep()
}

/** Older values, newest first, each with the time it was saved. */
export const historyOf = async (id: Id) =>
  (await (await db).getAllFromIndex('history', 'item', id)).sort((a, b) => b.updatedAt - a.updatedAt)

const inside = (id: string) => IDBKeyRange.bound(`${id}/`, `${id}/\uffff`)

export async function addPhoto(owner: string, data: ArrayBuffer, type: string) {
  await (await db).add('photos', { key: `${owner}/${crypto.randomUUID()}`, data, type, createdAt: Date.now() })
  await changed()
  keep()
}
export const readPhoto = async (key: string) => (await db).get('photos', key)
export async function deletePhoto(key: string) {
  await (await db).delete('photos', key)
  await changed()
}

/** Permanently removes a child added by mistake, with its history and photos. */
export async function deleteChild(child: ChildId) {
  const tx = (await db).transaction(['items', 'history', 'photos'], 'readwrite', { durability: 'strict' })
  const history = tx.objectStore('history')
  for (const range of [IDBKeyRange.only(child), inside(child), inside(`task/${child}`)]) {
    tx.objectStore('items').delete(range)
    for (const key of await history.index('item').getAllKeys(range)) history.delete(key)
  }
  tx.objectStore('photos').delete(inside(child))
  await tx.done
  await changed()
}

const STORES = ['items', 'history', 'photos'] as const
export type Stored = { items: Row[]; history: (Row & { key: string })[]; photos: Photo[] }

export async function readEverything(): Promise<Stored> {
  const tx = (await db).transaction(STORES)
  const [items, history, photos] = await Promise.all([tx.objectStore('items').getAll(), tx.objectStore('history').getAll(), tx.objectStore('photos').getAll()])
  return { items, history, photos }
}

/** One transaction: if any part fails, what was here before is still here. */
export async function replaceEverything(next: Stored) {
  const tx = (await db).transaction(STORES, 'readwrite', { durability: 'strict' })
  await Promise.all([
    ...STORES.map((s) => tx.objectStore(s).clear()),
    ...next.items.map((r) => tx.objectStore('items').put(r)),
    ...next.history.map((r) => tx.objectStore('history').put(r)),
    ...next.photos.map((p) => tx.objectStore('photos').put(p)),
    tx.done,
  ])
  await changed()
  if (next.items.length) keep()
}
export const deleteEverything = () => replaceEverything({ items: [], history: [], photos: [] })

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))

export function useItems() {
  const { items, photoKeys } = useSyncExternalStore(subscribe, () => state)
  const get = <K extends Id>(id: K) => items.get(id) as Items[K] | undefined
  return {
    get,
    items: items as ReadonlyMap<string, unknown>,
    empty: items.size === 0 && photoKeys.length === 0,
    photosOf: (owner: string) => photoKeys.filter((k) => k.startsWith(`${owner}/`)),
    /** The first child always exists. Up to three more can be added. */
    children: ([1, 2, 3, 4] as const)
      .map((n) => ({ id: `child-${n}` as ChildId, name: get(`child-${n}`)?.name || `Baby ${n}`, added: n === 1 || items.has(`child-${n}`) }))
      .filter((c) => c.added),
  }
}
