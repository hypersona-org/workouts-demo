<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Icon from './Icon.vue'
import SetSheet from './SetSheet.vue'
import StateChip from './StateChip.vue'
import { roundTo, weight } from './curves'
import { ordered, type Gym } from './store'
import { bodyOf, curveName, endWorkout, keepOnMachine, machineLabel, minutes, onMachine, plannedFor, prescription, scheme, startWorkout, summary, targetFor } from './training'

const props = defineProps<{ gym: Gym, exerciseKey?: string }>()
const row = computed(() => props.gym.exercise(props.exerciseKey))
const workout = computed(() => props.gym.current.value)
// Opening an exercise starts a workout when none is under way: once, and only after this device's workouts are loaded,
// or a reload would start a second, empty workout that hides the one with the sets.
const loaded = ref(false)
props.gym.workouts.ready.then(() => { loaded.value = true }, () => { loaded.value = true })
// Settled once the workouts are loaded: either one was already under way, or this page starts it. Either way, a
// workout that ends while this page is open (End workout) must not start another, empty one.
let settled = false
watch([row, workout, loaded], ([r, w, l]) => {
  if (!r || !l || settled) return
  settled = true
  if (w) return
  startWorkout(props.gym, plannedFor(props.gym, r)?.day)
}, { immediate: true })

const planned = computed(() => (row.value ? plannedFor(props.gym, row.value) : undefined))
const p = computed(() => (row.value ? prescription(props.gym, row.value) : undefined))
const target = computed(() => (row.value ? targetFor(props.gym, row.value, workout.value?.data.startTime) : undefined))
const ref_ = computed(() => (row.value ? props.gym.ref(row.value) : ''))
const refs = computed(() => [row.value?.key, row.value?.resource].filter(Boolean))
const done = computed(() => ordered(workout.value?.data.sets).filter((s) => refs.value.includes(s.exercise)))
const last = computed(() => {
  const sessions = row.value ? props.gym.sessions(row.value).filter((s) => s.date < (workout.value?.data.startTime ?? '~')) : []
  return sessions.at(-1)?.sets
})
const inc = computed(() => p.value?.increment ?? 2.5)

// The first time a machine has no sets and the plan names no weight, Pulse asks once about the body, for a first weight.
const ASKED = 'pulse.asked-about-you'
Promise.all([props.gym.measurements.ready, props.gym.athletes.ready]).then(() => {
  const r = row.value
  if (!r || props.gym.sessions(r).length || p.value?.weight !== undefined || bodyOf(props.gym)) return
  try { if (localStorage.getItem(ASKED)) return; localStorage.setItem(ASKED, '1') } catch { return }
  location.hash = `#/you/${encodeURIComponent(r.key)}`
}).catch(() => undefined)

// The pickers hold what the person sees and types, as text, so a half-typed "62," stays on screen until it is a number.
// They start at today's target, then at what the last set was. A sync can hand the views fresh copies of the same rows
// at any moment, so they are reset only when the exercise or the set changes, or when the target moves before the
// person touched them; a value the person typed or stepped to stays.
const kgText = ref('')
const repsText = ref('')
const edited = ref(false)
const start = computed(() => {
  const prev = done.value.at(-1)
  return { kg: prev?.weight ?? target.value?.weight ?? 0, reps: prev ? prev.reps : target.value?.reps ?? 10 }
})
watch(() => [row.value?.key, done.value.length, start.value.kg, start.value.reps] as const, (now, before) => {
  const moved = !before || now[0] !== before[0] || now[1] !== before[1]
  if (edited.value && !moved) return
  edited.value = false
  kgText.value = weight(now[2])
  repsText.value = String(now[3])
}, { immediate: true })

// Back on this machine in the same workout, before another set was done: what the pickers held comes back.
const kept = onMachine(workout.value?.data.startTime)
if (kept && row.value && kept.exercise === row.value.key && kept.sets === done.value.length && kept.kg !== undefined && kept.reps !== undefined) {
  kgText.value = kept.kg
  repsText.value = kept.reps
  edited.value = true
}
// This machine is the one the workout is on now, so Continue workout on Today opens it again.
watch([() => workout.value?.data.startTime, () => row.value?.key, () => done.value.length, kgText, repsText, edited], ([start, key, sets]) => {
  if (!start || !key) return
  keepOnMachine({ workout: start, exercise: key, sets, ...(edited.value ? { kg: kgText.value, reps: repsText.value } : {}) })
}, { immediate: true })

