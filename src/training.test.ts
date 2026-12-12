import type { Row } from '@hypersona-org/sdk/sync'
import { describe, expect, it, vi } from 'vitest'
import type { Gym, Workout } from './store'
import { mergeWorkouts } from './training'

// store.ts opens a sign-in session when it loads, which needs a browser; mergeWorkouts uses none of it.
vi.mock('./store', () => ({ planWeek: () => [] }))

// Only the parts of a Gym that mergeWorkouts reads and writes.
function gymWith(workouts: Row<Workout>[]) {
  const updates: [string, Partial<Workout>][] = []
  const removed: string[] = []
  const gym = {
    workoutRows: { value: workouts },
    workouts: { update: (key: string, change: Partial<Workout>) => updates.push([key, change]), remove: (key: string) => removed.push(key) },
  } as unknown as Gym
  return { gym, updates, removed }
}

const row = (key: string, data: Partial<Workout>) => ({ key, data: { startTime: '2026-12-01T08:00:00Z', ...data } }) as unknown as Row<Workout>

describe('merging workouts', () => {
  it('keeps the earliest workout, ends it at the latest end, and removes the others', () => {
    const { gym, updates, removed } = gymWith([
      row('b', { startTime: '2026-12-01T09:00:00Z', endTime: '2026-12-01T09:30:00Z', name: 'Legs' }),
      row('a', { startTime: '2026-12-01T08:00:00Z', endTime: '2026-12-01T10:15:00Z', name: 'Push' }),
      row('c', { startTime: '2026-12-01T08:30:00Z', endTime: '2026-12-01T08:45:00Z', name: 'Legs' }),
    ])
    expect(mergeWorkouts(gym, ['a', 'b', 'c'])).toBe('a')
    expect(updates).toEqual([['a', { sets: [], endTime: '2026-12-01T10:15:00Z', name: 'Push + Legs' }]])
    expect(removed).toEqual(['c', 'b'])
  })

  it('leaves the merged workout open while one of them is still running', () => {
    const { gym, updates } = gymWith([
      row('a', { endTime: '2026-12-01T08:40:00Z' }),
      row('b', { startTime: '2026-12-01T09:00:00Z' }),
    ])
    mergeWorkouts(gym, ['a', 'b'])
    expect(updates[0]?.[1].endTime).toBeUndefined()
  })

  it('changes nothing for a single workout', () => {
    const { gym, updates, removed } = gymWith([row('a', {})])
    expect(mergeWorkouts(gym, ['a'])).toBe('a')
    expect(updates).toEqual([])
    expect(removed).toEqual([])
  })
})
