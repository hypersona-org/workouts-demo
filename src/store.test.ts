import { beforeEach, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import { LwsError, type Client } from '@hypersona-org/sdk'
import type { Row, Synced } from '@hypersona-org/sdk/sync'
import type { Measurement } from './kinds/Measurement'

// store.ts opens a sign-in session when it loads and listens for the network, which needs a little of a browser.
const { opened, kept, online } = vi.hoisted(() => {
  const kept = new Map<string, string>()
  const online: (() => void)[] = []
  Object.assign(globalThis, {
    location: { origin: 'https://pulse.example', href: 'https://pulse.example/' },
    localStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => { kept.set(key, value) },
      removeItem: (key: string) => { kept.delete(key) },
    },
    addEventListener: (_: string, back: () => void) => { online.push(back) },
  })
  return { opened: [] as unknown[], kept, online }
})
vi.mock('@hypersona-org/sdk/sync', () => ({
  openSync: () => { const next = memory(); opened.push(next); return next.synced },
}))
const { gymOf, openMeasurements } = await import('./store')

function memory<T>() {
  const saved: T[] = []
  const disconnect = vi.fn(() => { saved.length = 0; return Promise.resolve() })
  const synced = {
    rows: { get toArray() { return saved.map((data, i) => ({ key: `${i}`, resource: `${i}`, data }) as Row<T>) }, subscribeChanges: () => undefined },
    ready: Promise.resolve(), insert: (data: T) => { saved.push(data) }, pending: () => 0,
    onStatus: () => () => undefined, retryNow: () => undefined, disconnect,
  }
  return { saved, disconnect, synced: synced as unknown as Synced<T> }
}
const gymWith = (measurements: Parameters<typeof gymOf>[1]['measurements']) => gymOf('Sam', {
  exercises: memory().synced as never, workouts: memory().synced as never, plans: memory().synced as never,
  athletes: memory().synced as never, earlierMeasurements: memory().synced as never, measurements,
}, () => undefined)

beforeEach(() => { opened.length = 0; online.length = 0; kept.clear() })

it('saves no measurement once the person turned them off, also while the collection is still open', () => {
  const open = memory<Measurement>()
  const access = shallowRef<'given' | 'ask' | 'unknown'>('given')
  const gym = gymWith({ access, synced: shallowRef(open.synced), ready: Promise.resolve(), ask: () => Promise.resolve(), disconnect: () => Promise.resolve() })
  gym.measure('BodyWeight', 78)
  expect(open.saved).toHaveLength(1)
  access.value = 'ask'
  gym.measure('BodyWeight', 80)
  expect(open.saved).toHaveLength(1)
})

it('clears the copy on the device when Hypersona stops giving measurements, and opens a new one when it gives them again', async () => {
  let given = true
  const client = {
    base: 'https://pod.example', persona: 'p',
    lws: {
      storage: () => Promise.resolve({ search: 'https://pod.example/search' }),
      search: () => (given ? Promise.resolve({}) : Promise.reject(new LwsError({ status: 404 }))),
    },
  } as unknown as Client
  const measurements = openMeasurements(client, 'https://pod.example/p/p/storage', () => undefined)
  await vi.waitFor(() => expect(measurements.synced.value).toBeDefined())
  const gym = gymWith(measurements)
  gym.measure('BodyWeight', 78)
  const [first] = opened as ReturnType<typeof memory>[]
  online.forEach((back) => back())
  await vi.waitFor(() => expect(gym.measurementRows.value).toHaveLength(1))

  given = false
  online.forEach((back) => back())
  await vi.waitFor(() => expect(measurements.access.value).toBe('ask'))
  await nextTick()
  expect(first.disconnect).toHaveBeenCalledOnce()
  expect(kept.size).toBe(0)
  expect(gym.measurementRows.value).toEqual([])

  given = true
  online.forEach((back) => back())
  await vi.waitFor(() => expect(measurements.synced.value).toBeDefined())
  expect(opened).toHaveLength(2)
  gym.measure('BodyWeight', 80)
  expect((opened[1] as ReturnType<typeof memory>).saved).toHaveLength(1)
})
