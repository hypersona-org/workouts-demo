// Synthetic sample data for an empty Pulse, so a first look has a plan and a few weeks of curves. No real person's
// workouts are in it.
import type { Row } from '@hypersona-org/sdk/sync'
import { nextTarget, type Curve, type Session } from './curves'
import { monday, type Exercise, type Gym, type PlannedExercise } from './store'

interface Sample { exercise: Exercise, start: number, repsMin: number, repsMax: number, curve: Curve, increment?: number }

const S = (name: string, brand: string | undefined, line: string | undefined, muscles: string[], start: number, repsMin: number, repsMax: number, curve: Curve = 'DoubleProgression', codes?: string[], increment = 2.5): Sample => ({
  exercise: { name, ...(brand ? { brand } : {}), ...(line ? { line } : {}), muscles, unit: 'kg', increment, ...(codes ? { codes } : {}), dateCreated: new Date().toISOString() },
  start, repsMin, repsMax, curve, increment,
})

const DAYS: { name: string, weekdays: number[], items: Sample[] }[] = [
  { name: 'Push A', weekdays: [1], items: [
    S('Chest press', 'Technogym', 'Selection', ['Chest', 'Triceps'], 35, 8, 12),
    S('Shoulder press', 'Technogym', 'Selection', ['Shoulders'], 22.5, 8, 12),
    S('Arm curl', 'Technogym', 'Selection', ['Biceps'], 20, 10, 15, 'DoubleProgression', ['http://s.technogym.com/sel/arm_curl']),
    S('Triceps extension', 'Precor', 'Resolute', ['Triceps'], 25, 10, 15, 'Linear'),
  ] },
  { name: 'Pull A', weekdays: [3], items: [
    S('Lat pulldown', 'Hammer Strength', undefined, ['Back', 'Biceps'], 45, 8, 12),
    S('Low row', 'Technogym', 'Selection', ['Back'], 40, 8, 12),
    S('Rear delt', 'Life Fitness', 'Insignia', ['Shoulders'], 15, 12, 15),
  ] },
  { name: 'Legs', weekdays: [5], items: [
    S('Leg press', 'Life Fitness', 'Insignia', ['Legs'], 90, 10, 12, 'Wave', undefined, 5),
    S('Leg extension', 'Technogym', 'Selection', ['Legs'], 35, 10, 15),
    S('Leg curl', 'Technogym', 'Selection', ['Legs'], 30, 10, 15),
  ] },
]

/** Reps a sample session reaches: a little short of the target now and then, as people are. */
function reached(target: number, set: number, session: number): number {
  return Math.max(1, target + (set === 2 && session % 3 === 2 ? -1 : 0))
}

/** Adds the sample exercises, a push, pull, legs plan that started two weeks ago, and eight weeks of workouts. */
export async function addSamples(gym: Gym): Promise<void> {
  const rows = new Map<string, Row<Exercise>>()
  for (const day of DAYS) for (const item of day.items) rows.set(item.exercise.name, gym.exercises.insert(item.exercise))
  // Workouts and the plan point at each exercise by its address, so wait until the exercises are stored when online.
  if (navigator.onLine) await gym.exercises.flush().catch(() => undefined)
  const ref = (name: string) => {
    const row = rows.get(name)!
    return gym.exercises.rows.get(row.key)?.resource ?? row.key
  }

  const thisMonday = monday(new Date())
  const planStart = new Date(thisMonday)
  planStart.setDate(planStart.getDate() - 14)
  const planned = (items: Sample[]): PlannedExercise[] => items.map((s, i) => ({
    exercise: ref(s.exercise.name), name: s.exercise.name, position: i + 1, sets: 3, repsMin: s.repsMin, repsMax: s.repsMax,
    weight: s.start, increment: s.increment, curve: s.curve, restSeconds: 90,
  }))
  // A made-up person's body details, so About you and first weights have something to show.
  gym.measurements.insert({ code: 'BodyWeight', value: 78, unit: 'kg', effective: new Date().toISOString() })
  gym.measurements.insert({ code: 'BodyHeight', value: 182, unit: 'cm', effective: new Date().toISOString() })
  if (!gym.athlete.value) gym.athletes.insert({ birthDate: '1985-01-01', gender: 'Male', experience: 'UnderAYear' })
  gym.plans.insert({
    name: 'Push, pull, legs', startDate: planStart.toISOString(), weeks: 8, active: true, dateCreated: new Date().toISOString(),
    days: DAYS.map((d, i) => ({ name: d.name, position: i + 1, weekdays: d.weekdays, exercises: planned(d.items) })),
  })

  // Eight weeks back, each day's exercises follow their curve from the start weight, as the app would have told them.
  const history = new Map<string, Session[]>()
  const now = Date.now()
  for (let week = 8; week >= 0; week--) {
    for (const day of DAYS) {
      const date = new Date(thisMonday)
      date.setDate(date.getDate() - week * 7 + (day.weekdays[0] - 1))
      date.setHours(18, 10, 0, 0)
      if (date.getTime() > now) continue
      let position = 0
      let minute = 0
      const sets = day.items.flatMap((s) => {
        const p = { sets: 3, repsMin: s.repsMin, repsMax: s.repsMax, weight: s.start, increment: s.increment, curve: s.curve }
        const past = history.get(s.exercise.name) ?? []
        const target = nextTarget(p, past, 8 - week)
        const done = [0, 1, 2].map((i) => ({ reps: Math.min(s.repsMax, reached(target.reps, i, 8 - week)), weight: target.weight }))
        history.set(s.exercise.name, [...past, { date: date.toISOString(), sets: done }])
        return done.map((d) => {
          minute += 3
          return { exercise: ref(s.exercise.name), name: s.exercise.name, position: ++position, reps: d.reps, weight: d.weight, unit: 'kg', endTime: new Date(date.getTime() + minute * 60_000).toISOString() }
        })
      })
      gym.workouts.insert({ name: day.name, day: day.name, startTime: date.toISOString(), endTime: new Date(date.getTime() + (minute + 5) * 60_000).toISOString(), sets })
    }
  }
}
