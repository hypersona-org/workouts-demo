<script setup lang="ts">
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import { addSamples } from './samples'
import { dayOn, isoDay, monday, nextDay, ordered, planWeek, sameDay, type Gym } from './store'
import { endWorkout, minutes, onMachine, scheme, startWorkout, summary, targetFor } from './training'
import { weight } from './curves'

const props = defineProps<{ gym: Gym }>()
const today = new Date()
const plan = computed(() => props.gym.activePlan.value)
const current = computed(() => props.gym.current.value)
// Figma round v140: a workout finished today shows first, and the plan moves on to the next day.
const doneToday = computed(() => current.value ? undefined : [...props.gym.workoutRows.value].reverse()
  .find((w) => w.data.endTime && sameDay(new Date(w.data.startTime), today) && (w.data.sets?.length ?? 0) > 0))
const doneSummary = computed(() => (doneToday.value ? summary(props.gym, doneToday.value.data) : undefined))
const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
const next = computed(() => nextDay(plan.value?.data, doneToday.value ? tomorrow : today))
const isToday = computed(() => next.value && sameDay(next.value.date, today))
const dayLabel = today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

const week = computed(() => {
  const start = monday(today)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    const done = props.gym.workoutRows.value.some((w) => sameDay(new Date(w.data.startTime), date) && (w.data.sets?.length ?? 0) > 0)
    const planned = !!dayOn(plan.value?.data, date)
    return { letter: date.toLocaleDateString('en-GB', { weekday: 'narrow' }), n: date.getDate(), today: sameDay(date, today), done, planned, past: date < today && !sameDay(date, today) }
  })
})

const items = computed(() => ordered(next.value?.day.exercises).map((p) => {
  const row = props.gym.exercise(p.exercise)
  return { p, row, target: row ? targetFor(props.gym, row) : undefined }
}))
const weekOfPlan = computed(() => plan.value ? planWeek(plan.value.data) + 1 : 0)
const doneSets = computed(() => current.value?.data.sets?.length ?? 0)
const muscles = computed(() => {
  const all = items.value.flatMap((i) => i.row?.data.muscles ?? [])
  const unique = [...new Set(all)].slice(0, 3)
  return unique.length ? unique.map((m, i) => (i ? m.toLowerCase() : m)).join(', ').replace(/, ([^,]*)$/, ' and $1') : next.value?.day.name
})

function start() {
  // A workout under way goes back to the machine the person was on.
  const on = onMachine(current.value?.data.startTime)
  const machine = on && props.gym.exercise(on.exercise)
  if (machine) { location.hash = `#/log/${encodeURIComponent(machine.key)}`; return }
  if (!current.value) startWorkout(props.gym, next.value?.day)
  const first = items.value.find((i) => i.row && !(current.value?.data.sets ?? []).some((s) => s.exercise === props.gym.ref(i.row!)))
  location.hash = first?.row ? `#/log/${encodeURIComponent(first.row.key)}` : '#/scan'
}
function finish() {
  if (current.value) location.hash = endWorkout(props.gym, current.value.key, current.value.data)
}
const adding = ref(false)
async function samples() {
  adding.value = true
  try { await addSamples(props.gym) } finally { adding.value = false }
}
const empty = computed(() => props.gym.exerciseRows.value.length === 0 && props.gym.planRows.value.length === 0)
void isoDay
</script>

