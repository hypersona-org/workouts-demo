import { afterEach, expect, test, vi } from 'vitest'
import { effectScope } from 'vue'
import { WIDE, useWide } from './wide'

afterEach(() => vi.unstubAllGlobals())

test('follows the window as it gets wide and narrow, until the page closes', () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  const matchMedia = vi.fn(() => media)
  vi.stubGlobal('matchMedia', matchMedia)
  const resize = (matches: boolean) => { media.matches = matches; media.dispatchEvent(new Event('change')) }

  const scope = effectScope()
  const wide = scope.run(useWide)!
  expect(matchMedia).toHaveBeenCalledWith(WIDE)
  expect(wide.value).toBe(false)
  resize(true)
  expect(wide.value).toBe(true)
  scope.stop()
  resize(false)
  expect(wide.value).toBe(true)
})
