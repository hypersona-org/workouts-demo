<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Icon from './Icon.vue'
import type { AthleteExperience, AthleteGender } from './kinds/Athlete'
import type { MeasurementKind } from './kinds/Measurement'
import { age } from './start'
import { BASE, type Gym } from './store'

// About you: body weight and height as dated measurements, and the birth year, sex and experience on the athlete.
// Pulse uses them only for a first weight on a machine with no sets yet.
const props = defineProps<{ gym: Gym, exerciseKey?: string }>()
defineEmits<{ disconnect: [] }>()
const ACCESS = `${BASE}/admin/apps`

// Empty until something is stored or entered: a number the person did not give is never shown as theirs, or saved.
const kg = ref<number>()
const cm = ref<number>()
/** Where the first tap on a step button starts. */
const START = { kg: 75, cm: 175 }
const born = ref<number>()
const sex = ref<AthleteGender>()
const experience = ref<AthleteExperience>()
const touched = ref({ kg: false, cm: false })

// Fill in what is stored, once it has loaded, unless the person already changed it.
watch([() => props.gym.latest('BodyWeight'), () => props.gym.latest('BodyHeight'), () => props.gym.athlete.value], ([w, h, a]) => {
  if (w && !touched.value.kg) kg.value = w.data.value
  if (h && !touched.value.cm) cm.value = h.data.value
  if (a) {
    born.value ??= a.data.birthDate ? Number(a.data.birthDate.slice(0, 4)) : undefined
    sex.value ??= a.data.gender
    experience.value ??= a.data.experience
  }
}, { immediate: true })

function step(which: 'kg' | 'cm', by: number) {
  touched.value[which] = true
  if (which === 'kg') kg.value = kg.value === undefined ? START.kg : Math.max(20, Math.round((kg.value + by) * 10) / 10)
  else cm.value = cm.value === undefined ? START.cm : Math.max(80, cm.value + by)
}
function typed(which: 'kg' | 'cm' | 'born', event: Event) {
  const input = event.target as HTMLInputElement
  if (which !== 'born' && input.value.trim() === '') {
    // Emptied again: back to what is stored, and nothing new to save.
    touched.value[which] = false
    const stored = props.gym.latest(which === 'kg' ? 'BodyWeight' : 'BodyHeight')?.data.value
    if (which === 'kg') kg.value = stored
    else cm.value = stored
    input.value = String(stored ?? '')
    return
  }
  const v = Number(input.value.replace(',', '.'))
  if (!Number.isFinite(v) || v <= 0) return
  if (which === 'born') { born.value = Math.round(v); return }
  touched.value[which] = true
  if (which === 'kg') kg.value = Math.round(v * 10) / 10
  else cm.value = Math.round(v)
}

