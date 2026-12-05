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

// Figma round v140 (THU-903): a workout spans machines, ends as a whole, and shows on Today.
test.describe('a workout across machines', () => {
  const SHOULDER_PRESS = '/#/log/' + encodeURIComponent('https://pod.example/exercises/2')
  const logSet = async (page: Page, kg: string, reps: string) => {
    await page.getByLabel('Weight', { exact: true }).fill(kg)
    await page.getByLabel('Reps', { exact: true }).fill(reps)
    await page.getByRole('button', { name: 'Done, start rest' }).tap()
  }

  test('Switch machine lists what is next and what was done, and opens the one picked', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await logSet(page, '37.5', '12')
    await page.goto(SHOULDER_PRESS)
    await page.getByRole('button', { name: 'Switch machine' }).tap()
    const sheet = page.getByRole('dialog', { name: 'Switch machine' })
    await expect(sheet.getByText('Done in this workout')).toBeVisible()
    await expect(sheet.getByText('1 set · last 37.5 kg × 12')).toBeVisible()
    await expect(sheet.getByRole('link', { name: /Arm curl/ })).toBeVisible()
    await sheet.getByRole('link', { name: /Arm curl/ }).tap()
    await expect(page.getByRole('heading', { name: 'Arm curl' })).toBeVisible()
  })

  test('End workout shows what it came to, and Today shows it done', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await logSet(page, '40', '10')
    await page.goto(SHOULDER_PRESS)
    await logSet(page, '25', '8')
    await page.getByRole('button', { name: 'End workout' }).tap()
    await expect(page).toHaveURL(/#\/done\//)
    await expect(page.getByRole('heading', { name: /done$/ })).toBeVisible()
    await expect(page.getByText('2 machines, saved in your Hypersona')).toBeVisible()
    await expect(page.getByText('600')).toBeVisible() // 40 × 10 + 25 × 8 kg lifted
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await expect(page.getByText('2 sets on 2 machines')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continue workout' })).toHaveCount(0)
  })

  test('End workout from a machine opened by Continue does not start a new, empty workout', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await logSet(page, '40', '10')
    await page.getByRole('link', { name: 'Back to today' }).tap() // the machine page closes, and opens anew below
    await page.getByRole('button', { name: 'Continue workout' }).tap()
    await expect(page).toHaveURL(CHEST_PRESS)
    await page.getByRole('button', { name: 'End workout' }).tap()
    await expect(page).toHaveURL(/#\/done\//)
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Continue workout' })).toHaveCount(0)
    expect(await page.evaluate(() => (window as unknown as { pulse: { current: { value: unknown } } }).pulse.current.value)).toBeUndefined()
  })

  test('ending a workout with no set drops it and goes back to Today', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await page.getByRole('button', { name: 'End workout' }).tap()
    await expect(page).toHaveURL(/#\/today$/)
    await expect(page.getByRole('button', { name: 'Continue workout' })).toHaveCount(0)
  })
})

test.describe('one code on a machine with two exercises', () => {
  const CODE = 'http://s.technogym.com/sel/chest_press'
  const scan = async (page: Page) => {
    await page.goto('/#/scan')
    await page.getByRole('button', { name: 'Type a code' }).tap()
    await page.getByLabel("The code's text").fill(CODE)
    await page.getByRole('button', { name: 'Read', exact: true }).tap()
  }

  test('a scan asks which exercise, and another can be added to the code', async ({ page }) => {
    await page.goto('/#/today')
    await page.evaluate((code) => {
      const gym = (window as unknown as { pulse: import('../src/store').Gym }).pulse
      const chest = gym.exerciseRows.value.find((e) => e.data.name === 'Chest press')!
      gym.exercises.update(chest.key, { codes: [code] })
    }, CODE)
    await scan(page)
    // One exercise knows the code: it opens straight away, and it can learn a second one.
    await expect(page.getByRole('heading', { name: 'Chest press' })).toBeVisible()
    await page.getByRole('button', { name: 'It does another exercise too' }).tap()
    await expect(page.getByRole('heading', { name: 'Add an exercise to this code' })).toBeVisible()
    await page.getByLabel('Name of a new exercise').fill('Pectoral fly')
    await page.getByRole('button', { name: 'Add', exact: true }).tap()
    await expect(page.getByRole('heading', { name: 'Pectoral fly' })).toBeVisible()

    await scan(page)
    await expect(page.getByRole('heading', { name: 'Which exercise?' })).toBeVisible()
    await page.getByRole('button', { name: /Chest press/ }).tap()
    await expect(page).toHaveURL(CHEST_PRESS)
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
