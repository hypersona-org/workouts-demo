<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Icon from './Icon.vue'
import { CURVES, type Curve } from './curves'
import { ordered, weekdayName, type Gym, type Plan, type PlanDay, type PlannedExercise } from './store'

const props = defineProps<{ gym: Gym, planKey?: string }>()
const isNew = computed(() => !props.planKey || props.planKey === 'new')
const row = computed(() => (isNew.value ? undefined : props.gym.planRows.value.find((p) => p.key === props.gym.plans.currentKey(props.planKey!))))

// A working copy: nothing is written until Save.
interface Draft { name: string, weeks: number, start: string, active: boolean, days: PlanDay[] }
const dateInput = (iso?: string) => (iso ? new Date(iso) : new Date()).toISOString().slice(0, 10)
const draft = reactive<Draft>({ name: '', weeks: 8, start: dateInput(), active: true, days: [] })
const loaded = ref(false)
watch(row, (r) => {
  if (loaded.value || (!r && !isNew.value)) return
  loaded.value = true
  const data: Plan | undefined = r && structuredClone({ ...r.data, days: ordered(r.data.days).map((d) => ({ ...d, exercises: ordered(d.exercises) })) })
  Object.assign(draft, {
    name: data?.name ?? '',
    weeks: data?.weeks ?? 8,
    start: dateInput(data?.startDate),
    active: data?.active ?? !props.gym.planRows.value.some((p) => p.data.active),
    days: data?.days ?? [{ name: 'Day 1', position: 1, weekdays: [1], exercises: [] }],
  })
}, { immediate: true })

const exercises = computed(() => props.gym.exerciseRows.value)
const curveTitle = Object.fromEntries(CURVES.map((c) => [c.curve, c.title])) as Record<Curve, string>

function addDay() {
  const n = draft.days.length + 1
  draft.days.push({ name: `Day ${n}`, position: n, weekdays: [], exercises: [] })
}
function removeDay(i: number) {
  draft.days.splice(i, 1)
  draft.days.forEach((d, j) => { d.position = j + 1 })
}
function toggleWeekday(d: PlanDay, n: number) {
  const set = new Set(d.weekdays ?? [])
  if (set.has(n)) set.delete(n)
  else {
    // A weekday holds one workout day: take it from the other day that had it.
    for (const other of draft.days) if (other !== d) other.weekdays = (other.weekdays ?? []).filter((w) => w !== n)
    set.add(n)
  }
  d.weekdays = [...set].sort((a, b) => a - b)
}
function addExercise(d: PlanDay) {
  const first = exercises.value.find((e) => !(d.exercises ?? []).some((p) => p.exercise === props.gym.ref(e)))
  d.exercises = [...(d.exercises ?? []), {
    exercise: first ? props.gym.ref(first) : '', name: first?.data.name, position: (d.exercises?.length ?? 0) + 1,
    sets: 3, repsMin: 8, repsMax: 12, increment: first?.data.increment ?? 2.5, curve: 'DoubleProgression', restSeconds: 90,
  }]
}
function removeExercise(d: PlanDay, i: number) {
  d.exercises = (d.exercises ?? []).filter((_, j) => j !== i).map((e, j) => ({ ...e, position: j + 1 }))
}
function pickExercise(e: PlannedExercise, value: string) {
  const r = props.gym.exercise(value)
  e.exercise = value
  e.name = r?.data.name
  if (r?.data.increment) e.increment = r.data.increment
}
function num(event: Event, fallback?: number): number | undefined {
  const v = Number((event.target as HTMLInputElement).value.replace(',', '.'))
  return (event.target as HTMLInputElement).value === '' || !Number.isFinite(v) ? fallback : v
}
function setCurve(e: PlannedExercise, curve: Curve) {
  e.curve = curve
  if (curve === 'Percent' && e.percent === undefined) e.percent = 2
}