const parsed = (text: string) => {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) && value >= 0 ? value : undefined
}
const kg = computed(() => { const v = parsed(kgText.value); return v === undefined ? undefined : Math.round(v * 100) / 100 })
const reps = computed(() => { const v = parsed(repsText.value); return v === undefined ? undefined : Math.round(v) })

const setNumber = computed(() => done.value.length + 1)
const lastSame = computed(() => last.value?.[done.value.length] ?? last.value?.at(-1))

function step(which: 'kg' | 'reps', by: number) {
  edited.value = true
  if (which === 'kg') kgText.value = weight(Math.max(0, roundTo((kg.value ?? start.value.kg) + by, inc.value)))
  else repsText.value = String(Math.max(0, (reps.value ?? start.value.reps) + by))
}
function select(event: Event) {
  (event.target as HTMLInputElement).select()
}

// Rest between sets.
const restUntil = ref<number>()
const now = ref(Date.now())
const clock = window.setInterval(() => {
  now.value = Date.now()
  if (restUntil.value && now.value >= restUntil.value) { restUntil.value = undefined; navigator.vibrate?.([80, 60, 80]) }
}, 250)
onBeforeUnmount(() => window.clearInterval(clock))
const restLeft = computed(() => (restUntil.value ? Math.max(0, Math.ceil((restUntil.value - now.value) / 1000)) : 0))
const restTotal = computed(() => planned.value?.planned.restSeconds ?? 90)
const restText = computed(() => `${Math.floor(restLeft.value / 60)}:${String(restLeft.value % 60).padStart(2, '0')}`)

function complete() {
  const w = workout.value
  const r = reps.value
  const k = kg.value
  if (!w || !row.value || r === undefined || r < 1 || k === undefined) return
  const sets = ordered(w.data.sets)
  props.gym.workouts.update(w.key, {
    sets: [...sets, { exercise: ref_.value, name: row.value.data.name, position: (sets.at(-1)?.position ?? 0) + 1, reps: r, weight: k, unit: row.value.data.unit ?? 'kg', endTime: new Date().toISOString() }],
  })
  restUntil.value = Date.now() + restTotal.value * 1000
}
// Figma round v142: a set already done opens to be changed or deleted.
const editing = ref<number>()
function undo() {
  const w = workout.value
  const lastSet = done.value.at(-1)
  if (!w || !lastSet) return
  props.gym.workouts.update(w.key, { sets: ordered(w.data.sets).filter((s) => s.position !== lastSet.position) })
}

// The plan day around this exercise.
const dayItems = computed(() => ordered(planned.value?.day.exercises ?? []))
const place = computed(() => dayItems.value.findIndex((e) => refs.value.includes(e.exercise)) + 1)
const nextUp = computed(() => {
  const sets = workout.value?.data.sets ?? []
  return dayItems.value.map((e) => ({ e, row: props.gym.exercise(e.exercise) }))
    .find(({ e, row: r }) => r && !refs.value.includes(e.exercise) && !sets.some((s) => s.exercise === e.exercise || s.exercise === r.key))
})
// Figma round v140: a workout spans machines. Switch machine lists what is next in the plan day and what was done in
// this workout; End workout ends the whole workout and shows what it came to.
const switching = ref(false)
const upNext = computed(() => {
  const sets = workout.value?.data.sets ?? []
  return dayItems.value.map((e) => ({ e, row: props.gym.exercise(e.exercise) }))
    .filter(({ e, row: r }) => r && !refs.value.includes(e.exercise) && !sets.some((s) => s.exercise === e.exercise || s.exercise === r.key))
    .map(({ e, row: r }) => ({ e, row: r!, target: targetFor(props.gym, r!, workout.value?.data.startTime) }))
})
const usedHere = computed(() => (workout.value ? summary(props.gym, workout.value.data).machines.filter((m) => m.key !== row.value?.key) : []))
function end() {
  const w = workout.value
  if (!w) return
  location.hash = endWorkout(props.gym, w.key, w.data)
}
const tile = computed(() => {
  const c = target.value?.change
  if (c === undefined) return { big: 'Start', small: 'first time' }
  if (c === 0) return { big: '=', small: 'same' }
  return { big: `${c > 0 ? '+' : '−'}${weight(Math.abs(c))}`, small: 'kg' }
})
</script>

