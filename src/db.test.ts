import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { expect, test } from 'vitest'

// A phone that already has version 1 data. This has to exist before db.ts opens the database.
const v1 = await openDB('first-light', 1, {
  upgrade(d) {
    d.createObjectStore('items', { keyPath: 'id' })
    d.createObjectStore('history', { keyPath: 'key' }).createIndex('item', 'id')
  },
})
await v1.put('items', { id: 'child-1/birth', value: '2026-06-01T14:05', updatedAt: 1 })
await v1.put('items', { id: 'home', value: true, updatedAt: 1 })
v1.close()

const { addPhoto, deleteChild, historyOf, save } = await import('./db')
const disk = await openDB('first-light')
const onDisk = async (id: string) => (await disk.get('items', id))?.value

test('version 1 data survives the upgrade', async () => {
  expect(await onDisk('child-1/birth')).toEqual({ at: '2026-06-01T14:05' })
  expect(await onDisk('home')).toBe(true)
})

test('values are stored exactly as typed, and old ones move to history', async () => {
  const first = { unit: 'kg', kg: '3.350' }
  const second = { unit: 'lb', lb: '7', oz: '6' }
  await save('child-1/weight', first)
  expect(await onDisk('child-1/weight')).toEqual(first)
  expect(await historyOf('child-1/weight')).toEqual([])

  await save('child-1/weight', second)
  await save('child-1/weight', second) // saving the same thing again is not a change
  await save('child-1/weight', null)
  expect(await onDisk('child-1/weight')).toBeNull()
  const old = (await historyOf('child-1/weight')).map((h) => h.value)
  expect(old).toHaveLength(2)
  expect(old).toEqual(expect.arrayContaining([first, second]))
})

test('removing a child takes everything of theirs and nothing else', async () => {
  for (const c of ['child-2', 'child-3'] as const) {
    await save(c, { name: c })
    await save(`${c}/weight`, { unit: 'kg', kg: '2' })
    await save(`${c}/weight`, { unit: 'kg', kg: '3' })
    await addPhoto(`${c}/crib-card`, new ArrayBuffer(4), 'image/jpeg')
  }
  await deleteChild('child-2')
  for (const store of ['items', 'history', 'photos']) {
    const text = JSON.stringify(await disk.getAll(store))
    expect(text).not.toContain('child-2')
    expect(text).toContain('child-3')
  }
})