const thisYear = new Date().getFullYear()
const years = computed(() => (born.value ? age(`${born.value}-01-01`) : undefined))
const bornOk = computed(() => born.value === undefined || (born.value > thisYear - 110 && born.value <= thisYear - 10))
const weighed = computed(() => {
  const w = props.gym.latest('BodyWeight')
  if (!w && !touched.value.kg) return 'No weight saved yet'
  if (!w || touched.value.kg) return 'Weighed today'
  const d = new Date(w.data.at)
  return `Weighed ${d.toDateString() === new Date().toDateString() ? 'today' : 'on'} · ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
})

const SEXES: { value: AthleteGender, label: string }[] = [{ value: 'Female', label: 'Female' }, { value: 'Male', label: 'Male' }, { value: 'Other', label: 'Other' }]
const LEVELS: { value: AthleteExperience, label: string }[] = [{ value: 'New', label: 'New' }, { value: 'UnderAYear', label: 'Under a year' }, { value: 'Years', label: 'Years' }]

// A weight and a height are health data: Hypersona gives them only when the person allowed them for Pulse.
const mayMeasure = computed(() => props.gym.mayMeasure.value === 'given')
const asking = ref(false)
const problem = ref('')
async function allow() {
  asking.value = true
  problem.value = ''
  await props.gym.askToMeasure().catch(() => { problem.value = 'Hypersona didn’t answer. Try again when you’re online.' })
  asking.value = false
}

const back = computed(() => (props.exerciseKey ? `#/log/${encodeURIComponent(props.exerciseKey)}` : '#/today'))
function save() {
  if (!bornOk.value) return
  // A measurement is a record of a day: a new value is a new measurement, so the history stays.
  // Only what the person entered here is one.
  const measure = (kind: MeasurementKind, value: number | undefined, entered: boolean) => {
    if (entered && value !== undefined) props.gym.measure(kind, value)
  }
  measure('BodyWeight', kg.value, touched.value.kg)
  measure('BodyHeight', cm.value, touched.value.cm)
  const data = {
    ...(born.value ? { birthDate: `${born.value}-01-01` } : {}),
    ...(sex.value ? { gender: sex.value } : {}), // tapping the chosen one again leaves it unknown
    ...(experience.value ? { experience: experience.value } : {}),
  }
  const a = props.gym.athlete.value
  if (a) props.gym.athletes.update(a.key, data)
  else props.gym.athletes.insert(data)
  location.hash = back.value
}
</script>

<template>
  <main class="page roomy">
    <header class="head">
      <a class="round" :href="back" aria-label="Back"><Icon name="back" /></a>
      <span class="mut small strong">You</span>
      <button class="btn primary save" type="button" :disabled="!bornOk" @click="save">Save</button>
    </header>

    <div class="stack intro">
      <h1 class="display">About you</h1>
      <p class="mut lede">For a first weight on a machine you have not used yet. After one session, your own sets take over.</p>
    </div>

    <div class="two">
      <section class="sheet pad body">
        <template v-if="gym.mayMeasure.value === 'ask'">
          <b>Allow measurements to save your weight and height</b>
          <p class="mut small allow">Pulse now keeps them as measurements that other health apps can use too, if you let them. They are sensitive, so Hypersona asks you first.</p>
          <p v-if="problem" class="notice" role="alert">{{ problem }}</p>
          <button class="btn primary" type="button" :disabled="asking" @click="allow">Continue</button>
        </template>
        <fieldset class="pickers" :disabled="!mayMeasure" aria-label="Weight and height">
          <div class="picker">
            <div class="top"><span>Body weight</span><span>kg</span></div>
            <input class="value" inputmode="decimal" placeholder="–" :value="kg ?? ''" aria-label="Body weight in kg" @change="typed('kg', $event)" />
            <div class="steps"><button type="button" @click="step('kg', -1)">−1</button><button type="button" @click="step('kg', 1)">+1</button></div>
          </div>
          <div class="picker">
            <div class="top"><span>Height</span><span>cm</span></div>
            <input class="value" inputmode="numeric" placeholder="–" :value="cm ?? ''" aria-label="Height in cm" @change="typed('cm', $event)" />
            <div class="steps"><button type="button" @click="step('cm', -1)">−1</button><button type="button" @click="step('cm', 1)">+1</button></div>
          </div>
        </fieldset>
        <span class="tiny sub">{{ weighed }}</span>
      </section>

      <section class="sheet pad about">
        <label class="born">
          <span class="stack"><b>Born</b><span class="tiny mut">{{ years !== undefined ? `Age ${years}` : 'The year is enough' }}</span></span>
          <input class="year num" inputmode="numeric" placeholder="1990" :value="born ?? ''" aria-label="Year you were born" @change="typed('born', $event)" />
        </label>
        <p v-if="!bornOk" class="notice" role="alert">That year looks off. Type the four digits, such as 1985.</p>
        <div class="group">
          <span class="small mut strong">Sex, for the strength tables · optional</span>
          <fieldset class="segment wide" aria-label="Sex">
            <button v-for="o in SEXES" :key="o.value" type="button" :aria-pressed="sex === o.value" @click="sex = sex === o.value ? 'Unknown' : o.value">{{ o.label }}</button>
          </fieldset>
        </div>
        <div class="group">
          <span class="small mut strong">Training on machines</span>
          <fieldset class="segment wide" aria-label="Training on machines">
            <button v-for="o in LEVELS" :key="o.value" type="button" :aria-pressed="experience === o.value" @click="experience = o.value">{{ o.label }}</button>
          </fieldset>
        </div>
      </section>
    </div>

    <p class="note"><i></i><span>Kept in your Hypersona as dated measurements, so other health apps you allow can read them.</span></p>
    <p class="mut small connected">
      Pulse works in {{ gym.name || 'your Hypersona' }}. It sees only this persona.<br />
      <a :href="ACCESS" target="_blank" rel="noopener">Manage what Pulse can see</a> · <button type="button" @click="$emit('disconnect')">Disconnect Pulse</button>
    </p>
  </main>
</template>

<style scoped>
.two { display: flex; flex-direction: column; gap: 16px; }
.page { gap: 16px; padding-bottom: calc(env(safe-area-inset-bottom) + 32px); }
.strong { font-weight: 600; }
.save { min-height: 40px; padding: 8px 18px; font-size: 15px; }
.connected { margin: 0; text-align: center; line-height: 2; }
.connected a, .connected button { padding: 6px 0; background: none; color: var(--ink); font: inherit; font-weight: 600; text-decoration: none; }
.intro { gap: 6px; }
.lede { margin: 0; font-size: 15px; }
.body, .about { display: flex; flex-direction: column; gap: 14px; border-radius: 24px; }
.pickers { display: flex; gap: 10px; min-width: 0; margin: 0; padding: 0; border: 0; }
.pickers:disabled { opacity: 0.45; }
.allow { margin: 0; }
.born { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.year { width: 96px; text-align: center; font-size: 22px; padding: 10px 12px; border-radius: 14px; background: var(--alt); border: 1px solid transparent; }
.year:focus { outline: none; border-color: var(--volt); }
.group { display: flex; flex-direction: column; gap: 8px; }
.segment.wide { min-width: 0; margin: 0; border: 0; display: flex; gap: 4px; padding: 6px; background: var(--alt); }
/* Each option sizes to its label with even room around it, so a longer one like "Under a year" is not squeezed. */
.segment.wide button { flex: 1 1 auto; min-height: 48px; padding: 14px 20px; font-size: 15px; white-space: nowrap; }
.segment.wide button[aria-pressed='true'] { background: var(--volt); color: var(--volt-ink); font-weight: 700; }
.note { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 12px 14px; border-radius: 16px; background: var(--alt); color: var(--mut); font-size: 13px; line-height: 1.4; }
.note i { flex: none; width: 8px; height: 8px; margin-top: 5px; border-radius: 999px; background: var(--sky); }
@media (min-width: 1180px) {
  .page.roomy { max-width: 1020px; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .pickers { flex: 1; }
  .pickers .picker { justify-content: space-between; }
  .pickers .picker .value { font-size: 72px; }
}
</style>
