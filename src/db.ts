import { openDB, type DBSchema } from 'idb'
import { useSyncExternalStore } from 'react'
import type { Weight } from './units'

/**
 * Every saved thing is one item with a stable id, because sharing (phase 5) syncs per item.
 * Ids that belong to a child start with its key, so more children need no migration.
 */
export interface Items {
  home: boolean
  'child-1/birth': string // local date and time, "2026-06-01T14:05"
  'child-1/weight': Weight
  [task: `task/${string}`]: { done: boolean }
}
type Id = keyof Items & string
export type Item = { id: string; value: unknown; updatedAt: number }

interface Schema extends DBSchema {
  items: { key: string; value: Item }
  history: { key: string; value: Item & { key: string }; indexes: { item: string } }
}

const db = openDB<Schema>('first-light', 1, {
  upgrade(db) {
    db.createObjectStore('items', { keyPath: 'id' })
    db.createObjectStore('history', { keyPath: 'key' }).createIndex('item', 'id')
  },
})
db.catch(() => {}) // reported by load() and save()

let items: ReadonlyMap<string, unknown> = new Map()
const listeners = new Set<() => void>()
const otherTabs = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('first-light')
if (otherTabs) otherTabs.onmessage = () => void load().catch(() => {})

export async function load() {
  items = new Map((await (await db).getAll('items')).map((i) => [i.id, i.value]))
  listeners.forEach((l) => l())
}

/** Resolves only once the value is on disk. The previous value moves to history in the same transaction. */
export async function save<K extends Id>(id: K, value: Items[K]) {
  const tx = (await db).transaction(['items', 'history'], 'readwrite', { durability: 'strict' })
  const old = await tx.objectStore('items').get(id)
  if (JSON.stringify(old?.value) !== JSON.stringify(value)) {
    if (old) tx.objectStore('history').add({ ...old, key: crypto.randomUUID() })
    tx.objectStore('items').put({ id, value, updatedAt: Date.now() })
  }
  await tx.done
  items = new Map(items).set(id, value)
  listeners.forEach((l) => l())
  otherTabs?.postMessage(0)
  // Ask only once there is something worth keeping. Some browsers show a prompt.
  void globalThis.navigator?.storage?.persist?.().catch(() => {})
}

export const historyOf = async (id: Id) =>
  (await (await db).getAllFromIndex('history', 'item', id)).sort((a, b) => b.updatedAt - a.updatedAt)

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))

export function useItems() {
  const all = useSyncExternalStore(subscribe, () => items)
  return { get: <K extends Id>(id: K) => all.get(id) as Items[K] | undefined, empty: all.size === 0 }
}
