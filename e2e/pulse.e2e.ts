import { expect, test, type Page } from '@playwright/test'
import type { Gym } from '../src/store'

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
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toContainText('1 set')
    await afterRefreshes(page)
    await page.getByRole('button', { name: 'Continue on Chest press' }).tap()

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
    await expect(page.getByText(/^Done ·/)).toBeVisible()
    await expect(page.getByText('2 machines, saved in your Hypersona')).toBeVisible()
    await expect(page.getByText('600')).toBeVisible() // 40 × 10 + 25 × 8 kg lifted
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await expect(page.getByRole('link', { name: /Done ·.*2 sets.*2 machines/ })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toHaveCount(0)
  })

  test('End workout from a machine opened by Continue does not start a new, empty workout', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await logSet(page, '40', '10')
    await page.getByRole('link', { name: 'Back to today' }).tap() // the machine page closes, and opens anew below
    await page.getByRole('button', { name: 'Continue on Chest press' }).tap()
    await expect(page).toHaveURL(CHEST_PRESS)
    await page.getByRole('button', { name: 'End workout' }).tap()
    await expect(page).toHaveURL(/#\/done\//)
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toHaveCount(0)
    expect(await page.evaluate(() => (window as unknown as { pulse: { current: { value: unknown } } }).pulse.current.value)).toBeUndefined()
  })

  test('ending a workout with no set drops it and goes back to Today', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await page.getByRole('button', { name: 'End workout' }).tap()
    await expect(page).toHaveURL(/#\/today$/)
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toHaveCount(0)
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

test.describe('planned, in progress and done (v141)', () => {
  // A Friday, the sample plan's Legs day, before the samples' 18:10 workouts.
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date('2026-12-04T17:30:00') }) })
  const today = (page: Page) => page.locator('.week .day.today')

  test('one state shows on Today, Plans and Progress as the workout goes from planned to done', async ({ page }) => {
    await page.goto('/#/today')
    await expect(page.getByText('Planned · Today')).toBeVisible()
    await expect(today(page)).toHaveAttribute('data-state', 'planned')

    await page.getByRole('button', { name: 'Start workout' }).tap()
    await expect(page.getByRole('heading', { name: 'Leg press' })).toBeVisible()
    await expect(page.getByText(/^In progress ·/)).toBeVisible()
    await page.getByLabel('Weight', { exact: true }).fill('110')
    await page.getByLabel('Reps', { exact: true }).fill('12')
    await page.getByRole('button', { name: 'Done, start rest' }).tap()

    await page.getByRole('link', { name: 'Back to today' }).tap()
    const live = page.getByRole('region', { name: 'Workout in progress' })
    await expect(live).toContainText('1 of 3 machines · 1 set')
    await expect(today(page)).toHaveAttribute('data-state', 'live')

    // The workout stays one tap away on every tab.
    await page.locator('.tabbar').getByRole('link', { name: 'Plans' }).tap()
    const bar = page.getByRole('link', { name: /Legs in progress/ })
    await expect(bar).toBeVisible()
    await expect(page.locator('.cell[data-state="live"]')).toHaveCount(1)
    await page.locator('.tabbar').getByRole('link', { name: 'Progress' }).tap()
    await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
    await expect(bar).toBeVisible()
    await bar.tap()
    await expect(page.getByRole('heading', { name: 'Leg press' })).toBeVisible()

    await page.getByRole('button', { name: 'End workout' }).tap()
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await expect(page.getByRole('link', { name: /Done ·.*Legs/ })).toBeVisible()
    await expect(page.getByText('Next up')).toBeVisible()
    await expect(page.getByText('Planned · Monday')).toBeVisible()
    await expect(today(page)).toHaveAttribute('data-state', 'done')
    await page.locator('.tabbar').getByRole('link', { name: 'Plans' }).tap()
    await expect(page.getByRole('link', { name: /in progress/ })).toHaveCount(0)
    await expect(page.locator('.cell[data-state="done"]')).toHaveCount(3) // the samples' Monday and Wednesday, and today's
  })

  test('a plan day that passed without a workout shows as missed', async ({ page }) => {
    await page.goto('/#/today')
    await page.evaluate(() => {
      const gym = (window as unknown as { pulse: { workoutRows: { value: { key: string, data: { startTime: string } }[] }, workouts: { remove(key: string): void } } }).pulse
      const wednesday = gym.workoutRows.value.find((w) => w.data.startTime.startsWith('2026-12-02'))
      if (wednesday) gym.workouts.remove(wednesday.key)
    })
    await expect(page.locator('.week .day').nth(2)).toHaveAttribute('data-state', 'missed')
    await page.locator('.tabbar').getByRole('link', { name: 'Plans' }).tap()
    await expect(page.getByText('Missed · Wednesday')).toBeVisible()
  })
})

