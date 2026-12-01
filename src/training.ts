// Where the plan, the history and the curves meet: what an exercise asks of you today.
import type { Row } from '@hypersona-org/sdk/sync'
import { DEFAULT_INCREMENT, nextTarget, topSet, type Prescription, type Session, type Target } from './curves'
import { planWeek, type Exercise, type Gym, type PlannedExercise, type PlanDay } from './store'

/** The exercise's place in the active plan, and the day it is on. */
export function plannedFor(gym: Gym, row: Row<Exercise>): { planned: PlannedExercise, day: PlanDay } | undefined {
  const refs = [row.key, row.resource]
  for (const day of gym.activePlan.value?.data.days ?? []) {
    const planned = day.exercises?.find((e) => refs.includes(e.exercise))
    if (planned) return { planned, day }
  }
  return undefined
}

/** The prescription for an exercise: from the plan, or a plain double progression of 3 × 8–12 when it has none. */
export function prescription(gym: Gym, row: Row<Exercise>): Prescription {
  const p = plannedFor(gym, row)?.planned
  const increment = p?.increment ?? row.data.increment ?? DEFAULT_INCREMENT
  if (!p) return { sets: 3, repsMin: 8, repsMax: 12, increment, curve: 'DoubleProgression' }
  return { sets: p.sets, repsMin: p.repsMin, repsMax: p.repsMax, weight: p.weight, increment, percent: p.percent, curve: p.curve }
}

/** Today's target for an exercise, from sessions before today's workout. */
export function targetFor(gym: Gym, row: Row<Exercise>, before?: string): Target {
  const history = gym.sessions(row).filter((s) => before === undefined || s.date < before)
  return nextTarget(prescription(gym, row), history, planWeek(gym.activePlan.value?.data))
}

/** "3 × 10–15" */
export function scheme(p: { sets: number, repsMin: number, repsMax?: number }): string {
  return `${p.sets} × ${p.repsMax && p.repsMax !== p.repsMin ? `${p.repsMin}–${p.repsMax}` : p.repsMin}`
}

export function machineLabel(e: Exercise): string {
  return [e.brand, e.line].filter(Boolean).join(' ') || 'Free exercise'
}

export const curveName: Record<string, string> = {
  DoubleProgression: 'double progression', Linear: 'linear', Wave: 'wave', Percent: 'percent',
}

/** The last session's best set, as "25 kg × 12". */
export function lastBest(sessions: Session[]): string | undefined {
  const last = sessions.at(-1)
  const top = last && topSet(last)
  return top ? `${top.weight ?? 0} kg × ${top.reps}` : undefined
}

export function minutes(from: string, to = new Date().toISOString()): string {
  const m = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60_000))
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

/** Starts a workout now, for a plan day or free. */
export function startWorkout(gym: Gym, day?: PlanDay): string {
  const plan = gym.activePlan.value
  const row = gym.workouts.insert({
    name: day?.name ?? 'Workout',
    startTime: new Date().toISOString(),
    ...(day ? { day: day.name } : {}),
    ...(day && plan ? { plan: gym.ref(plan) } : {}),
    sets: [],
  })
  return row.key
}