<template>
  <main class="page">
    <header class="head">
      <div class="stack">
        <span class="mut small">{{ dayLabel }}</span>
        <h1 class="display">Today</h1>
      </div>
      <div class="end">
        <span v-if="gym.pending.value" class="pill line small" title="Saved on this phone, sent when it is back online">{{ gym.pending.value }} waiting to sync</span>
        <a class="round you" href="#/you" aria-label="About you"><Icon name="you" :size="20" /></a>
      </div>
    </header>

    <section class="week" aria-label="This week">
      <div v-for="d in week" :key="d.n" class="day" :class="{ today: d.today }">
        <span class="tiny mut">{{ d.letter }}</span>
        <span class="num">{{ d.n }}</span>
        <i :class="d.done ? 'done' : d.planned ? 'plan' : ''"></i>
      </div>
    </section>

    <section v-if="empty" class="sheet empty">
      <h2 class="display">Start with a plan</h2>
      <p class="mut" style="margin:0">Scan the first machine you use, make a plan, or look around with a sample plan and eight weeks of made-up workouts.</p>
      <button class="btn primary block" type="button" :disabled="adding" @click="samples">{{ adding ? 'Adding…' : 'Add a sample plan' }}</button>
      <div class="grid2" style="width:100%">
        <a class="btn quiet" href="#/scan"><Icon name="scan" :size="18" />Scan</a>
        <a class="btn quiet" href="#/plan/new"><Icon name="plus" :size="18" />New plan</a>
      </div>
    </section>

    <section v-else-if="current" class="hero">
      <div class="hero-top"><span>{{ current.data.name }} · started {{ new Date(current.data.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }}</span><span class="dim">{{ minutes(current.data.startTime) }}</span></div>
      <h2 class="display big">{{ doneSets }} {{ doneSets === 1 ? 'set' : 'sets' }} done</h2>
      <button class="btn dark block" type="button" @click="start">Continue workout</button>
      <button class="btn ghost on-volt" type="button" @click="finish">Finish workout</button>
    </section>

    <a v-if="doneToday && doneSummary" class="sheet done-today" :href="`#/done/${encodeURIComponent(doneToday.key)}`">
      <span class="done-mark"><Icon name="check" :size="18" :stroke="2.6" /></span>
      <div class="stack grow">
        <span class="strong">{{ doneToday.data.name ?? 'Workout' }} done</span>
        <span class="mut small">{{ doneSummary.minutes }} · {{ doneSummary.sets }} sets on {{ doneSummary.machines.length }} {{ doneSummary.machines.length === 1 ? 'machine' : 'machines' }} · {{ doneSummary.lifted.toLocaleString('en-GB') }} kg</span>
      </div>
      <Icon name="chev" class="sub" :size="18" />
    </a>

    <section v-if="!empty && !current && next" class="hero">
      <div class="hero-top"><span>{{ next.day.name }}<template v-if="plan"> · week {{ weekOfPlan }} of {{ plan.data.weeks ?? '…' }}</template></span><span class="dim">{{ isToday ? 'today' : next.date.toLocaleDateString('en-GB', { weekday: 'long' }) }}</span></div>
      <h2 class="display big">{{ muscles }}</h2>
      <div class="chips">
        <span v-for="i in items.slice(0, 3)" :key="i.p.position" class="pill hero-chip">{{ i.p.name ?? i.row?.data.name }}</span>
        <span v-if="items.length > 3" class="pill hero-chip">+{{ items.length - 3 }}</span>
      </div>
      <button class="btn dark block" type="button" @click="start">{{ isToday ? 'Start workout' : 'Start it today' }}</button>
    </section>

    <section v-else-if="!empty && !current" class="sheet empty">
      <h2 class="display">Nothing planned this week</h2>
      <p class="mut" style="margin:0">Give a plan's days a weekday, or start a free workout by scanning a machine.</p>
      <a class="btn primary block" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
    </section>

    <template v-if="items.length">
      <h2 class="section">{{ current ? 'Planned today' : 'In this workout' }}</h2>
      <div class="list">
        <a v-for="i in items" :key="i.p.position" class="row" :href="i.row ? `#/log/${encodeURIComponent(i.row.key)}` : '#/machines'">
          <div class="grow stack">
            <span class="title">{{ i.p.name ?? i.row?.data.name ?? 'Missing exercise' }}</span>
            <span class="meta">{{ [i.row?.data.brand, i.row?.data.line].filter(Boolean).join(' ') || 'Free exercise' }} · {{ scheme(i.p) }}</span>
          </div>
          <span v-if="i.target" class="num target">{{ weight(i.target.weight) }} kg</span>
          <Icon name="chev" class="sub" :size="18" />
        </a>
      </div>
    </template>
  </main>
</template>

<style scoped>
.end { display: flex; align-items: center; gap: 8px; }
.you { text-decoration: none; color: var(--ink); }
@media (min-width: 960px) { .you { display: none; } }
.week { display: flex; justify-content: space-between; }
.day { width: 46px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 0; border-radius: 16px; }
.day .num { font-size: 20px; }
.day.today { background: var(--sheet); outline: 1px solid var(--volt); }
.day i { width: 6px; height: 6px; border-radius: 3px; background: var(--alt); }
.day i.plan { background: var(--volt); }
.day i.done { background: var(--mut); }
.hero { background: var(--volt); color: var(--volt-ink); border-radius: 28px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.hero-top { display: flex; justify-content: space-between; font-weight: 600; font-size: 14px; }
.hero .dim { color: #3b4a12; }
.hero .big { font-size: 32px; }
.hero-chip { background: #b2dd4e; color: var(--volt-ink); font-size: 12px; padding: 5px 10px; }
.on-volt { color: #3b4a12; align-self: center; }
.target { font-size: 22px; }
.empty h2 { margin: 0; }
.done-today { display: flex; align-items: center; gap: 12px; padding: 14px 16px; text-decoration: none; outline: 1.5px solid var(--volt-line); }
.done-today .grow { flex: 1; min-width: 0; }
.strong { font-weight: 600; }
.done-mark { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 999px; background: var(--volt); color: var(--volt-ink); flex: none; }
</style>
