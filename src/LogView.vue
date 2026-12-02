<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Icon from './Icon.vue'
import { roundTo, weight } from './curves'
import { ordered, type Gym } from './store'
import { bodyOf, curveName, machineLabel, minutes, plannedFor, prescription, scheme, startWorkout, targetFor } from './training'

const props = defineProps<{ gym: Gym, exerciseKey?: string }>()
const row = computed(() => props.gym.exerciseRows.value.find((e) => e.key === props.exerciseKey))
const workout = computed(() => props.gym.current.value)
// Opening an exercise starts a workout when none is under way.
watch([row, workout], ([r, w]) => { if (r && !w) startWorkout(props.gym, plannedFor(props.gym, r)?.day) }, { immediate: true })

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

const kg = ref(0)
const reps = ref(0)
// The pickers start at today's target, then at what the last set was.
watch([target, () => done.value.length], () => {
  const prev = done.value.at(-1)
  kg.value = prev?.weight ?? target.value?.weight ?? 0
  reps.value = prev ? prev.reps : target.value?.reps ?? 10
}, { immediate: true })

const setNumber = computed(() => done.value.length + 1)
const lastSame = computed(() => last.value?.[done.value.length] ?? last.value?.at(-1))

function step(which: 'kg' | 'reps', by: number) {
  if (which === 'kg') kg.value = Math.max(0, roundTo(kg.value + by, inc.value))
  else reps.value = Math.max(0, reps.value + by)
}
function typed(which: 'kg' | 'reps', event: Event) {
  const value = Number((event.target as HTMLInputElement).value.replace(',', '.'))
  if (!Number.isFinite(value) || value < 0) return
  if (which === 'kg') kg.value = Math.round(value * 100) / 100
  else reps.value = Math.round(value)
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
  if (!w || !row.value || reps.value < 1) return
  const sets = ordered(w.data.sets)
  props.gym.workouts.update(w.key, {
    sets: [...sets, { exercise: ref_.value, name: row.value.data.name, position: (sets.at(-1)?.position ?? 0) + 1, reps: reps.value, weight: kg.value, unit: row.value.data.unit ?? 'kg', endTime: new Date().toISOString() }],
  })
  restUntil.value = Date.now() + restTotal.value * 1000
}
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
const enough = computed(() => done.value.length >= (p.value?.sets ?? 3))
function finish() {
  if (workout.value) props.gym.workouts.update(workout.value.key, { endTime: new Date().toISOString() })
  location.hash = `#/progress/${encodeURIComponent(row.value?.key ?? '')}`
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
      <span class="pill line"><Icon name="timer" :size="16" />{{ workout ? minutes(workout.data.startTime, new Date(now).toISOString()) : '0:00' }}</span>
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
        <div v-for="(s, i) in done" :key="s.position" class="row">
          <span class="n">{{ i + 1 }}</span>
          <span class="num set grow">{{ weight(s.weight) }} kg <span class="x">×</span> {{ s.reps }}</span>
          <span class="ok"><Icon name="check" :size="16" :stroke="2.6" /></span>
        </div>
      </section>

      <section class="sheet now" :aria-label="`Set ${setNumber}`">
        <div class="head"><b>Set {{ setNumber }}</b><span v-if="lastSame" class="mut small">Last time {{ weight(lastSame.weight) }} kg × {{ lastSame.reps }}</span><a v-else-if="target.basis" class="mut small basis" :href="`#/you/${encodeURIComponent(row.key)}`">{{ target.basis }}</a></div>
        <div class="pickers">
          <div class="picker">
            <div class="top"><span>Weight</span><span>{{ row.data.unit ?? 'kg' }}</span></div>
            <input class="value" inputmode="decimal" :value="weight(kg)" aria-label="Weight" @change="typed('kg', $event)" />
            <div class="steps"><button type="button" @click="step('kg', -inc)">−{{ weight(inc) }}</button><button type="button" @click="step('kg', inc)">+{{ weight(inc) }}</button></div>
          </div>
          <div class="picker">
            <div class="top"><span>Reps</span><span>reps</span></div>
            <input class="value" inputmode="numeric" :value="reps" aria-label="Reps" @change="typed('reps', $event)" />
            <div class="steps"><button type="button" @click="step('reps', -1)">−1</button><button type="button" @click="step('reps', 1)">+1</button></div>
          </div>
        </div>
        <button class="btn primary block" type="button" @click="complete"><Icon name="check" :size="18" :stroke="2.6" />Done, start rest</button>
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
        <a class="pill scan" href="#/scan" @click.stop><Icon name="scan" :size="16" />Scan</a>
      </a>
      <button v-if="enough && !nextUp" class="btn quiet block" type="button" @click="finish">Finish workout</button>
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
.scan { background: var(--ink); color: var(--bg); text-decoration: none; }
.empty h2 { margin: 0; }
</style>
