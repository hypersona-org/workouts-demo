import type { Row } from '@hypersona-org/sdk/sync'
import { describe, expect, it } from 'vitest'
import type { BodyMeasurement } from './kinds/BodyMeasurement'
import type { Measurement } from './kinds/Measurement'
import { asMeasurement, together } from './measurements'

const old = (over: Partial<BodyMeasurement>): BodyMeasurement => ({ code: 'BodyWeight', value: 78, unit: 'kg', effective: '2026-11-02T08:00:00Z', ...over })

describe('an earlier measurement', () => {
  it('says the same as a Measurement', () => {
    expect(asMeasurement(old({ note: 'Before breakfast' }))).toEqual({ kind: 'BodyWeight', value: 78, at: '2026-11-02T08:00:00Z', note: 'Before breakfast' })
    expect(asMeasurement(old({ code: 'BodyHeight', value: 182, unit: 'cm' }))).toEqual({ kind: 'BodyHeight', value: 182, at: '2026-11-02T08:00:00Z' })
  })
  it('is read in kilograms and centimetres', () => {
    expect(asMeasurement(old({ value: 172, unit: '[lb_av]' }))?.value).toBe(78)
    expect(asMeasurement(old({ code: 'BodyHeight', value: 1.82, unit: 'm' }))?.value).toBe(182)
    expect(asMeasurement(old({ code: 'BodyHeight', value: 72, unit: '[in_i]' }))?.value).toBe(182.9)
  })
  it('is left out when its unit is unknown or belongs to the other kind', () => {
    expect(asMeasurement(old({ unit: 'stone' }))).toBeUndefined()
    expect(asMeasurement(old({ unit: 'cm' }))).toBeUndefined()
  })
})

it('both kinds are one list, oldest first, whatever offset the time is written with', () => {
  const now: Row<Measurement>[] = [{ key: 'n', data: { kind: 'BodyWeight', value: 80, at: '2026-12-01T00:30:00+02:00' } }]
  const earlier: Row<BodyMeasurement>[] = [
    { key: 'late', data: old({ effective: '2026-11-30T23:00:00Z' }) },
    { key: 'first', data: old({}) },
    { key: 'unknown', data: old({ unit: 'stone' }) },
  ]
  expect(together(now, earlier).map((row) => row.key)).toEqual(['first', 'n', 'late'])
})