test.describe('days, weeks, several workouts and editing sets (v142)', () => {
  // The same Friday: the samples hold a Monday and a Wednesday workout this week.
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date('2026-12-04T17:30:00') }) })
  async function set(page: Page, kg: string, reps: string) {
    await page.getByLabel('Weight', { exact: true }).fill(kg)
    await page.getByLabel('Reps', { exact: true }).fill(reps)
    await page.getByRole('button', { name: 'Done, start rest' }).tap()
    const skip = page.getByRole('button', { name: 'Skip' })
    if (await skip.count()) await skip.tap()
  }
  /** Logs a Legs workout and ends it, then starts Push A from Today with one set; it stays in progress. */
  async function twoWorkoutsToday(page: Page) {
    await page.goto('/#/today')
    await page.getByRole('button', { name: 'Start workout' }).tap()
    await expect(page.getByRole('heading', { name: 'Leg press' })).toBeVisible()
    await set(page, '110', '12')
    await set(page, '110', '10')
    await page.clock.fastForward('20:00')
    await page.getByRole('button', { name: 'End workout' }).tap()
    await page.getByRole('link', { name: 'Back to Today', exact: true }).tap()
    await page.getByRole('button', { name: 'Start it today' }).tap()
    await expect(page.getByRole('heading', { name: 'Chest press' })).toBeVisible()
    await set(page, '40', '10')
    await page.getByRole('link', { name: 'Back to today' }).tap()
  }

  test('arrows and a swipe move between weeks, and the label goes back to this week', async ({ page }) => {
    await page.goto('/#/today')
    const label = page.locator('.week-label')
    await expect(label).toHaveText('This week')
    await page.getByRole('button', { name: 'The week before' }).tap()
    await expect(label).toContainText('Last week')
    await expect(page.getByRole('button', { name: 'Show 2026-11-23' })).toBeVisible()
    await page.getByRole('button', { name: 'The week after' }).tap()
    await page.getByRole('button', { name: 'The week after' }).tap()
    await expect(label).toContainText('Next week')
    await label.tap()
    await expect(label).toHaveText('This week')
    // A swipe to the left shows the next week.
    await page.locator('.week-wrap').evaluate((el) => {
      const touch = (x: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })
      el.dispatchEvent(new TouchEvent('touchstart', { touches: [touch(300)], changedTouches: [touch(300)], bubbles: true }))
      el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [touch(120)], bubbles: true }))
    })
    await expect(label).toContainText('Next week')
  })

  test('a day picked in the strip shows its workout under the strip, and Resume reopens it', async ({ page }) => {
    await page.goto('/#/today')
    await page.getByRole('button', { name: 'Show 2026-11-30' }).tap()
    const day = page.getByRole('region', { name: /^Monday, 30 November/ })
    await expect(day).toBeVisible()
    await expect(day.getByText(/^Done ·/)).toBeVisible()
    await expect(day.getByRole('link', { name: 'See workout' })).toBeVisible()
    await day.getByRole('button', { name: 'Resume' }).tap()
    // Every machine of Monday's Push A has its sets, so Resume opens Scan for the next one.
    const scan = page.getByRole('dialog', { name: 'Scan a machine' })
    await expect(scan).toBeVisible()
    await scan.getByRole('button', { name: 'Close' }).tap()
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toContainText('Push A')
    await expect(page.locator('.week .day').first()).toHaveAttribute('data-state', 'live')
  })

  test('Resume while another workout runs asks, and finishes the running one first', async ({ page }) => {
    await twoWorkoutsToday(page)
    await page.getByRole('button', { name: 'Show 2026-11-30' }).tap()
    await page.getByRole('button', { name: 'Resume' }).tap()
    const ask = page.getByRole('dialog', { name: 'Resume workout' })
    await expect(ask).toContainText('Push A is in progress')
    await ask.getByRole('button', { name: /^Keep Push A going/ }).tap()
    await expect(ask).toBeHidden()
    await page.getByRole('button', { name: 'Resume' }).tap()
    await ask.getByRole('button', { name: /^Finish Push A and resume/ }).tap()
    await page.getByRole('dialog', { name: 'Scan a machine' }).getByRole('button', { name: 'Close' }).tap()
    await expect(page.locator('.week .day').first()).toHaveAttribute('data-state', 'live')
    await expect(page.locator('.week .day.today')).toHaveAttribute('data-state', 'done')
  })

  test('a set already done opens to edit its weight and reps, or to delete it', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await set(page, '40', '10')
    await set(page, '40', '9')
    await page.getByRole('button', { name: /^Edit set 2/ }).tap()
    const sheet = page.getByRole('dialog', { name: 'Edit set 2' })
    await sheet.getByLabel('Reps', { exact: true }).fill('11')
    await sheet.getByRole('button', { name: 'Save set' }).tap()
    await expect(page.getByRole('button', { name: 'Edit set 2, 40 kg × 11' })).toBeVisible()
    await page.getByRole('button', { name: /^Edit set 1/ }).tap()
    await page.getByRole('dialog', { name: 'Edit set 1' }).getByRole('button', { name: 'Delete this set' }).tap()
    await expect(page.getByRole('button', { name: /^Edit set/ })).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Edit set 1, 40 kg × 11' })).toBeVisible()
  })

  test('workouts of a day can be selected and merged into one', async ({ page }) => {
    await twoWorkoutsToday(page)
    await page.getByRole('button', { name: 'Select' }).tap()
    const merge = page.getByRole('button', { name: 'Merge', exact: true })
    const boxes = page.getByRole('checkbox')
    await expect(boxes).toHaveCount(2)
    await boxes.nth(0).tap()
    await expect(merge).toBeDisabled()
    await boxes.nth(1).tap()
    await merge.tap()
    const ask = page.getByRole('dialog', { name: 'Merge workouts' })
    await expect(ask).toContainText('Legs + Push A, with all 3 sets')
    await expect(ask).toContainText('It stays in progress.')
    await ask.getByRole('button', { name: 'Merge into one workout' }).tap()
    const live = page.getByRole('region', { name: 'Workout in progress' })
    await expect(live).toContainText('Legs + Push A')
    await expect(live).toContainText('3 sets')
    await expect(page.getByText('Earlier today')).toBeHidden()
  })

  test('a selected workout is deleted with its sets after asking', async ({ page }) => {
    await twoWorkoutsToday(page)
    await page.getByRole('button', { name: 'Select' }).tap()
    await page.getByRole('checkbox', { name: /^Select Legs/ }).tap()
    await page.getByRole('button', { name: 'Delete', exact: true }).tap()
    const ask = page.getByRole('dialog', { name: 'Delete workouts' })
    await expect(ask).toContainText('2 sets go with it')
    await ask.getByRole('button', { name: 'Keep it' }).tap()
    await page.getByRole('button', { name: 'Delete', exact: true }).tap()
    await ask.getByRole('button', { name: 'Delete workout' }).tap()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
    await expect(page.getByText('Earlier today')).toBeHidden()
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toContainText('Push A')
  })
})

