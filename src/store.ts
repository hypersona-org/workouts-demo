// Pulse's data: exercises, workouts and plans in the person's own Hypersona, typed by the workouts package on ShapeHub.
// There is no backend: the browser talks to Hypersona directly and keeps a copy on the device, so a gym with no signal
// still works. Writes wait and go out when the phone is back online.
import { LwsError, OAuthError, OAuthSession, createClient, kindOf, type Client } from '@hypersona-org/sdk'
import { openSync, type Row, type Synced } from '@hypersona-org/sdk/sync'
import { computed, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import { exerciseShape, type Exercise } from './kinds/Exercise'
import { planShape, type PlanDay, type PlannedExercise, type Plan } from './kinds/Plan'
import { workoutShape, type Workout, type WorkoutSet } from './kinds/Workout'
import { athleteShape, type Athlete } from './kinds/Athlete'
import { bodyMeasurementShape, type BodyMeasurement } from './kinds/BodyMeasurement'
import { measurementShape, type Measurement, type MeasurementKind } from './kinds/Measurement'
import { weekOf, type Session } from './curves'
import { together } from './measurements'

export type { Athlete, Exercise, Measurement, Plan, PlanDay, PlannedExercise, Workout, WorkoutSet }

export const BASE = import.meta.env.VITE_HYPERSONA ?? 'https://app.hypersona.org'
const CONFORMS_TO = 'http://purl.org/dc/terms/conformsTo'

// Sign-in sends the person back to the app's root. The app's client ID is the address of the client ID document it
// serves next to it (scripts/client-document.mjs), unless VITE_CLIENT_ID names another, such as a local registration.
const REDIRECT_URI = new URL(import.meta.env.BASE_URL, location.origin).href // "/" locally and on https://pulse.hypersona.org
export const session = new OAuthSession({
  issuer: BASE,
  clientId: import.meta.env.VITE_CLIENT_ID || new URL('client.json', REDIRECT_URI).href,
  redirectUri: REDIRECT_URI,
  store: localStorage, // an installed app stays connected between visits to the gym
  // The consent page shows one purpose for the whole request, so the server refuses two different ones: name it once.
  access: [{
    datatypes: [exerciseShape.iri, workoutShape.iri, planShape.iri, athleteShape.iri],
    actions: ['read', 'create', 'modify', 'delete'],
    purpose: 'Log your workouts, the machines you use, your training plans and the body details that set a first weight, in your own Hypersona',
  },
  { datatypes: [measurementShape.iri], actions: ['read', 'create'] },
  // The kind Pulse saved measurements as before: read only, nothing new is saved as it.
  { datatypes: [bodyMeasurementShape.iri], actions: ['read'] }],
})

type Rows<T> = ShallowRef<Row<T>[]>

/**
 * Whether the connection gives measurements. `ask`: it was made before Pulse used Wellbeing's, or the person left them
 * off, as they may with a sensitive kind. `unknown`: not known yet on this device, which needs the network once.
 */
export type Access = 'given' | 'ask' | 'unknown'

/** The person's measurements, which open once the connection gives them. */
export interface Measurements {
  access: ShallowRef<Access>
  synced: ShallowRef<Synced<Measurement> | undefined>
  /** Settles once it is known whether the connection gives them, and they are read when it does. */
  ready: Promise<void>
  /** Sends the person to Hypersona to allow them. */
  ask(): Promise<void>
  disconnect(): Promise<void>
}

export interface Gym {
  name: string
  exercises: Synced<Exercise>
  workouts: Synced<Workout>
  plans: Synced<Plan>
  athletes: Synced<Athlete>
  exerciseRows: Rows<Exercise>
  workoutRows: Rows<Workout>
  planRows: Rows<Plan>
  pending: ShallowRef<number>
  /** Body weight and height, oldest first, the earlier ones too. */
  measurementRows: Rows<Measurement>
  /** Whether Pulse may save a body weight and height. */
  mayMeasure: ShallowRef<Access>
  /** Sends the person to Hypersona to allow measurements. */
  askToMeasure(): Promise<void>
  /** Saves a measurement of now, in kilograms or centimetres. Does nothing while it is not allowed. */
  measure(kind: MeasurementKind, value: number): void
  /** Settles once what is stored of the person's body is read. */
  bodyReady: Promise<unknown>
  /** The person's own details; Pulse keeps one. */
  athlete: ComputedRef<Row<Athlete> | undefined>
  /** The latest body weight and height. */
  latest(kind: MeasurementKind): Row<Measurement> | undefined
  /** The plan the person follows now. */
  activePlan: ComputedRef<Row<Plan> | undefined>
  /** The workout started and not finished yet. */
  current: ComputedRef<Row<Workout> | undefined>
  exercise(ref: string | undefined): Row<Exercise> | undefined
  /** How to point at an exercise or plan from another record: its address once stored, its key before. */
  ref(row: Row<unknown>): string
  /** Every finished or ongoing workout's sets of one exercise, oldest first. */
  sessions(exercise: Row<Exercise>): Session[]
  disconnect(): Promise<void>
}

/** Whether the connection gives this kind to read. Hypersona answers "not found" for a kind it does not give. */
async function gives(client: Client, shape: string): Promise<boolean> {
  const { search } = await client.lws.storage(client.base, client.persona)
  if (!search) return true
  try {
    await client.lws.search(search, { [CONFORMS_TO]: [kindOf(shape)] })
    return true
  } catch (error) {
    if (error instanceof LwsError && (error.status === 403 || error.status === 404)) return false
    throw error
  }
}

/**
 * Opens the measurements once the connection gives them. The device remembers that, so they open offline too. When the
 * connection stops giving them, their copy leaves the device: the kind is sensitive. A weight still waiting to be sent
 * goes with it, because Hypersona would refuse it. Exported for store.test.ts.
 */
export function openMeasurements(client: Client, storage: string, onLost: () => void): Measurements {
  const remembered = `pulse.measurements ${storage}`
  const access = shallowRef<Access>('unknown')
  const synced = shallowRef<Synced<Measurement>>()
  const openSynced = () => openSync(client, measurementShape, { container: 'Measurements', onAuthRequired: onLost })
  let known = () => {}
  const ready = new Promise<void>((resolve) => { known = resolve })
  let cleared: Promise<unknown> = Promise.resolve()
  const allow = (given: boolean) => {
    access.value = given ? 'given' : 'ask'
    if (!given) {
      localStorage.removeItem(remembered)
      const open = synced.value
      synced.value = undefined
      if (open) cleared = open.disconnect().catch(() => undefined)
      known()
      return
    }
    localStorage.setItem(remembered, 'yes')
    // After the copy is cleared, or clearing it would take the new one along.
    void cleared.then(() => {
      if (access.value !== 'given') return
      synced.value ??= openSynced()
      void synced.value.ready.then(known, known)
    })
  }
  const check = () => gives(client, measurementShape.iri).then(allow, (error: unknown) => {
    if (error instanceof LwsError && error.status === 401) onLost()
  })
  if (localStorage.getItem(remembered)) allow(true)
  void check()
  addEventListener('online', () => { synced.value?.retryNow(); void check() })
  return {
    access, synced, ready,
    async ask() { location.assign((await session.start()).href) },
    async disconnect() {
      localStorage.removeItem(remembered)
      await cleared
      // Also when they were not open: another tab may have kept a copy of them.
      await (synced.value ?? openSynced()).disconnect()
    },
  }
}

/**
 * Finishes a sign-in that came back to the page, then opens the data, or answers undefined when not connected.
 * `say` gets a sentence for the person when the sign-in did not connect.
 */
export async function open(onLost: () => void, say: (note: string) => void): Promise<Gym | undefined> {
  if (new URLSearchParams(location.search).has('state')) {
    await session.complete(location.href).catch((error: unknown) => say(error instanceof OAuthError && error.code === 'access_denied'
      ? 'Access wasn’t granted. Connect again when you’re ready.' // a "no" on the consent screen leaves us signed out
      : 'Connecting didn’t work. Try again.'))
    history.replaceState(null, '', location.pathname)
  }
  const connection = session.connection()
  // The persona's id is in its storage address: {base}/p/{persona}/storage
  const persona = connection && /\/p\/([^/]+)\/storage$/.exec(new URL(connection.storage).pathname)?.[1]
  if (!connection || !persona) return undefined

  const client = createClient({ base: BASE, persona: decodeURIComponent(persona), auth: session })
  const exercises = openSync(client, exerciseShape, { container: 'Exercises', onAuthRequired: onLost })
  const workouts = openSync(client, workoutShape, { container: 'Workouts', onAuthRequired: onLost })
  const plans = openSync(client, planShape, { container: 'Plans', onAuthRequired: onLost })
  // Read wherever they are, so no folder is made for a kind nothing new is saved as.
  const earlierMeasurements = openSync(client, bodyMeasurementShape, { container: 'Body measurements', anywhere: true, onAuthRequired: onLost })
  const measurements = openMeasurements(client, connection.storage, onLost)
  const athletes = openSync(client, athleteShape, { container: 'Athlete', onAuthRequired: onLost })
  return gymOf(connection.name ?? '', { exercises, workouts, plans, measurements, earlierMeasurements, athletes }, () => session.disconnect())
}

/** The kinds Pulse keeps, each synced with the person's Hypersona. */
export interface Collections {
  exercises: Synced<Exercise>
  workouts: Synced<Workout>
  plans: Synced<Plan>
  measurements: Measurements
  earlierMeasurements: Synced<BodyMeasurement>
  athletes: Synced<Athlete>
}

/** The views' model over the synced kinds. Exported so the browser tests can give it collections kept in memory. */
export function gymOf(name: string, collections: Collections, signOut: () => void): Gym {
  const { exercises, workouts, plans, measurements, earlierMeasurements, athletes } = collections
  const exerciseRows = shallowRef<Row<Exercise>[]>([])
  const workoutRows = shallowRef<Row<Workout>[]>([])
  const planRows = shallowRef<Row<Plan>[]>([])
  const measurementRows = shallowRef<Row<Measurement>[]>([])
  const athleteRows = shallowRef<Row<Athlete>[]>([])
  const pending = shallowRef(0)
  const all = [exercises, workouts, plans, earlierMeasurements, athletes] as const
  const refresh = () => {
    exerciseRows.value = [...exercises.rows.toArray].sort((a, b) => a.data.name.localeCompare(b.data.name))
    workoutRows.value = [...workouts.rows.toArray].sort((a, b) => a.data.startTime.localeCompare(b.data.startTime))
    planRows.value = [...plans.rows.toArray].sort((a, b) => a.data.name.localeCompare(b.data.name))
    measurementRows.value = together(measurements.synced.value?.rows.toArray ?? [], earlierMeasurements.rows.toArray)
    athleteRows.value = [...athletes.rows.toArray]
    pending.value = all.reduce((n, s) => n + s.pending(), measurements.synced.value?.pending() ?? 0)
    relink()
  }
  const follow = (s: Pick<Synced<unknown>, 'onStatus' | 'ready'> & { rows: unknown }) => {
    const rows = s.rows as { subscribeChanges(cb: () => void): unknown } // one callback for every row type
    rows.subscribeChanges(refresh)
    s.onStatus(refresh)
    void s.ready.catch(() => undefined).then(refresh)
  }
  all.forEach(follow)
  watch(measurements.synced, (s, was) => { if (s) follow(s); else if (was) refresh() }, { immediate: true })
  addEventListener('online', () => { all.forEach((s) => s.retryNow()); refresh() })

  const exercise = (ref: string | undefined) =>
    ref === undefined ? undefined : exerciseRows.value.find((r) => r.key === exercises.currentKey(ref) || r.resource === ref)
  const ref = (row: Row<unknown>) => row.resource ?? row.key

  // An exercise made on this device is pointed at by the key it had then until it is stored. Once it has an address,
  // which is also its key from then on (SDK 0.4.0), the sets and plans that point at it are written again with the
  // address, so other apps and agents can follow the link. Until then `exercises.currentKey` resolves the old key here.
  let relinking = false
  function relink() {
    if (relinking) return
    relinking = true
    try {
      const pointed = [
        ...workoutRows.value.flatMap((w) => (w.data.sets ?? []).map((s) => s.exercise)),
        ...planRows.value.flatMap((p) => (p.data.days ?? []).flatMap((d) => (d.exercises ?? []).map((e) => e.exercise))),
      ]
      const moved = new Map<string, string>()
      for (const was of new Set(pointed)) {
        const row = exerciseRows.value.find((r) => r.key === exercises.currentKey(was))
        if (row?.resource && row.resource !== was) moved.set(was, row.resource)
      }
      if (moved.size === 0) return
      for (const w of workoutRows.value) {
        if (!(w.data.sets ?? []).some((s) => moved.has(s.exercise))) continue
        workouts.update(w.key, { sets: (w.data.sets ?? []).map((s) => ({ ...s, exercise: moved.get(s.exercise) ?? s.exercise })) })
      }
      for (const p of planRows.value) {
        const days = p.data.days ?? []
        if (!days.some((d) => (d.exercises ?? []).some((e) => moved.has(e.exercise)))) continue
        plans.update(p.key, { days: days.map((d) => ({ ...d, exercises: (d.exercises ?? []).map((e) => ({ ...e, exercise: moved.get(e.exercise) ?? e.exercise })) })) })
      }
    } finally {
      relinking = false
    }
  }

  return {
    name,
    exercises, workouts, plans, athletes, exerciseRows, workoutRows, planRows, pending, measurementRows,
    athlete: computed(() => athleteRows.value[0]),
    latest: (kind) => [...measurementRows.value].reverse().find((m) => m.data.kind === kind),
    mayMeasure: measurements.access,
    askToMeasure: () => measurements.ask(),
    measure(kind, value) {
      if (measurements.access.value === 'given') measurements.synced.value?.insert({ kind, value, at: new Date().toISOString() })
    },
    bodyReady: Promise.all([earlierMeasurements.ready.catch(() => undefined), measurements.ready, athletes.ready]),
    activePlan: computed(() => planRows.value.find((p) => p.data.active) ?? planRows.value[0]),
    current: computed(() => [...workoutRows.value].reverse().find((w) => !w.data.endTime)),
    exercise,
    ref,
    sessions(row) {
      const refs = new Set([row.key, row.resource].filter(Boolean))
      return workoutRows.value
        .map((w) => ({ date: w.data.startTime, sets: (w.data.sets ?? []).filter((s) => refs.has(s.exercise)).sort((a, b) => a.position - b.position) }))
        .filter((s) => s.sets.length > 0)
    },
    async disconnect() {
      await Promise.all([measurements, ...all].map((s) => s.disconnect()))
      signOut()
    },
  }
}

// The plan, in time.

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** ISO weekday, 1 is Monday. */
export const isoDay = (d: Date) => ((d.getDay() + 6) % 7) + 1
export const weekdayName = (n: number) => WEEKDAYS[(n - 1 + 7) % 7]

/** The plan's workout day that falls on a date. */
export function dayOn(plan: Plan | undefined, date: Date): PlanDay | undefined {
  return plan?.days?.find((d) => d.weekdays?.includes(isoDay(date)))
}

/** The next planned workout day from a date on, within a week. */
export function nextDay(plan: Plan | undefined, from: Date): { day: PlanDay, date: Date } | undefined {
  for (let i = 0; i < 7; i++) {
    const date = new Date(from)
    date.setDate(from.getDate() + i)
    const day = dayOn(plan, date)
    if (day) return { day, date }
  }
  return undefined
}

export function planWeek(plan: Plan | undefined, date = new Date()): number {
  return weekOf(plan?.startDate, date)
}

/** Monday of the week a date is in. */
export function monday(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - (isoDay(d) - 1))
  return d
}

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

export const ordered = <T extends { position: number }>(items: T[] | undefined): T[] =>
  [...(items ?? [])].sort((a, b) => a.position - b.position)