<template>
  <main class="page">
    <header class="head">
      <a class="round" href="#/today" aria-label="Back to today"><Icon name="back" /></a>
      <span class="mut small strong">{{ workout?.data.name ?? 'Workout' }}<template v-if="place"> · {{ place }} of {{ dayItems.length }}</template></span>
      <StateChip state="live" :detail="workout ? minutes(workout.data.startTime, new Date(now).toISOString()) : '0:00'" />
    </header>

    <template v-if="row && p && target">
      <div class="stack">
        <h1 class="display">{{ row.data.name }}</h1>
        <span class="mut small">{{ machineLabel(row.data) }} · {{ scheme(p) }} · {{ curveName[p.curve] }}</span>
      </div>

      <section class="sheet suggestion">
        <span class="badge"><b class="num">{{ tile.big }}</b><small>{{ tile.small }}</small></span>
        <p>{{ target.reason }}</p>
      </section>

      <section v-if="done.length" class="list">
        <button v-for="(s, i) in done" :key="s.position" class="row set-row" type="button" :aria-label="`Edit set ${i + 1}, ${weight(s.weight)} kg × ${s.reps}`" @click="editing = s.position">
          <span class="n">{{ i + 1 }}</span>
          <span class="num set grow">{{ weight(s.weight) }} kg <span class="x">×</span> {{ s.reps }}</span>
          <span class="edit mut"><Icon name="edit" :size="16" /></span>
        </button>
      </section>

      <section class="sheet now" :aria-label="`Set ${setNumber}`">
        <div class="head"><b>Set {{ setNumber }}</b><span v-if="lastSame" class="mut small">Last time {{ weight(lastSame.weight) }} kg × {{ lastSame.reps }}</span><a v-else-if="target.basis" class="mut small basis" :href="`#/you/${encodeURIComponent(row.key)}`">{{ target.basis }}</a></div>
        <div class="pickers">
          <div class="picker">
            <div class="top"><span>Weight</span><span>{{ row.data.unit ?? 'kg' }}</span></div>
            <input v-model="kgText" class="value" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="Weight" :aria-invalid="kg === undefined" @input="edited = true" @focus="select" />
            <div class="steps"><button type="button" @click="step('kg', -inc)">−{{ weight(inc) }}</button><button type="button" @click="step('kg', inc)">+{{ weight(inc) }}</button></div>
          </div>
          <div class="picker">
            <div class="top"><span>Reps</span><span>reps</span></div>
            <input v-model="repsText" class="value" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" aria-label="Reps" :aria-invalid="reps === undefined || reps < 1" @input="edited = true" @focus="select" />
            <div class="steps"><button type="button" @click="step('reps', -1)">−1</button><button type="button" @click="step('reps', 1)">+1</button></div>
          </div>
        </div>
        <button class="btn primary block" type="button" :disabled="kg === undefined || reps === undefined || reps < 1" @click="complete"><Icon name="check" :size="18" :stroke="2.6" />Done, start rest</button>
        <button v-if="done.length" class="btn ghost" type="button" @click="undo">Undo the last set</button>
      </section>

      <section v-if="restUntil" class="rest">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" stroke="var(--raised)" stroke-width="4" fill="none" /><circle cx="14" cy="14" r="11" stroke="var(--sky)" stroke-width="4" fill="none" stroke-linecap="round" :stroke-dasharray="`${69.1 * (restLeft / restTotal)} 69.1`" transform="rotate(-90 14 14)" /></svg>
        <span class="grow strong">Rest after set {{ done.length }}</span>
        <button class="btn ghost" type="button" @click="restUntil = undefined">Skip</button>
        <span class="num sky clock">{{ restText }}</span>
      </section>

      <a v-if="nextUp" class="sheet next" :href="`#/log/${encodeURIComponent(nextUp.row!.key)}`">
        <div class="stack grow"><span class="tiny mut">Next</span><span class="strong">{{ nextUp.row!.data.name }}<template v-if="nextUp.row!.data.brand"> · {{ nextUp.row!.data.brand }}</template></span></div>
        <Icon name="chev" class="sub" :size="18" />
      </a>
      <div class="workout-actions">
        <button class="btn quiet" type="button" @click="switching = true"><Icon name="machines" :size="18" />Switch machine</button>
        <button class="btn quiet" type="button" @click="end">End workout</button>
      </div>

      <SetSheet v-if="editing !== undefined && workout" :gym="gym" :workout-key="workout.key" :position="editing" @close="editing = undefined" />
      <div v-if="switching" class="scrim" @click.self="switching = false">
        <section class="panel" role="dialog" aria-label="Switch machine">
          <div class="grab"></div>
          <div class="stack">
            <h2 class="display">Switch machine</h2>
            <span class="mut small">The sets you did stay in this workout.</span>
          </div>
          <template v-if="upNext.length">
            <h3 class="section">Up next in {{ planned?.day.name }}</h3>
            <div class="list alt">
              <a v-for="u in upNext" :key="u.row.key" class="row" :href="`#/log/${encodeURIComponent(u.row.key)}`">
                <div class="grow stack"><span class="title">{{ u.row.data.name }}</span><span class="meta">{{ machineLabel(u.row.data) }} · {{ scheme(u.e) }}</span></div>
                <span class="num target">{{ weight(u.target.weight) }} kg</span>
                <Icon name="chev" class="sub" :size="18" />
              </a>
            </div>
          </template>
          <template v-if="usedHere.length">
            <h3 class="section">Done in this workout</h3>
            <div class="list alt">
              <a v-for="m in usedHere" :key="m.name" class="row" :href="m.key ? `#/log/${encodeURIComponent(m.key)}` : '#/today'">
                <div class="grow stack"><span class="title">{{ m.name }}</span><span class="meta">{{ m.sets.length }} {{ m.sets.length === 1 ? 'set' : 'sets' }} · last {{ weight(m.sets.at(-1)!.weight) }} kg × {{ m.sets.at(-1)!.reps }}</span></div>
                <span class="ok"><Icon name="check" :size="16" :stroke="2.6" /></span>
              </a>
            </div>
          </template>
          <a class="btn primary block" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
          <button class="btn ghost" type="button" @click="switching = false">Stay on {{ row.data.name.toLowerCase() }}</button>
        </section>
      </div>
    </template>

    <section v-else class="sheet empty">
      <h2 class="display">This exercise isn’t here</h2>
      <p class="mut" style="margin:0">It may still be loading, or it was deleted on another device.</p>
      <a class="btn primary" href="#/scan">Scan a machine</a>
    </section>
  </main>
