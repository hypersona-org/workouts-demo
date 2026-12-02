import progress from './progress.webp'

/**
 * What Pulse says before Connect, in the structure of the Folio and Chronicle pages: a hero, a picture of the built
 * app with the consent card Hypersona shows, what it does, and three steps. Everything in the picture is synthetic
 * and stored nowhere.
 */

/** A screenshot of the built app, Progress with the sample plan, shown in the window on a wide screen. */
export const SHOT = progress

/** What the consent card in the picture lists: the kinds Pulse asks for (`access` in src/store.ts), with their actions. */
export const ROWS: { kind: string, actions: string }[] = [
  { kind: 'Workouts', actions: 'See, add, change and delete' },
  { kind: 'Machines and exercises', actions: 'See, add, change and delete' },
  { kind: 'Training plans', actions: 'See, add, change and delete' },
  { kind: 'Body measurements and your details', actions: 'See, add, change and delete' },
]

export const FEATURES: { icon: string, title: string, text: string }[] = [
  { icon: 'scan', title: 'Scan the machine', text: 'Reads the QR codes on Technogym machines, and learns Precor and Life Fitness codes once.' },
  { icon: 'progress', title: 'Pick the curve', text: 'Double progression, linear, wave or percent: pick the curve, and Pulse picks today\'s weight.' },
  { icon: 'plans', title: 'Follow a plan', text: 'Plans with a weekly schedule, so Today knows what is next, even without signal at the gym.' },
]

export const STEPS: [string, string][] = [
  ['Connect', 'Sign in on Hypersona. Pulse never sees how you sign in.'],
  ['Choose what it sees', 'Hypersona shows what Pulse asks for: your workouts, machines, plans and body details. You say yes or no.'],
  ['Train, and watch it climb', 'Scan, log the set, and follow the curve. Offline at the gym, stored in your Hypersona when you are back online.'],
]
