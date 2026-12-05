// What the QR code on a gym machine says about the machine.
//
// Technogym prints a short link on each strength machine: http://s.technogym.com/{line}/{exercise}, for example
// http://s.technogym.com/sel/arm_curl on a Selection arm curl. The link itself names the machine, so Pulse can add it
// straight away. Precor, Life Fitness (with Hammer Strength and Cybex) and others print codes that open an exercise
// video or their own app, and do not say in a documented way which machine it is. For those, Pulse knows the brand
// from the address at most, and remembers the code on the exercise the person picks, so the next scan finds it.

export interface ReadCode {
  /** The text of the code, exactly as scanned. Stored on the exercise, so the same code finds it again. */
  code: string
  brand?: string
  line?: string
  /** The exercise, when the code names it, such as "Arm curl". */
  name?: string
}

/** Technogym's product lines by the code in the link. Only lines seen on a machine are listed; others show the code. */
const TECHNOGYM_LINES: Record<string, string> = {
  sel: 'Selection',
}

/** Brands by the host their codes point at, for codes that do not name the machine. */
const BRANDS: [RegExp, string][] = [
  [/(^|\.)(technogym\.com|mywellness\.com)$/, 'Technogym'],
  [/(^|\.)(precor\.com|preva\.com|prevaconnect\.com)$/, 'Precor'],
  [/(^|\.)(lifefitness\.com|lfconnect\.com|halo\.fitness)$/, 'Life Fitness'],
  [/(^|\.)(hammerstrength\.com)$/, 'Hammer Strength'],
  [/(^|\.)(cybexintl\.com|cybex\.com)$/, 'Cybex'],
  [/(^|\.)(matrixfitness\.com)$/, 'Matrix'],
  [/(^|\.)(eleiko\.com)$/, 'Eleiko'],
]

/** "arm_curl" as "Arm curl". */
export function exerciseName(slug: string): string {
  const words = decodeURIComponent(slug).replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Reads a scanned code. Answers undefined for an empty code. */
export function readCode(text: string): ReadCode | undefined {
  const code = text.trim()
  if (code === '') return undefined
  let url: URL
  try {
    url = new URL(code)
  } catch {
    return { code }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { code }
  const host = url.hostname.toLowerCase()
  if (host === 's.technogym.com') {
    const [line, exercise] = url.pathname.split('/').filter(Boolean)
    if (line && exercise && /^[a-z0-9_-]+$/i.test(exercise)) {
      return { code, brand: 'Technogym', line: TECHNOGYM_LINES[line.toLowerCase()], name: exerciseName(exercise) }
    }
  }
  const brand = BRANDS.find(([pattern]) => pattern.test(host))?.[1]
  return brand ? { code, brand } : { code }
}

/** The exercise a code belongs to, by the codes stored on each one. */
export function findByCode<T extends { data: { codes?: string[] } }>(rows: T[], code: string): T | undefined {
  const wanted = code.trim()
  return rows.find((row) => row.data.codes?.some((c) => c.trim() === wanted))
}

/** Every exercise that learned a code: a machine with two exercises, such as a chest press and fly, has one code. */
export function findAllByCode<T extends { data: { codes?: string[] } }>(rows: T[], code: string): T[] {
  const wanted = code.trim()
  return rows.filter((row) => row.data.codes?.some((c) => c.trim() === wanted))
}
