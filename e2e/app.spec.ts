import { expect, test, type Page } from '@playwright/test'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

/** Waits until every file is cached, then reloads so the service worker is in charge. */
async function openReady(page: Page) {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
}

test('works offline after the first load, and nothing entered is lost', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await openReady(page)
  await context.setOffline(true)

  await page.getByRole('link', { name: 'Add birth date' }).click()
  await page.getByRole('button', { name: 'Use current time' }).click()
  await page.getByRole('button', { name: 'Save and next' }).click()

  await page.getByLabel('Pounds').fill('7')
  await page.getByLabel('Ounces').fill('16')
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.getByText('Ounces go up to 15.9')).toBeVisible()
  await page.getByLabel('Ounces').fill('6')
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.getByRole('heading', { name: 'Length' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()

  await page.getByRole('link', { name: 'To do' }).click()
  await page.getByRole('button', { name: 'Social Security form, done' }).click()
  await expect(page.getByRole('button', { name: 'Social Security form, done' })).toBeFocused()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Day 0' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Social Security form, done' })).toHaveAttribute('aria-pressed', 'true')
  for (const tab of ['Questions', 'When to call', 'Birth record']) {
    await page.getByRole('link', { name: tab }).click()
    await expect(page.getByRole('heading', { name: tab, level: 1 })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: /Birth weight/ })).toContainText('3.35 kg')
  expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.startsWith('Bricolage') && f.status === 'loaded'))).toBe(true)
  expect(errors).toEqual([])
})

test('the phone back button leaves an entry screen', async ({ page }) => {
  await page.goto('/#record')
  await page.getByRole('link', { name: /Birth weight/ }).click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Birth record' })).toBeVisible()
})

test('theme choice applies before the app loads', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('radio', { name: 'Dark' }).check()
  await page.route('**/assets/*.js', (r) => r.abort()) // only theme.js can set it now
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('says so when the phone cannot save', async ({ page }) => {
  await page.goto('/#record/child-1/weight')
  await page.getByLabel('Pounds').fill('7')
  await page.evaluate(() => { IDBDatabase.prototype.transaction = () => { throw new DOMException('full', 'QuotaExceededError') } })
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.getByText("That didn't save")).toBeVisible()
  await expect(page.getByLabel('Pounds')).toHaveValue('7')
})

test.describe('on iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' })
  test('shows Home Screen steps until dismissed, and settings keeps them', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('main').getByText('add it before you enter anything')).toBeVisible()
    await page.getByRole('button', { name: 'Not now' }).click()
    await page.reload()
    await expect(page.getByRole('main').getByText('Tap Add to Home Screen.')).toBeHidden()
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('dialog').getByText('Tap Add to Home Screen.')).toBeVisible()
  })
})

test('Install button appears when the browser allows it and goes once installed', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'To do' }).or(page.getByText('When was your baby born?'))).toBeVisible()
  await page.evaluate(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => {} })))
  await expect(page.getByRole('button', { name: 'Install app' })).toBeVisible()
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')))
  await expect(page.getByRole('button', { name: 'Install app' })).toBeHidden()
})

test('an update waits for a tap and never reloads someone who is typing', async ({ page, context }) => {
  await openReady(page)
  const typing = await context.newPage()
  await typing.goto('/#record/child-1/weight')
  await typing.getByLabel('Pounds').fill('8')

  const original = readFileSync('dist/sw.js')
  try {
    appendFileSync('dist/sw.js', '\n// new version')
    await page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()))
    await expect(page.getByText('Update available')).toBeVisible()
    await expect(typing.getByText('Update available')).toBeHidden()

    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Update' }).click()])
    await expect(page.getByText('Update available')).toBeHidden()
    await expect(typing.getByLabel('Pounds')).toHaveValue('8')
  } finally {
    writeFileSync('dist/sw.js', original)
  }
})
