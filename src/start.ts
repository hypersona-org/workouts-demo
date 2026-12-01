// A first weight on a machine with no sets yet, from the person's body weight, sex, age and experience. A rough
// starting point that leaves a few reps in reserve: after one session, the curve follows what they really lifted.
// Pure functions, tested in start.test.ts.
import { roundTo } from './curves'

export type Sex = 'Female' | 'Male' | 'Other' | 'Unknown'
export type Experience = 'New' | 'UnderAYear' | 'Years'

export interface Body {
  /** kg */
  weight: number
  sex?: Sex
  experience?: Experience
  /** Age in whole years. */
  age?: number
}

interface Movement { match: RegExp, ratio: number, lower: boolean }

/**
 * The weight for about 12 controlled reps, as a share of body weight, for a man with years of training on
 * selectorised machines. Machines differ in leverage, so these are deliberately on the light side.
 */
const MOVEMENTS: Movement[] = [
  { match: /leg press|hack squat|squat/i, ratio: 1.0, lower: true },
  { match: /calf/i, ratio: 0.6, lower: true },
  { match: /leg extension|knee extension/i, ratio: 0.35, lower: true },
  { match: /leg curl|hamstring/i, ratio: 0.3, lower: true },
  { match: /abduct|adduct|glute|hip/i, ratio: 0.35, lower: true },
  { match: /pulldown|pull down|pull-down|lat /i, ratio: 0.45, lower: false },
  { match: /row/i, ratio: 0.4, lower: false },
  { match: /rear delt|reverse fly|reverse fly/i, ratio: 0.12, lower: false },
  { match: /fly|pec deck|butterfly/i, ratio: 0.2, lower: false },
  { match: /chest press|bench|press.*chest/i, ratio: 0.4, lower: false },
  { match: /shoulder press|overhead|military/i, ratio: 0.25, lower: false },
  { match: /lateral raise|side raise/i, ratio: 0.1, lower: false },
  { match: /curl|biceps/i, ratio: 0.15, lower: false },
  { match: /triceps|pushdown|dip/i, ratio: 0.18, lower: false },
  { match: /back extension|lower back/i, ratio: 0.3, lower: false },
  { match: /crunch|abdominal|\babs?\b|rotary|torso/i, ratio: 0.2, lower: false },
]
const OTHER: Movement = { match: /.*/, ratio: 0.2, lower: false }

const EXPERIENCE: Record<Experience, number> = { New: 0.6, UnderAYear: 0.9, Years: 1 }
/** Women's machine strength relative to men's of the same body weight, upper and lower body. */
const SEX: Record<Sex, { upper: number, lower: number }> = {
  Male: { upper: 1, lower: 1 },
  Female: { upper: 0.65, lower: 0.8 },
  Other: { upper: 0.82, lower: 0.9 },
  Unknown: { upper: 0.82, lower: 0.9 },
}

export function movement(name: string): Movement {
  return MOVEMENTS.find((m) => m.match.test(name)) ?? OTHER
}

/** A little lighter from 40 on, about 1% a year, and for teenagers. */
function ageFactor(age: number | undefined): number {
  if (age === undefined) return 1
  if (age < 18) return 0.8
  return Math.max(0.7, 1 - Math.max(0, age - 40) * 0.01)
}

export interface Start {
  weight: number
  /** The share of body weight, as said to the person: 0.9 */
  ratio: number
}

/** The first weight for an exercise, rounded to the machine's step and never below one step. */
export function startWeight(exercise: string, body: Body, step: number): Start {
  const m = movement(exercise)
  const sex = SEX[body.sex ?? 'Unknown']
  const ratio = m.ratio * EXPERIENCE[body.experience ?? 'New'] * (m.lower ? sex.lower : sex.upper) * ageFactor(body.age)
  const weight = Math.max(step > 0 ? step : 1, roundTo(body.weight * ratio, step))
  return { weight, ratio: Math.round((weight / body.weight) * 100) / 100 }
}

export const experienceText: Record<Experience, string> = {
  New: 'as someone new to training',
  UnderAYear: 'at under a year of training',
  Years: 'with years of training',
}

export const experienceShort: Record<Experience, string> = { New: 'new', UnderAYear: 'under a year', Years: 'years' }

/** Whole years from a birth date to a day. */
export function age(birthDate: string | undefined, on = new Date()): number | undefined {
  if (!birthDate) return undefined
  const born = new Date(`${birthDate.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(born.getTime())) return undefined
  let years = on.getFullYear() - born.getFullYear()
  if (on.getMonth() < born.getMonth() || (on.getMonth() === born.getMonth() && on.getDate() < born.getDate())) years -= 1
  return years
}
