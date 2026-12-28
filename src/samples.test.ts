import { expect, it, vi } from 'vitest'
import { addSamples } from './samples'
import type { Gym } from './store'

// store.ts opens a sign-in session when it loads, which needs a browser; the samples use only its Monday.
vi.mock('./store', () => ({ monday: () => new Date('2026-12-28T00:00:00') }))

it('adds a made-up weight and height, and a plan and sets that point at the exercises by their address', async () => {
  const added: Record<string, object[]> = { exercises: [], plans: [], workouts: [], athletes: [] }
  const kept = (kind: string) => ({
    insert: (data: object) => ({ key: `${kind}/${added[kind].push(data)}`, data }),
    rows: { get: (key: string) => ({ resource: `https://pod.example/${key}` }) },
    flush: () => Promise.resolve(),
  })
  const measured: [string, number][] = []
  await addSamples({
    exercises: kept('exercises'), plans: kept('plans'), workouts: kept('workouts'), athletes: kept('athletes'),
    athlete: { value: undefined },
    measure: (kind: string, value: number) => { measured.push([kind, value]) },
  } as unknown as Gym)

  expect(measured).toEqual([['BodyWeight', 78], ['BodyHeight', 182]])
  expect(added.exercises).toHaveLength(10)
  expect(added.athletes).toHaveLength(1)
  const [plan] = added.plans as { days: { exercises: { exercise: string }[] }[] }[]
  const [workout] = added.workouts as { sets: { exercise: string }[] }[]
  for (const { exercise } of [...plan.days.flatMap((day) => day.exercises), ...workout.sets]) {
    expect(exercise).toMatch(/^https:\/\/pod\.example\/exercises\/\d+$/)
  }
})
