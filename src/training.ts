// Where the plan, the history and the curves meet: what an exercise asks of you today.
import type { Row } from '@hypersona-org/sdk/sync'
import { DEFAULT_INCREMENT, nextTarget, topSet, type Prescription, type Session, type Target } from './curves'
import { age, experienceText, startWeight, type Body } from './start'
import { planWeek, type Exercise, type Gym, type PlannedExercise, type PlanDay, type Workout, type WorkoutSet } from './store'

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
  const p = prescription(gym, row)
  const body = history.length === 0 && p.weight === undefined ? bodyOf(gym) : undefined
  if (body) {
    // No sets and no start weight in the plan: start from the body, at the top of the rep range so it is light.
    const start = startWeight(row.data.name, body, p.increment ?? 2.5)
    const reps = p.repsMax ?? p.repsMin
    return {
      weight: start.weight, reps,
      reason: `First time here: ${start.weight} kg for ${reps}, about ${start.ratio} × your body weight ${experienceText[body.experience ?? 'New']}. Two or three reps should be left.`,
      basis: 'Based on your data',
    }
  }
  return nextTarget(p, history, planWeek(gym.activePlan.value?.data))
}

/** What Pulse knows of the person's body, or undefined without a body weight. */
export function bodyOf(gym: Gym): Body | undefined {
  const w = gym.latest('BodyWeight')
  if (!w) return undefined
  const a = gym.athlete.value?.data
  const kg = w.data.unit === '[lb_av]' ? w.data.value * 0.45359237 : w.data.value
  return { weight: Math.round(kg * 10) / 10, sex: a?.gender, experience: a?.experience, age: age(a?.birthDate) }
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

/**
 * The machine the person is on in the workout under way, and what the pickers held there, kept on this device so that
 * leaving the page (back, another tab, a reload) and coming back to the workout returns to the same machine and values.
 * The workout is named by its start time, which stays the same when the server gives the row its address.
 */
export interface OnMachine { workout: string, exercise: string, sets: number, kg?: string, reps?: string }
const ON_MACHINE = 'pulse.on-machine'

export function onMachine(workoutStart: string | undefined): OnMachine | undefined {
  if (!workoutStart) return undefined
  try {
    const saved = JSON.parse(localStorage.getItem(ON_MACHINE) ?? 'null') as OnMachine | null
    return saved?.workout === workoutStart ? saved : undefined
  } catch { return undefined }
}

export function keepOnMachine(value: OnMachine): void {
  try { localStorage.setItem(ON_MACHINE, JSON.stringify(value)) } catch { /* private mode: only this visit remembers */ }
}

export interface WorkoutSummary {
  minutes: string
  sets: number
  /** Weight times reps over every set, in kg. */
  lifted: number
  machines: { name: string, key?: string, sets: WorkoutSet[] }[]
}

/** What a workout came to: its time, sets, load lifted and the machines in the order they were first used. */
export function summary(gym: Gym, w: Workout): WorkoutSummary {
  const sets = [...(w.sets ?? [])].sort((a, b) => a.position - b.position)
  const machines = new Map<string, { name: string, key?: string, sets: WorkoutSet[] }>()
  for (const s of sets) {
    const row = gym.exercise(s.exercise)
    const id = row?.key ?? s.exercise
    if (!machines.has(id)) machines.set(id, { name: row?.data.name ?? s.name ?? 'Exercise', key: row?.key, sets: [] })
    machines.get(id)!.sets.push(s)
  }
  return {
    minutes: minutes(w.startTime, w.endTime),
    sets: sets.length,
    lifted: Math.round(sets.reduce((n, s) => n + (s.weight ?? 0) * s.reps, 0)),
    machines: [...machines.values()],
  }
}

/** Ends the workout under way and answers where to go: its summary, or Today when no set was done (it is dropped). */
export function endWorkout(gym: Gym, key: string, w: Workout): string {
  if (!(w.sets ?? []).length) { gym.workouts.remove(key); return '#/today' }
  gym.workouts.update(key, { endTime: new Date().toISOString() })
  return `#/done/${encodeURIComponent(key)}`
}

/** Where "Continue" goes in the workout under way: the machine the person was on, else the first planned machine
 * without sets, else Scan. */
export function resumeHash(gym: Gym, day?: PlanDay, w: Workout | undefined = gym.current.value?.data): string {
  const on = onMachine(w?.startTime)
  const machine = on && gym.exercise(on.exercise)
  if (machine) return `#/log/${encodeURIComponent(machine.key)}`
  const plannedDay = day ?? gym.activePlan.value?.data.days?.find((d) => d.name === w?.day)
  const first = (plannedDay?.exercises ?? []).slice().sort((a, b) => a.position - b.position)
    .map((p) => gym.exercise(p.exercise)).find((row) => row && !(w?.sets ?? []).some((s) => s.exercise === gym.ref(row)))
  return first ? `#/log/${encodeURIComponent(first.key)}` : '#/scan'
}

/**
 * Figma round v142: reopens a finished workout, so more sets go into it. Only one workout is under way at a time, so
 * one already under way is ended first (or dropped when it has no set). Answers where to go: its machine.
 */
export function resumeWorkout(gym: Gym, key: string): string {
  const current = gym.current.value
  if (current && current.key !== key) endWorkout(gym, current.key, current.data)
  gym.workouts.update(key, { endTime: undefined })
  // The store hands the reopened workout back on its next refresh, so the hash is worked out from it directly.
  const row = gym.workoutRows.value.find((r) => r.key === key)
  return resumeHash(gym, undefined, row && { ...row.data, endTime: undefined })
}

/**
 * Figma round v142: merges workouts of one day into the earliest one. Sets keep their time order; the merged workout
 * starts with the first and ends with the last, and stays under way when one of them was. The others are deleted.
 * Answers the key of the merged workout.
 */
export function mergeWorkouts(gym: Gym, keys: string[]): string | undefined {
  const rows = gym.workoutRows.value.filter((r) => keys.includes(r.key))
    .sort((a, b) => a.data.startTime.localeCompare(b.data.startTime))
  const [into, ...rest] = rows
  if (!into || !rest.length) return into?.key
  const sets = rows.flatMap((r) => [...(r.data.sets ?? [])].sort((a, b) => a.position - b.position))
    .map((s, i) => ({ ...s, position: i + 1 }))
  const live = rows.some((r) => !r.data.endTime)
  const ends = rows.map((r) => r.data.endTime).filter((e): e is string => !!e).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const names = [...new Set(rows.map((r) => r.data.name ?? 'Workout'))]
  gym.workouts.update(into.key, { sets, endTime: live ? undefined : ends.at(-1), name: names.join(' + ') })
  for (const r of rest) gym.workouts.remove(r.key)
  return into.key
}

/** Figma round v142: deletes workouts with their sets. */
export function deleteWorkouts(gym: Gym, keys: string[]): void {
  for (const k of keys) gym.workouts.remove(k)
}