const problem = computed(() => {
  if (!draft.name.trim()) return 'Give the plan a name.'
  for (const d of draft.days) {
    if (!d.name.trim()) return 'Every day needs a name.'
    for (const e of d.exercises ?? []) {
      if (!e.exercise) return `Pick a machine for each exercise in ${d.name}.`
      if (!(e.sets >= 1) || !(e.repsMin >= 1)) return `Sets and reps start at 1 in ${d.name}.`
      if (e.repsMax !== undefined && e.repsMax < e.repsMin) return `The top of a rep range is below its bottom in ${d.name}.`
    }
  }
  return undefined
})
const tried = ref(false)

function save() {
  tried.value = true
  if (problem.value) return
  const clean = (v: number | undefined) => (v === undefined || Number.isNaN(v) ? undefined : v)
  const days: PlanDay[] = draft.days.map((d, i) => ({
    name: d.name.trim(), position: i + 1, weekdays: d.weekdays ?? [],
    exercises: (d.exercises ?? []).map((e, j) => Object.fromEntries(Object.entries({
      ...e, position: j + 1, repsMax: clean(e.repsMax), weight: clean(e.weight), increment: clean(e.increment),
      percent: e.curve === 'Percent' ? clean(e.percent) ?? 2 : undefined, restSeconds: clean(e.restSeconds),
    }).filter(([, v]) => v !== undefined)) as unknown as PlannedExercise),
  }))
  const data: Partial<Plan> = { name: draft.name.trim(), weeks: draft.weeks, startDate: new Date(`${draft.start}T00:00:00`).toISOString(), active: draft.active, days }
  if (draft.active) for (const p of props.gym.planRows.value) if (p.data.active && p.key !== row.value?.key) props.gym.plans.update(p.key, { active: false })
  if (row.value) props.gym.plans.update(row.value.key, data)
  else props.gym.plans.insert({ ...(data as Plan), dateCreated: new Date().toISOString() })
  location.hash = '#/plans'
}
const confirmDelete = ref(false)
function remove() {
  if (!row.value) return
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  props.gym.plans.remove(row.value.key)
  location.hash = '#/plans'
}
</script>