</template>

<style scoped>
.page { padding-bottom: calc(env(safe-area-inset-bottom) + 32px); gap: 14px; }
.strong { font-weight: 600; }
.suggestion { display: flex; gap: 12px; align-items: center; padding: 14px; border-radius: 20px; }
.suggestion p { margin: 0; font-size: 14px; line-height: 1.35; }
.badge { display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 58px; padding: 8px 10px; border-radius: 14px; background: var(--volt); color: var(--volt-ink); }
.badge b { font-size: 22px; line-height: 1; }
.badge small { font-size: 11px; font-weight: 600; white-space: nowrap; }
.n { display: inline-grid; place-items: center; min-width: 26px; height: 22px; padding: 0 8px; border-radius: 999px; background: var(--alt); color: var(--mut); font-weight: 700; font-size: 13px; }
.set { font-size: 22px; font-weight: 600; }
.x { color: var(--mut); padding: 0 4px; }
.ok { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 999px; background: var(--volt-soft); color: var(--volt); }
.now { padding: 16px; border-radius: 24px; outline: 1.5px solid var(--volt); display: flex; flex-direction: column; gap: 14px; }
.now .head b { font-size: 15px; }
.basis { text-decoration: none; }
.pickers { display: flex; gap: 10px; }
.rest { display: flex; align-items: center; gap: 10px; padding: 8px 16px; border-radius: 999px; background: var(--alt); }
.rest .grow { flex: 1; }
.clock { font-size: 22px; }
.next { display: flex; align-items: center; gap: 12px; padding: 14px 16px; text-decoration: none; }
.next .grow { flex: 1; }
.workout-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.workout-actions .btn { padding: 14px 12px; white-space: nowrap; }
.list.alt { background: var(--alt); }
.panel h2 { font-size: 30px; }
.set-row { width: 100%; text-align: left; background: none; color: inherit; font: inherit; }
.edit { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 999px; background: var(--alt); }
.target { font-size: 20px; }
.empty h2 { margin: 0; }
</style>