// The Connect button says why connecting failed. The page adds a note only when it knows better: when it is offline.
test('a failed connect shows one reason, not two', async ({ page, context }) => {
  await page.route('https://app.hypersona.org/**', (route) => route.abort())
  await page.goto('/?signed-out')
  const connect = page.getByRole('button', { name: 'Connect with Hypersona' }).first()
  await connect.click()
  await expect(page.locator('hypersona-connect').first()).toContainText('did not answer')
  await expect(page.getByRole('status').filter({ hasText: /./ })).toHaveCount(0)
  await context.setOffline(true)
  await connect.click()
  await expect(page.getByText('You’re offline. Connect again when you’re back online.')).toBeVisible()
  await expect(page.locator('hypersona-connect').first()).not.toContainText('did not answer')
})

// A wide window shows side by side what a phone shows below each other.
test.describe('on a wide window', () => {
  test.use({ viewport: { width: 1440, height: 960 }, isMobile: false, hasTouch: false })

  test('Today puts the machines beside the workout, and shows how they went last time', async ({ page }) => {
    await page.goto('/#/today')
    const machines = page.getByRole('heading', { name: /machines$/ })
    const card = page.locator('.planned-card')
    await expect(machines).toBeVisible()
    const [left, right] = [await card.boundingBox(), await machines.boundingBox()]
    expect(right!.x).toBeGreaterThan(left!.x + left!.width)

    const last = page.getByRole('region', { name: 'Last time' })
    const first = last.getByRole('link').first()
    await expect(first).toContainText(/kg × \d+/)
    await first.click()
    await expect(page).toHaveURL(/#\/progress\//)
  })

  test('the workout under way is not its own last time', async ({ page }) => {
    await page.goto(CHEST_PRESS)
    await page.getByLabel('Weight', { exact: true }).fill('99')
    await page.getByLabel('Reps', { exact: true }).fill('7')
    await page.getByRole('button', { name: 'Done, start rest' }).click()
    await expect(page.getByText('99 kg × 7')).toBeVisible()
    await page.goto('/#/today')
    await expect(page.getByRole('region', { name: 'Workout in progress' })).toBeVisible()
    await expect(page.getByText('99 kg × 7')).toHaveCount(0)
  })

  test('Plans shows every day open side by side, and folds them when the window gets narrow', async ({ page }) => {
    await page.goto('/#/plans')
    const days = ['Push A', 'Pull A', 'Legs'].map((name) => page.getByRole('region', { name }))
    for (const day of days) await expect(day.getByRole('link').first()).toBeVisible()
    const boxes = await Promise.all(days.map((day) => day.boundingBox()))
    expect(new Set(boxes.map((box) => box!.y)).size).toBe(1)
    await expect(page.getByRole('link', { name: /Leg curl/ })).toHaveCount(1)

    await page.setViewportSize({ width: 900, height: 900 })
    await expect(page.getByRole('button', { name: /Legs/ })).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: /Leg curl/ })).toHaveCount(0)
  })

  test('no page is wider than the window', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 900 })
    for (const path of ['today', 'plans', 'machines', 'you']) {
      await page.goto(`/#/${path}`)
      await expect(page.locator('main h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    }
  })
})

