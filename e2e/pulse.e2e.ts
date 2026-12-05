import { expect, test, type Page } from '@playwright/test'

// The sample data's first exercise; the memory store numbers rows in the order they are added.
const CHEST_PRESS = '/#/log/' + encodeURIComponent('https://pod.example/exercises/1')

/** Waits through a few of the store's refreshes, which hand the views fresh copies of every row. */
const afterRefreshes = (page: Page) => page.waitForTimeout(900)

test.describe('logging a set on a phone', () => {
  test('a typed weight and reps stay while the data refreshes, and are what the set saves', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await expect(page.getByRole('heading', { name: 'Chest press' })).toBeVisible()
    const weight = page.getByLabel('Weight', { exact: true })
    const reps = page.getByLabel('Reps', { exact: true })

    await weight.tap()
    await weight.fill('42,5')
    await reps.tap()
    await reps.fill('7')
    await afterRefreshes(page)
    await expect(weight).toHaveValue('42,5')
    await expect(reps).toHaveValue('7')

    await page.getByRole('button', { name: 'Done, start rest' }).tap()
    await expect(page.getByText('42.5 kg × 7')).toBeVisible()
    // The next set starts from the one just done.
    await expect(weight).toHaveValue('42.5')
    await expect(reps).toHaveValue('7')
  })

  test('the step buttons change the value, and a quick second tap counts too', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    const reps = page.getByLabel('Reps', { exact: true })
    await expect(reps).not.toHaveValue('')
    const before = Number(await reps.inputValue())
    const plus = page.getByRole('button', { name: '+1', exact: true })
    await plus.tap()
    await plus.tap()
    await afterRefreshes(page)
    await expect(reps).toHaveValue(String(before + 2))
  })

  test('a half-typed number stays on screen and keeps Done off until it is a number', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    const weight = page.getByLabel('Weight', { exact: true })
    await weight.fill('')
    await afterRefreshes(page)
    await expect(weight).toHaveValue('')
    await expect(page.getByRole('button', { name: 'Done, start rest' })).toBeDisabled()
    await weight.fill('40')
    await expect(page.getByRole('button', { name: 'Done, start rest' })).toBeEnabled()
  })
})

test.describe('leaving a workout and coming back', () => {
  test('back to Today and Continue workout opens the same machine, with its sets and typed values', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    const weight = page.getByLabel('Weight', { exact: true })
    const reps = page.getByLabel('Reps', { exact: true })
    await weight.fill('40')
    await reps.fill('9')
    await page.getByRole('button', { name: 'Done, start rest' }).tap()
    await expect(page.getByText('40 kg × 9')).toBeVisible()
    await weight.fill('42,5')

    await page.getByRole('link', { name: 'Back to today' }).tap()
    await expect(page.getByRole('heading', { name: '1 set done' })).toBeVisible()
    await afterRefreshes(page)
    await page.getByRole('button', { name: 'Continue workout' }).tap()

    await expect(page).toHaveURL(CHEST_PRESS)
    await expect(page.getByText('40 kg × 9')).toBeVisible()
    await expect(weight).toHaveValue('42,5')
    await expect(reps).toHaveValue('9')
  })
})

test.describe('double tap on a phone', () => {
  test('taps never wait for or start a double-tap zoom, and pinch zoom stays allowed', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await expect(page.getByRole('heading', { name: 'Chest press' })).toBeVisible()
    const touchAction = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).touchAction)
    for (const selector of ['html', 'body', 'main', 'h1', 'p', 'button', 'input', 'a']) {
      expect(await touchAction(selector), selector).toBe('manipulation')
    }
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(viewport).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\D|$)/)
  })
})
