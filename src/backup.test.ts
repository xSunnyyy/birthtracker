import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { readBackup, writeBackup } from './backup'
import { addPhoto, deleteEverything, readEverything, replaceEverything, save } from './db'

const file = (change: (b: any) => void, base: string) => { const b = JSON.parse(base); change(b); return new Blob([JSON.stringify(b)]) }
const nothing = { items: [], history: [], photos: [] }

test('export then restore brings back every value, earlier value and photo', async () => {
  const photo = Uint8Array.from({ length: 100_000 }, (_, i) => (i * 7) % 256)
  await save('home', true)
  await save('child-1/birth', { at: '2026-06-01T10:00' })
  await save('child-1/weight', { unit: 'kg', kg: '3.350' })
  await save('child-1/weight', { unit: 'lb', lb: '7', oz: '6' })
  await save('child-1/weight/note', { text: 'Naïve “quotes” 👶\n' })
  await save('child-1/hearing', null)
  await save('child-2', { name: 'Ada' })
  await save('task/child-1/hearing:repeat', { due: null, title: 'x' })
  await save('question/abc-1', { text: 'Why?', createdAt: 5, answer: 'Because', at: '2026-06-01T10:00' })
  await addPhoto('child-1/crib-card', photo.buffer, 'image/jpeg')
  const before = await readEverything()

  const backup = writeBackup(before)
  await deleteEverything()
  expect(await readEverything()).toEqual(nothing)

  await save('child-1/weight', { unit: 'kg', kg: '9' }) // restoring replaces what is there
  await replaceEverything(await readBackup(backup))
  expect(await readEverything()).toEqual(before)
})

test('damaged, foreign and newer files are refused', async () => {
  const good = await writeBackup(await readEverything()).text()
  await expect(readBackup(new Blob([good]))).resolves.toBeTruthy()
  const bad: [string, (b: any) => void][] = [
    ['another app', (b) => (b.app = 'other')],
    ['a newer version', (b) => (b.version = 2)],
    ['no items', (b) => delete b.items],
    ['an unknown id', (b) => (b.items[0].id = '__proto__')],
    ['a birth with no time', (b) => (b.items.find((i: any) => i.id === 'child-1/birth').value = {})],
    ['a number where text belongs', (b) => (b.items.find((i: any) => i.id === 'child-1/weight').value.lb = 7)],
    ['a photo that is not a JPEG', (b) => (b.photos[0].type = 'text/html')],
    ['broken photo data', (b) => (b.photos[0].data = '%%%')],
  ]
  for (const [why, change] of bad) await expect(readBackup(file(change, good)), why).rejects.toThrow(/backup/)
  await expect(readBackup(new Blob([good.slice(0, -50)]))).rejects.toThrow(/damaged/)
  await expect(readBackup(new Blob(['null']))).rejects.toThrow(/backup/)
})
