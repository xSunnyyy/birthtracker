import { expect, test, type Page } from '@playwright/test'

const group = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })
async function ask(page: Page, text: string) {
  await page.getByLabel('What do you want to ask?').fill(text)
  await page.getByRole('button', { name: 'Add question' }).click()
  await expect(page.getByRole('heading', { name: text })).toBeVisible()
}
async function pick(page: Page, item: string, choice: string) {
  await page.goto(`/#record/child-1/${item}`)
  await page.getByRole('radio', { name: choice, exact: true }).check()
  await page.getByRole('button', { name: 'Save and next' }).click()
  await expect(page.locator('#question')).toBeVisible()
  await page.waitForURL((u) => !u.hash.endsWith(item))
}

test('questions: ask, answer with who and when, reopen', async ({ page }) => {
  await page.goto('/#questions')
  await ask(page, 'How often should we feed?')
  await ask(page, 'When is the next blood test?')
  await page.getByLabel('What do you want to ask?').fill('half typed')
  await page.reload()
  await expect(page.getByLabel('What do you want to ask?')).toHaveValue('half typed')

  await page.getByRole('link', { name: /How often should we feed/ }).click()
  await page.getByLabel('Answer', { exact: true }).fill('Every 2 to 3 hours')
  await page.getByLabel('Who said it (optional)').fill('Nurse Kim')
  await expect(page.getByLabel('When')).not.toHaveValue('')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(group(page, 'Answered')).toContainText('Every 2 to 3 hours')
  await expect(group(page, 'Answered')).toContainText('Nurse Kim, ')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['To ask', 'Answered'])

  await page.getByRole('link', { name: /How often should we feed/ }).click()
  await page.getByLabel('Answer', { exact: true }).fill('')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(group(page, 'To ask').getByRole('link')).toHaveCount(2)
})

test('a backup survives deleting everything', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await pick(page, 'vitamin-k', 'Declined')
  await pick(page, 'heart', 'Passed')
  await page.goto('/#questions')
  await ask(page, 'Is this normal?')

  await page.goto('/#todo')
  await expect(page.getByRole('heading', { name: 'Keep a copy' })).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()])
  expect(file.suggestedFilename()).toMatch(/^first-light-backup-\d{4}-\d\d-\d\d\.json$/)
  await expect(page.getByRole('heading', { name: 'Keep a copy' })).toBeHidden()
  const path = await file.path()

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByText('Everything was deleted.')).toBeVisible()
  await page.reload()
  await page.goto('/#questions')
  await expect(page.getByLabel('What do you want to ask?')).toBeVisible()
  await expect(page.getByText('Is this normal?')).toHaveCount(0)

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Restore from a backup').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"nope"}') })
  await expect(page.getByText("isn't a First Light backup")).toBeVisible()
  await page.getByLabel('Restore from a backup').setInputFiles(path)
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Is this normal?' })).toBeVisible()
  await page.goto('/#record')
  await expect(page.getByRole('link', { name: /Vitamin K/ })).toContainText('Declined')
})

test('the pediatrician summary prints on one page with the record, follow-ups and open questions', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/#record')
  // A full record, written straight to storage to keep this quick.
  await page.evaluate(async () => {
    const at = '2026-06-01T10:00'
    const values = {
      birth: { at }, weight: { unit: 'lb', lb: '7', oz: '6' }, length: { unit: 'in', in: '20' }, head: { unit: 'cm', cm: '34.5' },
      gestation: { weeks: '39', days: '2' }, delivery: { choice: 'Unplanned C-section' }, 'delivery/note': { text: 'Blood loss of 900 mL. Stitches checked twice before discharge.' },
      apgar: { one: '8', five: '9' }, 'vitamin-k': { choice: 'given', at }, 'eye-ointment': { choice: 'given', at }, 'hepatitis-b': { choice: 'not-yet' },
      hearing: { choice: 'repeat' }, heart: { choice: 'passed' }, 'blood-screen': { choice: 'waiting' }, bilirubin: { mgdl: '7.2', at },
      'blood-type': { choice: 'O+' }, 'discharge-weight': { unit: 'lb', lb: '7', oz: '1' },
    }
    const db = await new Promise<IDBDatabase>((r) => { const q = indexedDB.open('first-light'); q.onsuccess = () => r(q.result) })
    const tx = db.transaction('items', 'readwrite')
    for (const [k, value] of Object.entries(values)) tx.objectStore('items').put({ id: `child-1/${k}`, value, updatedAt: 1 })
    for (let i = 1; i <= 8; i++) tx.objectStore('items').put({ id: `question/${i}`, value: { text: `Question ${i} that runs to a reasonable length for a tired parent?`, createdAt: i }, updatedAt: 1 })
    await new Promise((r) => (tx.oncomplete = r))
  })
  await page.reload()
  await page.getByRole('link', { name: 'Pediatrician summary' }).click()
  const paper = page.getByRole('article')
  await expect(paper).toContainText('7 lb 6 oz (3.35 kg)')
  await expect(paper).toContainText('Hearing screen: Needs a repeat')
  await expect(paper).toContainText('Question 8')
  await expect(paper).toHaveCSS('background-color', 'rgb(255, 255, 255)')

  const pdf = await page.pdf({ format: 'Letter', preferCSSPageSize: false })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
})
