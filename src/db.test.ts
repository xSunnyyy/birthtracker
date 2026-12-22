import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { openDB } from 'idb'
import { historyOf, save } from './db'

const onDisk = async (id: string) => (await (await openDB('first-light')).get('items', id))?.value

test('values are stored exactly as typed, and old ones move to history', async () => {
  const first = { unit: 'kg', kg: '3.350' } as const
  const second = { unit: 'lb', lb: '7', oz: '6' } as const
  await save('child-1/weight', first)
  expect(await onDisk('child-1/weight')).toEqual(first)
  expect(await historyOf('child-1/weight')).toEqual([])

  await save('child-1/weight', second)
  await save('child-1/weight', second) // saving the same thing again is not a change
  expect(await onDisk('child-1/weight')).toEqual(second)
  expect((await historyOf('child-1/weight')).map((h) => h.value)).toEqual([first])
})
