import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const daysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
async function born(page: Page, n: number) {
  await page.goto('/#record/child-1/birth')
  await page.getByLabel('Birth date and time').fill(`${daysAgo(n)}T00:01`)
  await page.getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByRole('heading', { name: 'Birth date and time' })).toBeHidden()
  await page.goto('/#todo')
}
const row = (page: Page, title: string | RegExp) => page.getByRole('listitem').filter({ hasText: title })
const group = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })

test('an edited deadline survives a birth date change', async ({ page }) => {
  await born(page, 2)
  await expect(row(page, 'Add baby to insurance')).toContainText('28 days left')
  await page.getByRole('link', { name: /Add baby to insurance/ }).click()
  await page.getByLabel('Deadline (optional)').fill(daysAgo(-10))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(row(page, 'Add baby to insurance')).toContainText('10 days left')

  await born(page, 4)
  await expect(row(page, 'Add baby to insurance')).toContainText('10 days left')
  await expect(row(page, "Mom's first postpartum check-in")).toContainText('17 days left')
})

test('a needed repeat becomes one to-do, and passing completes it', async ({ page }) => {
  await born(page, 1)
  await page.goto('/#record/child-1/hearing')
  await page.getByRole('radio', { name: 'Needs a repeat' }).check()
  await page.getByRole('button', { name: 'Save and next' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(row(page, 'Repeat hearing screen')).toHaveCount(1)

  await page.getByRole('link', { name: 'Repeat hearing screen, add result' }).click()
  await page.getByRole('button', { name: 'Close' }).click() // no result yet, so it stays open
  await expect(group(page, 'This week')).toContainText('Repeat hearing screen')

  await page.getByRole('link', { name: 'Repeat hearing screen, add result' }).click()
  await page.getByRole('radio', { name: 'Passed' }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(group(page, 'Done')).toContainText('Repeat hearing screen') // and we are back on To do
  await expect(row(page, 'Repeat hearing screen')).toHaveCount(1)
})

test('tasks can be added, undone and deleted, and it all survives a reload', async ({ page }) => {
  await born(page, 1)
  await page.getByRole('link', { name: 'Add task' }).click()
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByText('Enter what needs doing.')).toBeVisible()
  await page.getByLabel('Task', { exact: true }).fill('Return the breast pump')
  await page.getByRole('button', { name: 'Add task' }).click()

  await page.getByRole('button', { name: 'Return the breast pump, done' }).click()
  await expect(group(page, 'Done')).toContainText('Return the breast pump') // shown only once it is on disk
  await page.reload()
  await expect(group(page, 'Done')).toContainText('Return the breast pump')
  await page.getByRole('button', { name: 'Return the breast pump, done' }).click()
  await expect(group(page, 'This week')).toContainText('Return the breast pump')

  page.on('dialog', (d) => d.accept())
  await page.getByRole('link', { name: /Return the breast pump/ }).click()
  await page.getByRole('button', { name: 'Delete task' }).click()
  await expect(page.getByRole('heading', { name: 'Day 1' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Day 1' })).toBeVisible()
  await expect(page.getByText('Return the breast pump')).toHaveCount(0)
})

test('We\'re home moves unfinished tasks to "Do now" and can be undone', async ({ page }) => {
  await born(page, 1)
  await page.getByRole('button', { name: "We're home" }).click()
  await expect(row(page, 'Social Security form')).toContainText('Do now')
  await page.getByRole('button', { name: "We're still at the hospital" }).click()
  await expect(group(page, 'Before you leave')).toContainText('Social Security form')
})

test('a deadline dot goes to its task, and the calendar file downloads', async ({ page }) => {
  await born(page, 2)
  await page.getByRole('button', { name: "Day 21: Mom's first postpartum check-in" }).click()
  await expect(page.getByRole('button', { name: "Mom's first postpartum check-in, done" })).toBeFocused()

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add deadlines to my calendar' }).click()])
  expect(file.suggestedFilename()).toBe('first-light-deadlines.ics')
  expect(readFileSync(await file.path(), 'utf8')).toContain('SUMMARY:Add baby to insurance')
})
