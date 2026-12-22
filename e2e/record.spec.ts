import { expect, test, type Page } from '@playwright/test'

const next = (page: Page) => page.getByRole('button', { name: 'Save and next' }).click()
const choose = (page: Page, name: string) => page.getByRole('radio', { name, exact: true }).check()
const group = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })

test('all 16 items can be filled one screen at a time and survive a reload', async ({ page }) => {
  await page.goto('/#record')
  await page.getByRole('link', { name: 'Next: Birth date and time' }).click()
  await page.getByLabel('Birth date and time').fill('2026-06-01T14:05')
  await next(page)

  await choose(page, 'kg')
  await page.getByLabel('Kilograms').fill('3.350')
  await next(page)
  await expect(page.getByRole('heading', { name: 'Length' })).toBeVisible()
  await expect(page.getByLabel('Centimeters')).toBeFocused() // metric carries over, ready to type
  await page.getByLabel('Centimeters').fill('51')
  await next(page)
  await expect(page.getByRole('heading', { name: 'Head circumference' })).toBeVisible()
  await page.getByLabel('Centimeters').fill('34.5')
  await expect(page.getByText('13.6 in')).toBeVisible()
  await next(page)
  await page.getByLabel('Weeks').fill('39')
  await page.getByLabel('Days').fill('2')
  await next(page)
  await choose(page, 'Planned C-section')
  await next(page)
  await page.getByLabel('At 1 minute').fill('8')
  await page.getByLabel('At 5 minutes').fill('9')
  await next(page)
  await choose(page, 'Given')
  await page.getByLabel('Date and time given').fill('2026-06-01T15:00')
  await next(page)
  await choose(page, 'Declined')
  await next(page)
  await choose(page, 'Not yet')
  await next(page)
  await choose(page, 'Needs a repeat')
  await next(page)
  await choose(page, 'Passed')
  await next(page)
  await expect(page.getByRole('radio', { name: 'Normal' })).toBeAttached()
  await expect(page.getByRole('radio', { name: 'Passed' })).toHaveCount(0)
  await choose(page, 'Waiting on result')
  await next(page)
  await page.getByLabel('Bilirubin in mg/dL').fill('7.2')
  await page.getByLabel('Date and time measured').fill('2026-06-02T09:00')
  await next(page)
  await choose(page, 'AB+')
  await next(page)
  await expect(page.getByRole('heading', { name: 'Discharge weight' })).toBeVisible()
  await page.getByLabel('Kilograms').fill('3.2')
  await next(page)

  await expect(page.getByRole('heading', { name: 'Birth record' })).toBeVisible()
  await page.reload()
  await expect(group(page, 'Needs follow-up').getByRole('link')).toHaveText([/Hepatitis B vaccine/, /Hearing screen/, /Newborn blood screen/])
  await expect(group(page, 'Complete').getByRole('link')).toHaveCount(11)
  await expect(group(page, 'Not added yet')).toBeHidden()
  await expect(page.getByRole('link', { name: /Birth weight/ })).toContainText('3.350 kg')
  await expect(page.getByRole('link', { name: /Vitamin K/ })).toContainText('Given, Jun 1, 2026, 3:00 PM')
})

test('skipping leaves "Add", and correcting a value keeps the old one', async ({ page }) => {
  await page.goto('/#record/child-1/apgar')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await choose(page, 'Given')
  await next(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(group(page, 'Not added yet').getByRole('link', { name: /Apgar/ })).toContainText('Add')

  await page.getByRole('link', { name: /Vitamin K/ }).click()
  await choose(page, 'Declined')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('link', { name: /Vitamin K/ }).click()
  await page.getByText('Earlier values').click()
  await expect(page.getByRole('listitem')).toContainText('Given')

  await page.getByRole('button', { name: 'Clear this answer' }).click()
  await expect(group(page, 'Not added yet').getByRole('link', { name: /Vitamin K/ })).toContainText('Add')
})

test('a note is kept even when leaving with the back button', async ({ page }) => {
  await page.goto('/#record')
  await page.getByRole('link', { name: /Delivery type/ }).click()
  await page.getByText('Complications, notes and photos').click()
  await page.getByLabel('Complications or other notes').fill('Third-degree tear')
  await page.goBack()
  await expect(page.getByRole('link', { name: /Delivery type/ })).toContainText('Note')
  await page.reload()
  await page.getByRole('link', { name: /Delivery type/ }).click()
  await expect(page.getByLabel('Complications or other notes')).toHaveValue('Third-degree tear')
})

test('photos are shrunk, survive a reload, and can be deleted', async ({ page }) => {
  await page.goto('/#record/child-1/crib-card')
  const big = await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 })
    c.getContext('2d')!.fillRect(0, 0, 2000, 3000)
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
    return [...new Uint8Array(await blob.arrayBuffer())]
  })
  await page.getByLabel('Add photo').setInputFiles([
    { name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(big) },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a photo') },
  ])
  await expect(page.getByText("couldn't be opened")).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Open photo 1' }).click()
  const image = page.getByRole('img', { name: 'Photo 1' })
  await expect(image).toBeVisible()
  expect(await image.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([2000, 1500])

  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Delete photo' }).click()
  await expect(page.getByRole('button', { name: 'Open photo 1' })).toBeHidden()
})

test('up to four children, each with a separate record', async ({ page }) => {
  await page.goto('/#record')
  await page.getByLabel("Baby's name (optional)").fill('Ada')
  for (const n of [2, 3, 4]) {
    await page.getByRole('button', { name: 'Add another child' }).click()
    await expect(page.getByRole('link', { name: `Baby ${n}` })).toHaveAttribute('aria-current', 'page')
  }
  await expect(page.getByRole('button', { name: 'Add another child' })).toBeHidden()

  await page.getByRole('link', { name: 'Baby 2' }).click()
  await page.getByRole('link', { name: /Birth weight/ }).click()
  await expect(page.locator('.top-bar')).toContainText('Baby 2') // so nobody fills in the wrong twin
  await page.getByLabel('Pounds').fill('5')
  await next(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('link', { name: /Birth weight/ })).toContainText('5 lb')
  await page.getByRole('link', { name: 'Ada' }).click()
  await expect(page.getByRole('link', { name: /Birth weight/ })).toContainText('Add')

  page.on('dialog', (d) => d.accept())
  await page.getByRole('link', { name: 'Baby 2' }).click()
  await page.getByRole('button', { name: 'Remove Baby 2' }).click()
  await expect(page.getByRole('link', { name: 'Baby 2' })).toBeHidden()
  await expect(page.getByRole('link', { name: 'Ada' })).toHaveAttribute('aria-current', 'page')
})
