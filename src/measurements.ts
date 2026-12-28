// Body weight and height are the Measurement of Hypersona's `wellbeing` package, which any app the person allows can
// use. Until December 2026 Pulse saved a kind of its own, BodyMeasurement, whose terms no health software reads. It
// still reads those, and saves none. Pure functions, tested in measurements.test.ts.
import type { Row } from '@hypersona-org/sdk/sync'
import type { BodyMeasurement } from './kinds/BodyMeasurement'
import type { Measurement } from './kinds/Measurement'

/** Kilograms or centimetres in one of the units an earlier measurement may name, as UCUM codes. */
const UNITS: Record<BodyMeasurement['code'], Record<string, number>> = {
  BodyWeight: { 'kg': 1, 'g': 0.001, '[lb_av]': 0.45359237 },
  BodyHeight: { 'cm': 1, 'm': 100, '[in_i]': 2.54 },
}

/**
 * An earlier measurement as a Measurement, in the unit of its kind. Undefined for a unit Pulse does not know: its
 * number would read as kilograms or centimetres, and give a wrong first weight.
 */
export function asMeasurement({ code, value, unit, effective, note }: BodyMeasurement): Measurement | undefined {
  const factor = UNITS[code][unit]
  if (factor === undefined) return undefined
  return { kind: code, value: Math.round(value * factor * 10) / 10, at: effective, ...(note ? { note } : {}) }
}

/** The measurements of both kinds as one list, oldest first. */
export function together(now: Row<Measurement>[], earlier: Row<BodyMeasurement>[]): Row<Measurement>[] {
  const read = earlier.flatMap((row) => {
    const data = asMeasurement(row.data)
    return data ? [{ key: row.key, resource: row.resource, data }] : []
  })
  return [...now, ...read].sort((a, b) => Date.parse(a.data.at) - Date.parse(b.data.at))
}