<template>
  <main class="page">
    <header class="head">
      <a class="round" href="#/plans" aria-label="Back to plans"><Icon name="back" /></a>
      <span class="mut small strong">{{ isNew ? 'New plan' : 'Edit plan' }}</span>
      <button class="btn primary save" type="button" @click="save">Save</button>
    </header>

    <section v-if="!isNew && !row" class="sheet empty">
      <h2 class="display">This plan isn’t here</h2>
      <p class="mut" style="margin:0">It may still be loading, or it was deleted on another device.</p>
      <a class="btn quiet" href="#/plans">Back to plans</a>
    </section>

    <template v-else>
      <section class="sheet pad form">
        <label class="field"><span>Name</span><input v-model="draft.name" class="input" placeholder="Push, pull, legs" /></label>
        <div class="grid2">
          <label class="field"><span>Starts</span><input v-model="draft.start" class="input" type="date" /></label>
          <label class="field"><span>Weeks</span><input class="input" inputmode="numeric" :value="draft.weeks" @change="draft.weeks = Math.max(1, Math.round(num($event, 8)!))" /></label>
        </div>
        <label class="switch-row">
          <span class="stack grow"><b>Follow this plan</b><span class="small mut">Today shows its days, and the log its targets.</span></span>
          <input v-model="draft.active" class="switch" type="checkbox" role="switch" />
        </label>
      </section>

      <section v-for="(d, i) in draft.days" :key="i" class="sheet pad day">
        <div class="head">
          <input v-model="d.name" class="input name" aria-label="Day name" />
          <button v-if="draft.days.length > 1" class="round" type="button" :aria-label="`Remove ${d.name}`" @click="removeDay(i)"><Icon name="trash" :size="18" /></button>
        </div>
        <div class="weekdays" role="group" :aria-label="`Weekdays for ${d.name}`">
          <button v-for="n in 7" :key="n" type="button" :aria-pressed="d.weekdays?.includes(n) ?? false" :aria-label="weekdayName(n)" @click="toggleWeekday(d, n)">{{ weekdayName(n).slice(0, 2) }}</button>
        </div>

        <div v-for="(e, j) in d.exercises" :key="j" class="exercise">
          <div class="head">
            <select class="input" :value="e.exercise" aria-label="Machine" @change="pickExercise(e, ($event.target as HTMLSelectElement).value)">
              <option value="" disabled>Pick a machine</option>
              <option v-for="r in exercises" :key="r.key" :value="gym.ref(r)">{{ r.data.name }}{{ r.data.brand ? ` · ${r.data.brand}` : '' }}</option>
            </select>
            <button class="round" type="button" aria-label="Remove the exercise" @click="removeExercise(d, j)"><Icon name="close" :size="18" /></button>
          </div>
          <div class="nums">
            <label class="field"><span>Sets</span><input class="input" inputmode="numeric" :value="e.sets" @change="e.sets = Math.round(num($event, 3)!)" /></label>
            <label class="field"><span>Reps from</span><input class="input" inputmode="numeric" :value="e.repsMin" @change="e.repsMin = Math.round(num($event, 8)!)" /></label>
            <label class="field"><span>to</span><input class="input" inputmode="numeric" :value="e.repsMax ?? ''" @change="e.repsMax = num($event)" /></label>
            <label class="field"><span>Start kg</span><input class="input" inputmode="decimal" :value="e.weight ?? ''" placeholder="last" @change="e.weight = num($event)" /></label>
            <label class="field"><span>Step kg</span><input class="input" inputmode="decimal" :value="e.increment ?? ''" @change="e.increment = num($event)" /></label>
            <label class="field"><span>Rest s</span><input class="input" inputmode="numeric" :value="e.restSeconds ?? ''" @change="e.restSeconds = num($event)" /></label>
          </div>
          <div class="segment curves" role="group" aria-label="Curve">
            <button v-for="c in CURVES" :key="c.curve" type="button" :aria-pressed="e.curve === c.curve" @click="setCurve(e, c.curve)">{{ curveTitle[c.curve].split(' ')[0] }}</button>
          </div>
          <label v-if="e.curve === 'Percent'" class="field"><span>Percent a week</span><input class="input" inputmode="decimal" :value="e.percent ?? 2" @change="e.percent = num($event, 2)" /></label>
        </div>

        <button class="btn quiet" type="button" :disabled="!exercises.length" @click="addExercise(d)"><Icon name="plus" :size="18" />Add an exercise</button>
        <p v-if="!exercises.length" class="small mut" style="margin:0"><a href="#/scan">Scan a machine</a> or <a href="#/machines">add one by hand</a> first.</p>
      </section>

      <button class="btn quiet block" type="button" @click="addDay"><Icon name="plus" :size="18" />Add a day</button>
      <p v-if="tried && problem" class="notice" role="alert">{{ problem }}</p>
      <button class="btn primary block" type="button" @click="save">Save the plan</button>
      <button v-if="row" class="btn ghost danger" type="button" @click="remove">{{ confirmDelete ? 'Tap again to delete the plan' : 'Delete this plan' }}</button>
    </template>
  </main>
</template>

<style scoped>
.page { gap: 14px; padding-bottom: calc(env(safe-area-inset-bottom) + 40px); }
.strong { font-weight: 600; }
.save { min-height: 40px; padding: 8px 18px; font-size: 15px; }
.form, .day { display: flex; flex-direction: column; gap: 14px; }
.name { font: 700 22px/1 var(--display); background: none; border-color: transparent; padding-left: 0; }
.name:focus { padding-left: 14px; }
.weekdays { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
.weekdays button { padding: 10px 0; border-radius: 12px; background: var(--alt); color: var(--mut); font-weight: 700; font-size: 13px; }
.weekdays button[aria-pressed='true'] { background: var(--volt); color: var(--volt-ink); }
.exercise { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 18px; background: var(--alt); }
.exercise .input { background: var(--sheet); }
.exercise .round { background: var(--raised); }
.nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.nums .input { padding: 10px 12px; min-height: 44px; }
.curves { background: var(--sheet); display: grid; grid-template-columns: repeat(4, 1fr); }
.curves button[aria-pressed='true'] { background: var(--volt); color: var(--volt-ink); }
.switch-row { display: flex; align-items: center; gap: 12px; }
.switch-row .grow { flex: 1; }
.danger { color: var(--coral); align-self: center; }
@media (min-width: 720px) { .nums { grid-template-columns: repeat(6, 1fr); } }
</style>