test('a phone shows no last time on Today', async ({ page }) => {
  await page.goto('/#/today')
  await expect(page.getByRole('heading', { name: /machines$/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Last time' })).toHaveCount(0)
})

test.describe('measurements (THU-1274)', () => {
  test('a new weight is saved in kilograms, as a measurement of its own', async ({ page }) => {
    await page.goto('/#/you')
    const weight = page.getByLabel('Body weight in kg')
    await expect(weight).toHaveValue('78')
    await page.getByRole('button', { name: '+1' }).first().tap()
    await page.getByRole('button', { name: 'Save' }).tap()
    await page.goto('/#/today')
    await expect.poll(() => page.evaluate(() => (window as unknown as { pulse: Gym }).pulse.measurementRows.value
      .filter((m) => m.data.kind === 'BodyWeight').map((m) => m.data.value))).toEqual([78, 79])
  })

  const measured = (page: Page) => page.evaluate(() => (window as unknown as { pulse: Gym }).pulse.measurementRows.value
    .map((m) => [m.data.kind, m.data.value]))

  test('a weight and height nobody entered are not shown and not saved', async ({ page }) => {
    await page.goto('/?empty#/you')
    const weight = page.getByLabel('Body weight in kg')
    const height = page.getByLabel('Height in cm')
    await expect(weight).toHaveValue('')
    await expect(height).toHaveValue('')
    await expect(page.getByText('No weight saved yet')).toBeVisible()
    await page.getByLabel('Year you were born').fill('1990')
    await page.getByRole('button', { name: 'Save' }).tap()
    await expect(page).toHaveURL(/#\/today$/)
    expect(await measured(page)).toEqual([])

    await page.evaluate(() => { location.hash = '#/you' })
    await expect(page.getByLabel('Year you were born')).toHaveValue('1990')
    await height.fill('180')
    await height.blur()
    await height.fill('') // thought better of it
    await height.blur()
    await weight.fill('81,5')
    await weight.blur()
    await page.getByRole('button', { name: 'Save' }).tap()
    await expect(page).toHaveURL(/#\/today$/)
    expect(await measured(page)).toEqual([['BodyWeight', 81.5]])
  })

  test('a stored weight that is only looked at is not saved again', async ({ page }) => {
    await page.goto('/#/you')
    const weight = page.getByLabel('Body weight in kg')
    await expect(weight).toHaveValue('78')
    await weight.fill('')
    await weight.blur()
    await expect(weight).toHaveValue('78')
    await page.getByRole('button', { name: 'Save' }).tap()
    await expect(page).toHaveURL(/#\/today$/)
    expect(await measured(page)).toEqual([['BodyWeight', 78], ['BodyHeight', 182]])
  })

  for (const width of [0, 1280]) {
    test(`a weight from before still counts, and a new one waits until it is allowed, ${width ? 'on a wide window' : 'on a phone'}`, async ({ page }) => {
      if (width) await page.setViewportSize({ width, height: 800 })
      await page.goto('/?ask#/you')
      const weight = page.getByLabel('Body weight in kg')
      await expect(weight).toHaveValue('78') // 172 lb
      await expect(weight).toBeDisabled()
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await expect(page.getByRole('alert')).toContainText('Try again when you’re online')
      await expect(page.getByLabel('Year you were born')).toBeEnabled()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    })
  }
})
