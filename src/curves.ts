// Progression curves: what to lift today, from the plan and what was lifted before, and where the curve leads.
// Pure functions, so they are tested on their own (curves.test.ts).

export type Curve = 'DoubleProgression' | 'Linear' | 'Wave' | 'Percent'

export const CURVES: { curve: Curve, title: string, summary: (inc: string, percent: number) => string, path: string }[] = [
  { curve: 'DoubleProgression', title: 'Double progression', summary: (inc) => `More reps first, then +${inc}`, path: 'M2 26 L10 26 L10 18 L20 18 L20 10 L30 10 L30 3 L38 3' },
  { curve: 'Linear', title: 'Linear', summary: (inc) => `+${inc} every session`, path: 'M2 27 L38 3' },
  { curve: 'Wave', title: 'Wave', summary: () => 'Three weeks up, one lighter', path: 'M2 24 L12 16 L20 10 L24 18 L32 8 L38 4' },
  { curve: 'Percent', title: 'Percent', summary: (_inc, percent) => `+${percent}% a week`, path: 'M2 27 C16 24 28 14 38 3' },
]

export interface Prescription {
  sets: number
  repsMin: number
  repsMax?: number
  /** The weight the plan starts at. */
  weight?: number
  increment?: number
  percent?: number
  curve: Curve
}

export interface DoneSet { reps: number, weight?: number }
/** One workout's sets of one exercise. */
export interface Session { date: string, sets: DoneSet[] }

export interface Target {
  weight: number
  reps: number
  /** By how much the weight changed from last time; 0 when it did not, undefined the first time. */
  change?: number
  /** Why, in a sentence. */
  reason: string
  /** Where a first weight came from, when not from earlier sets. */
  basis?: string
}

const DAY = 86_400_000
export const DEFAULT_INCREMENT = 2.5

/** A weight rounded to what the machine can be set to. */
export function roundTo(value: number, step: number): number {
  if (step <= 0) return Math.round(value * 10) / 10
  return Math.round(Math.round(value / step) * step * 100) / 100
}

/** 27.5, 30, 112.5: no trailing zeros. */
export function weight(value: number | undefined): string {
  if (value === undefined) return ''
  return String(Math.round(value * 100) / 100)
}

/** The heaviest set of a session, and of those the one with most reps. */
export function topSet(session: Session): DoneSet | undefined {
  return [...session.sets].sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || b.reps - a.reps)[0]
}

/** The top set of each of the last sessions with a weight, oldest first. */
export function topWeights(sessions: Session[], most = 8): { weight: number, reps: number }[] {
  return sessions.flatMap((s) => {
    const top = topSet(s)
    return top?.weight === undefined ? [] : [{ weight: top.weight, reps: top.reps }]
  }).slice(-most)
}

