// The browser tests' stand-in for Hypersona: the real store with each kind kept in memory instead of synced. Vite
// swaps it in for src/store.ts when PULSE_E2E is set (vite.config.ts); the built app never contains it.
//
// Like the real sync, it hands the views fresh copies of every row a few times a second, as status changes and
// server echoes do, so a view that resets what the person typed on every refresh fails here as it did on a phone.
import type { Row, Synced } from '@hypersona-org/sdk/sync'
import { shallowRef } from 'vue'
import type { BodyMeasurement } from '../src/kinds/BodyMeasurement'
import { addSamples } from '../src/samples'
import { gymOf, type Access, type Gym, type Measurement } from '../src/store'

export * from '../src/store'

function memory<T>(name: string): Synced<T> {
  const rows = new Map<string, Row<T>>()
  const listeners = new Set<() => void>()
  let n = 0
  const changed = () => listeners.forEach((cb) => cb())
  const copy = (r: Row<T>): Row<T> => ({ ...r, data: structuredClone(r.data) })
  setInterval(changed, 200)
  const synced = {
    rows: {
      get toArray() { return [...rows.values()].map(copy) },
      get: (key: string) => { const r = rows.get(key); return r && copy(r) },
      subscribeChanges: (cb: () => void) => { listeners.add(cb); return { unsubscribe: () => listeners.delete(cb) } },
    },
    ready: Promise.resolve(),
    fresh: true,
    live: true,
    insert(data: T) {
      const key = `https://pod.example/${name}/${++n}`
      const row = { key, resource: key, data: structuredClone(data) } as Row<T>
      rows.set(key, row)
      changed() // at once, as the real sync does: the views have moved on before insert() returns
      return copy(row)
    },
    update(key: string, patch: Record<string, unknown>) {
      const row = rows.get(key)
      if (!row) return
      const data = { ...row.data } as Record<string, unknown>
      for (const [k, v] of Object.entries(patch)) if (v === undefined) delete data[k]; else data[k] = structuredClone(v)
      rows.set(key, { ...row, data: data as T })
      queueMicrotask(changed)
    },
    remove(key: string) { rows.delete(key); queueMicrotask(changed) },
    batch(change: () => void) { change() },
    currentKey: (key: string) => key,
    pending: () => 0,
    onStatus: (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb) },
    retryNow() {},
    flush: () => Promise.resolve(),
    disconnect: () => Promise.resolve(),
  }
  return synced as unknown as Synced<T>
}

/** `?empty` opens without the samples, `?signed-out` as someone who has not connected yet, `?ask` as
 * someone who saved a weight before and has not allowed measurements since. */
export async function open(): Promise<Gym | undefined> {
  if (new URLSearchParams(location.search).has('signed-out')) return undefined
  const ask = new URLSearchParams(location.search).has('ask')
  const earlierMeasurements = memory<BodyMeasurement>('body')
  if (ask) earlierMeasurements.insert({ code: 'BodyWeight', value: 172, unit: '[lb_av]', effective: '2026-11-02T08:00:00Z' })
  const gym = gymOf('Sam', {
    exercises: memory('exercises'), workouts: memory('workouts'), plans: memory('plans'),
    measurements: {
      access: shallowRef<Access>(ask ? 'ask' : 'given'),
      synced: shallowRef(ask ? undefined : memory<Measurement>('measurements')),
      ready: Promise.resolve(),
      ask: () => Promise.reject(new Error('away')),
      disconnect: () => Promise.resolve(),
    },
    earlierMeasurements, athletes: memory('athletes'),
  }, () => undefined)
  if (!new URLSearchParams(location.search).has('empty')) await addSamples(gym)
  ;(window as unknown as { pulse: Gym }).pulse = gym // for tests that arrange data
  return gym
}
