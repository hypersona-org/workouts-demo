import { describe, expect, it } from 'vitest'
import { sparkline, topWeights, nextTarget, project, roundTo, weekOf, type Prescription } from './curves'
import { exerciseName, findByCode, readCode } from './codes'

const double: Prescription = { sets: 3, repsMin: 10, repsMax: 15, weight: 25, increment: 2.5, curve: 'DoubleProgression' }
const session = (weight: number, ...reps: number[]) => ({ date: '2026-11-30T18:00:00Z', sets: reps.map((r) => ({ reps: r, weight })) })

describe('double progression', () => {
  it('starts at the plan weight the first time', () => {
    expect(nextTarget(double, [], 0)).toMatchObject({ weight: 25, reps: 10 })
  })
  it('adds the increment once every set reached the top of the range', () => {
    const t = nextTarget(double, [session(25, 15, 15, 15)], 1)
    expect(t).toMatchObject({ weight: 27.5, reps: 10, change: 2.5 })
    expect(t.reason).toContain('15 reps on every set')
  })
  it('keeps the weight and asks one rep more than the weakest set', () => {
    expect(nextTarget(double, [session(27.5, 12, 11, 10)], 1)).toMatchObject({ weight: 27.5, reps: 11, change: 0 })
  })
  it('does not go up when a set is missing', () => {
    expect(nextTarget(double, [session(25, 15, 15)], 1).weight).toBe(25)
  })
})

describe('linear', () => {
  const linear: Prescription = { ...double, curve: 'Linear', repsMin: 8 }
  it('adds the increment after a session where every set reached the minimum', () => {
    expect(nextTarget(linear, [session(40, 8, 8, 9)], 1).weight).toBe(42.5)
  })
  it('repeats the weight after a short set', () => {
    expect(nextTarget(linear, [session(40, 8, 7, 6)], 1).weight).toBe(40)
  })
})

describe('wave and percent', () => {
  it('goes up three weeks and down the fourth, each wave a step higher', () => {
    const wave: Prescription = { ...double, curve: 'Wave' }
    expect([0, 1, 2, 3, 4].map((w) => nextTarget(wave, [], w).weight)).toEqual([25, 27.5, 30, 22.5, 27.5])
  })
  it('adds a percentage a week, rounded to the increment', () => {
    const percent: Prescription = { ...double, curve: 'Percent', percent: 5, weight: 100 }
    expect(nextTarget(percent, [], 2).weight).toBe(110)
  })
})

describe('projection and helpers', () => {
  it('projects double progression as steps', () => {
    const points = project(double, { weight: 25, reps: 13, reason: '' }, 0, 1, 4)
    expect(points.map((p) => p.weight)).toEqual([25, 25, 25, 27.5, 27.5])
  })
  it('rounds to the machine step', () => {
    expect(roundTo(26.2, 2.5)).toBe(25)
    expect(roundTo(26.3, 2.5)).toBe(27.5)
  })
  it('counts weeks from the plan start', () => {
    expect(weekOf('2026-11-16T00:00:00Z', new Date('2026-12-01T12:00:00Z'))).toBe(2)
  })
})

describe('how a machine went so far', () => {
  const session = (weight: number | undefined, reps: number) => ({ date: '2026-12-01', sets: [{ weight, reps }, { weight, reps: reps - 1 }] })
  it('takes the best set of each of the last sessions, and leaves out those without a weight', () => {
    expect(topWeights([session(20, 12), session(undefined, 10), session(22.5, 8)])).toEqual([{ weight: 20, reps: 12 }, { weight: 22.5, reps: 8 }])
    expect(topWeights([session(20, 12), session(22.5, 10), session(25, 8)], 2).map((t) => t.weight)).toEqual([22.5, 25])
    expect(topWeights([])).toEqual([])
  })
  it('draws the weights as a line from left to right, the heaviest at the top', () => {
    expect(sparkline([20, 25, 30], 200, 34)).toBe('M4.0 30.0 L100.0 17.0 L196.0 4.0')
    expect(sparkline([20, 20], 200, 34)).toBe('M4.0 30.0 L196.0 30.0')
  })
})

describe('machine codes', () => {
  it('reads a Technogym Selection code as the exercise it names', () => {
    expect(readCode('http://s.technogym.com/sel/arm_curl')).toEqual({ code: 'http://s.technogym.com/sel/arm_curl', brand: 'Technogym', line: 'Selection', name: 'Arm curl' })
  })
  it('knows the brand of other codes by their host, and keeps the code', () => {
    expect(readCode('https://www.lfconnect.com/qr/abc123')).toMatchObject({ brand: 'Life Fitness' })
    expect(readCode('https://www.precor.com/en-gb/v/xyz')).toMatchObject({ brand: 'Precor' })
    expect(readCode('PRC-00042')).toEqual({ code: 'PRC-00042' })
  })
  it('does not trust a look-alike host', () => {
    expect(readCode('https://technogym.com.example.net/sel/arm_curl')).toEqual({ code: 'https://technogym.com.example.net/sel/arm_curl' })
  })
  it('finds the exercise that learned a code', () => {
    const rows = [{ key: 'a', data: { codes: ['X'] } }, { key: 'b', data: { codes: ['http://s.technogym.com/sel/arm_curl'] } }]
    expect(findByCode(rows, ' http://s.technogym.com/sel/arm_curl ')?.key).toBe('b')
    expect(exerciseName('leg_press')).toBe('Leg press')
  })
})
