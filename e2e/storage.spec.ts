import { expect, test } from '@playwright/test'

test('saving works again after the browser drops the storage connection', async ({ page, context }) => {
  await page.goto('/#record/child-1/weight')
  await page.getByLabel('Pounds').fill('7')
  // Phones do this to apps in the background.
  const cdp = await context.newCDPSession(page)
  await cdp.send('Storage.clearDataForOrigin', { origin: new URL(page.url()).origin, storageTypes: 'indexeddb' })
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.getByRole('heading', { name: 'Length' })).toBeVisible()
  await page.reload()
  await page.goto('/#record')
  await expect(page.getByRole('link', { name: /Birth weight/ })).toContainText('7 lb')
})

test('storage that stops answering is explained, and works again once it recovers', async ({ page, context }) => {
  await page.goto('/#record/child-1/weight')
  await page.getByLabel('Pounds').fill('7')
  const other = await context.newPage()
  await other.goto('/')
  await other.evaluate(() => new Promise<void>((ready) => {
    const open = indexedDB.open('first-light')
    open.onsuccess = () => {
      const store = open.result.transaction(['items', 'history', 'photos'], 'readwrite').objectStore('items')
      const hold = () => { store.get('x').onsuccess = hold }
      hold()
      ready()
    }
  }))

  const save = page.getByRole('button', { name: 'Save and next' })
  await save.click()
  await expect(page.getByText("That didn't save.")).toBeVisible({ timeout: 7000 })
  await expect(page.getByLabel('Pounds')).toHaveValue('7')

  const waiting = await context.newPage()
  await waiting.goto('/')
  await expect(waiting.getByRole('heading', { name: "First Light can't open its storage" })).toBeVisible({ timeout: 7000 })
  await expect(waiting.getByText(/^Details: (open|read): Error: Storage is not answering \(Chrome\/\d+, tab\)$/)).toBeVisible()

  await other.close()
  await expect(waiting.getByRole('heading', { name: 'When was your baby born?' })).toBeVisible({ timeout: 7000 })
  await save.click()
  await expect(page.getByRole('heading', { name: 'Length' })).toBeVisible()
})

test('a hidden window leaves storage alone, then catches up when someone returns to it', async ({ page, context }) => {
  // A phone can pause a hidden window mid-read, which locks storage for the window in use.
  const hidden = await context.newPage()
  await hidden.goto('/#record')
  await expect(hidden.getByRole('link', { name: /Birth weight/ })).toBeVisible()
  await hidden.evaluate(() => {
    const w = window as unknown as { reads: number; told: boolean }
    w.reads = 0
    w.told = false
    new BroadcastChannel('first-light').onmessage = () => { w.told = true }
    const real = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...args) { w.reads++; return real.apply(this, args) }
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
  })

  await page.goto('/#record/child-1/weight')
  await page.getByLabel('Pounds').fill('7')
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.getByRole('heading', { name: 'Length' })).toBeVisible()
  await hidden.waitForFunction(() => (window as unknown as { told: boolean }).told)
  expect(await hidden.evaluate(() => (window as unknown as { reads: number }).reads)).toBe(0)

  await hidden.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(hidden.getByRole('link', { name: /Birth weight/ })).toContainText('7 lb')
})