/** A line through the values from left to right, as an SVG path in a box of this size. Equal values run along the bottom. */
export function sparkline(values: number[], width: number, height: number, inset = 4): string {
  const low = Math.min(...values)
  const range = Math.max(Math.max(...values) - low, 1)
  const across = (width - 2 * inset) / Math.max(values.length - 1, 1)
  return values.map((value, i) => {
    const x = inset + i * across
    const y = height - inset - ((value - low) / range) * (height - 2 * inset)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(' ')
}

/** Estimated one-rep maximum (Epley). */
export function oneRepMax(set: DoneSet): number {
  const w = set.weight ?? 0
  return set.reps <= 1 ? w : w * (1 + set.reps / 30)
}

/** Whole weeks between the plan's start and a day, from 0. */
export function weekOf(start: string | undefined, day: Date): number {
  if (!start) return 0
  return Math.max(0, Math.floor((startOfDay(day).getTime() - startOfDay(new Date(start)).getTime()) / (7 * DAY)))
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

const WAVE_STEP = [0, 1, 2, -1]

/** What to lift today. */
export function nextTarget(p: Prescription, history: Session[], week: number): Target {
  const inc = p.increment ?? DEFAULT_INCREMENT
  const top = p.repsMax ?? p.repsMin
  const last = [...history].reverse().find((s) => s.sets.length > 0)
  const lastTop = last && topSet(last)
  const start = p.weight ?? lastTop?.weight ?? 0
  const at = (w: number) => `${weight(w)} kg`

  switch (p.curve) {
    case 'Wave': {
      const step = WAVE_STEP[week % 4]
      const w = roundTo(start + inc * Math.floor(week / 4) + inc * step, inc)
      const reps = [top, Math.round((p.repsMin + top) / 2), p.repsMin, top][week % 4]
      const reason = step < 0
        ? `A lighter week to recover: ${at(w)} for ${reps}.`
        : `Week ${(week % 4) + 1} of the wave: ${at(w)} for ${reps}.`
      return { weight: w, reps, change: lastTop?.weight === undefined ? undefined : w - lastTop.weight, reason }
    }
    case 'Percent': {
      const w = roundTo(start * (1 + (p.percent ?? 2) / 100) ** week, inc)
      return { weight: w, reps: p.repsMin, change: lastTop?.weight === undefined ? undefined : w - lastTop.weight,
        reason: `+${p.percent ?? 2}% a week from ${at(start)}: ${at(w)} in week ${week + 1}.` }
    }
    default:
      break
  }

  if (!last || !lastTop) return { weight: start, reps: p.repsMin, reason: `First time: start at ${at(start)} for ${p.repsMin} reps.` }
  const lastWeight = lastTop.weight ?? 0
  const worked = last.sets.filter((s) => (s.weight ?? 0) >= lastWeight)
  const enough = worked.length >= p.sets

  if (p.curve === 'Linear') {
    if (enough && worked.every((s) => s.reps >= p.repsMin)) {
      const w = roundTo(lastWeight + inc, inc)
      return { weight: w, reps: p.repsMin, change: w - lastWeight, reason: `Every set reached ${p.repsMin} reps last time, so today adds ${weight(inc)} kg.` }
    }
    return { weight: lastWeight, reps: p.repsMin, change: 0, reason: `A set fell short of ${p.repsMin} reps last time: the same weight again.` }
  }

  // Double progression
  if (enough && worked.every((s) => s.reps >= top)) {
    const w = roundTo(lastWeight + inc, inc)
    return { weight: w, reps: p.repsMin, change: w - lastWeight, reason: `You reached ${top} reps on every set last time, so today starts at ${at(w)}.` }
  }
  const fewest = Math.min(...worked.map((s) => s.reps))
  const reps = Math.min(top, Math.max(p.repsMin, fewest + 1))
  return { weight: lastWeight, reps, change: 0, reason: `Same weight, aim for ${reps} reps a set. At ${top} on every set, the weight goes up.` }
}

export interface Point { /** Days from the first point. */ day: number, weight: number, reps: number }

/**
 * Where the curve takes the top weight over the coming weeks, assuming every session reaches its target. Starts at
 * the target for today.
 */
export function project(p: Prescription, today: Target, week: number, perWeek: number, weeks: number): Point[] {
  const inc = p.increment ?? DEFAULT_INCREMENT
  const top = p.repsMax ?? p.repsMin
  const points: Point[] = [{ day: 0, weight: today.weight, reps: today.reps }]
  let w = today.weight
  let reps = today.reps
  const sessions = Math.max(1, Math.round(perWeek * weeks))
  for (let i = 1; i <= sessions; i++) {
    const day = Math.round((i * 7) / Math.max(perWeek, 0.25))
    const wk = week + Math.floor(day / 7)
    if (p.curve === 'Linear') { w = roundTo(w + inc, inc); reps = p.repsMin }
    else if (p.curve === 'DoubleProgression') {
      if (reps >= top) { w = roundTo(w + inc, inc); reps = p.repsMin } else reps += 1
    } else ({ weight: w, reps } = nextTarget({ ...p, weight: p.weight ?? today.weight }, [], wk))
    points.push({ day, weight: w, reps })
  }
  return points
}
