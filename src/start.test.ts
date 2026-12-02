import { describe, expect, it } from 'vitest'
import { age, movement, startWeight } from './start'

describe('first weights from the body', () => {
  it('starts a man training under a year at about 0.9 × body weight on the leg press', () => {
    expect(startWeight('Leg press', { weight: 78, sex: 'Male', experience: 'UnderAYear', age: 35 }, 5)).toEqual({ weight: 70, ratio: 0.9 })
  })

  it('goes lighter for someone new, for women on upper body, and from 40 on', () => {
    const base = startWeight('Chest press', { weight: 80, sex: 'Male', experience: 'Years', age: 30 }, 2.5).weight
    expect(startWeight('Chest press', { weight: 80, sex: 'Male', experience: 'New', age: 30 }, 2.5).weight).toBeLessThan(base)
    expect(startWeight('Chest press', { weight: 80, sex: 'Female', experience: 'Years', age: 30 }, 2.5).weight).toBeLessThan(base)
    expect(startWeight('Chest press', { weight: 80, sex: 'Male', experience: 'Years', age: 60 }, 2.5).weight).toBeLessThan(base)
  })

  it('rounds to the step and never answers less than one step', () => {
    expect(startWeight('Rear delt', { weight: 45, sex: 'Female', experience: 'New', age: 70 }, 5).weight).toBe(5)
    expect(startWeight('Arm curl', { weight: 78, sex: 'Male', experience: 'Years' }, 2.5).weight % 2.5).toBe(0)
  })

  it('tells a rear delt machine from a chest fly and a row from a pulldown', () => {
    expect(movement('Rear delt fly').ratio).toBeLessThan(movement('Pec fly').ratio)
    expect(movement('Lat pulldown').ratio).not.toBe(movement('Low row').ratio)
    expect(movement('Mystery machine').ratio).toBe(0.2)
  })

  it('counts age in whole years', () => {
    expect(age('1985-01-01', new Date('2026-12-01T12:00:00'))).toBe(41)
    expect(age('1985-12-02', new Date('2026-12-01T12:00:00'))).toBe(40)
    expect(age(undefined)).toBeUndefined()
  })
})
