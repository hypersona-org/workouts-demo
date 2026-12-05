// Figma round v141: one model for where a workout stands, used on every screen that shows one.
//   planned      a plan day that is still ahead (today included)  hollow volt ring
//   live         the workout under way                            volt dot that breathes
//   done         a finished workout                               ink check
//   missed       a plan day that passed without a workout         short grey dash
import type { Row } from '@hypersona-org/sdk/sync'
import { dayOn, sameDay, type Gym, type PlanDay, type Workout } from './store'

export type State = 'planned' | 'live' | 'done' | 'missed'

export const STATE_LABEL: Record<State, string> = { planned: 'Planned', live: 'In progress', done: 'Done', missed: 'Missed' }

export function workoutState(w: Workout): State {
  return w.endTime ? 'done' : 'live'
}

export interface DayStatus { state?: State, day?: PlanDay, workout?: Row<Workout> }

/** Where one calendar day stands: its workout (under way or with sets), else its plan day, planned or missed. */
export function dayStatus(gym: Gym, date: Date, today = new Date()): DayStatus {
  const day = dayOn(gym.activePlan.value?.data, date)
  const workout = [...gym.workoutRows.value].reverse().find((w) => sameDay(new Date(w.data.startTime), date)
    && (!w.data.endTime || (w.data.sets?.length ?? 0) > 0))
  if (workout) return { state: workoutState(workout.data), day, workout }
  if (!day) return {}
  const past = date < today && !sameDay(date, today)
  return { state: past ? 'missed' : 'planned', day }
}
