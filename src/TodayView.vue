<script setup lang="ts">
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import StateChip from './StateChip.vue'
import StateMark from './StateMark.vue'
import { addSamples } from './samples'
import { dayStatus } from './states'
import { monday, nextDay, ordered, planWeek, sameDay, type Gym } from './store'
import { endWorkout, minutes, onMachine, resumeHash, scheme, startWorkout, summary, targetFor } from './training'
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

// Figma round v141: each day of the week carries the one state mark: planned, in progress, done or missed.
const week = computed(() => {
  const start = monday(today)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    const status = dayStatus(props.gym, date, today)
    return { letter: date.toLocaleDateString('en-GB', { weekday: 'narrow' }), n: date.getDate(), today: sameDay(date, today), state: status.state }
  })
})

// The day the workout under way follows, else the next plan day.
const liveDay = computed(() => current.value ? plan.value?.data.days?.find((d) => d.name === current.value?.data.day) : undefined)
const shownDay = computed(() => (current.value ? liveDay.value : next.value?.day))
const on = computed(() => onMachine(current.value?.data.startTime))
const items = computed(() => ordered(shownDay.value?.exercises).map((p) => {
  const row = props.gym.exercise(p.exercise)
  const sets = row && current.value ? (current.value.data.sets ?? []).filter((s) => s.exercise === props.gym.ref(row)) : []
  const now = !!row && on.value?.exercise === row.key
  const state = !current.value ? undefined : now ? 'live' as const : sets.length ? 'done' as const : 'planned' as const
  const top = sets.reduce((m, s) => Math.max(m, s.weight ?? 0), 0)
  return { p, row, sets, state, top, target: row ? targetFor(props.gym, row) : undefined }
}))
const weekOfPlan = computed(() => plan.value ? planWeek(plan.value.data) + 1 : 0)
const doneSets = computed(() => current.value?.data.sets?.length ?? 0)
const machinesDone = computed(() => new Set((current.value?.data.sets ?? []).map((s) => s.exercise)).size)
const muscles = computed(() => {
  const all = items.value.flatMap((i) => i.row?.data.muscles ?? [])
  const unique = [...new Set(all)].slice(0, 3)
  return unique.length ? unique.map((m, i) => (i ? m.toLowerCase() : m)).join(', ').replace(/, ([^,]*)$/, ' and $1') : next.value?.day.name
})
const resumeTo = computed(() => {
  const hash = resumeHash(props.gym, liveDay.value)
  return hash.startsWith('#/log/') ? props.gym.exercise(decodeURIComponent(hash.slice(6)))?.data.name : undefined
})
const started = computed(() => current.value ? new Date(current.value.data.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '')

function start() {
  if (current.value) { location.hash = resumeHash(props.gym, liveDay.value); return }
  startWorkout(props.gym, next.value?.day)
  location.hash = resumeHash(props.gym, next.value?.day)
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
const nextWhen = computed(() => next.value ? (isToday.value ? 'Today' : next.value.date.toLocaleDateString('en-GB', { weekday: 'long' })) : '')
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
      <div v-for="d in week" :key="d.n" class="day" :class="{ today: d.today }" :data-state="d.state">
        <span class="tiny mut">{{ d.letter }}</span>
        <span class="num">{{ d.n }}</span>
        <StateMark v-if="d.state" :state="d.state" :size="d.state === 'done' ? 14 : 10" />
        <i v-else class="none"></i>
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

    <!-- In progress: the one volt card, the thing to do now. -->
    <section v-else-if="current" class="hero live" aria-label="Workout in progress">
      <div class="hero-top"><StateChip state="live" :detail="minutes(current.data.startTime)" on-volt /><span class="dim">started {{ started }}</span></div>
      <h2 class="display big">{{ current.data.name }}</h2>
      <div v-if="items.length" class="segments" aria-hidden="true">
        <i v-for="i in items" :key="i.p.position" :class="i.state"></i>
      </div>
      <span class="hero-meta">{{ machinesDone }} of {{ items.length || machinesDone }} {{ (items.length || machinesDone) === 1 ? 'machine' : 'machines' }} · {{ doneSets }} {{ doneSets === 1 ? 'set' : 'sets' }}</span>
      <button class="btn dark block" type="button" @click="start">{{ resumeTo ? `Continue on ${resumeTo}` : 'Continue workout' }}</button>
      <button class="btn ghost on-volt" type="button" @click="finish">Finish workout</button>
    </section>

    <!-- Done: quiet, ink check, no volt. -->
    <a v-if="doneToday && doneSummary" class="sheet done-today" :href="`#/done/${encodeURIComponent(doneToday.key)}`">
      <div class="done-top"><StateChip state="done" :detail="doneSummary.minutes" /><span class="mut small">See workout <Icon name="chev" :size="14" /></span></div>
      <h2 class="display mid">{{ doneToday.data.name ?? 'Workout' }}</h2>
      <div class="done-figures">
        <div><b class="num">{{ doneSummary.sets }}</b><span class="tiny mut">sets</span></div>
        <div><b class="num">{{ doneSummary.machines.length }}</b><span class="tiny mut">{{ doneSummary.machines.length === 1 ? 'machine' : 'machines' }}</span></div>
        <div><b class="num">{{ doneSummary.lifted.toLocaleString('en-GB') }}</b><span class="tiny mut">kg lifted</span></div>
      </div>
    </a>

    <h2 v-if="!empty && !current && next && doneToday" class="section">Next up</h2>
    <!-- Planned: an outlined card; volt only on the button. -->
    <section v-if="!empty && !current && next" class="sheet planned-card" :class="{ later: !isToday }">
      <div class="hero-top"><StateChip state="planned" :detail="nextWhen" /><span v-if="plan" class="mut small">week {{ weekOfPlan }} of {{ plan.data.weeks ?? '…' }}</span></div>
      <div class="stack">
        <span v-if="muscles !== next.day.name" class="mut small strong">{{ next.day.name }}</span>
        <h2 class="display big">{{ muscles }}</h2>
      </div>
      <div class="chips">
        <span v-for="i in items.slice(0, 3)" :key="i.p.position" class="pill">{{ i.p.name ?? i.row?.data.name }}</span>
        <span v-if="items.length > 3" class="pill">+{{ items.length - 3 }}</span>
      </div>
      <button class="btn block" :class="isToday ? 'primary' : 'quiet'" type="button" @click="start">{{ isToday ? 'Start workout' : 'Start it today' }}</button>
    </section>

    <section v-else-if="!empty && !current" class="sheet empty">
      <h2 class="display">Nothing planned this week</h2>
      <p class="mut" style="margin:0">Give a plan's days a weekday, or start a free workout by scanning a machine.</p>
      <a class="btn primary block" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
    </section>

    <template v-if="items.length">
      <h2 class="section">{{ current ? 'In this workout' : isToday ? 'Today’s machines' : `${nextWhen}’s machines` }}</h2>
      <div class="list">
        <a v-for="i in items" :key="i.p.position" class="row" :class="{ now: i.state === 'live' }" :href="i.row ? `#/log/${encodeURIComponent(i.row.key)}` : '#/machines'">
          <span v-if="i.state" class="row-mark"><StateMark :state="i.state" :size="i.state === 'done' ? 20 : 14" /></span>
          <div class="grow stack">
            <span class="title">{{ i.p.name ?? i.row?.data.name ?? 'Missing exercise' }}</span>
            <span class="meta">
              <template v-if="i.state === 'done'">{{ i.sets.length }} {{ i.sets.length === 1 ? 'set' : 'sets' }} · top {{ weight(i.top) }} kg</template>
              <template v-else-if="i.state === 'live'">On it now · {{ i.sets.length }} of {{ i.p.sets }} sets</template>
              <template v-else>{{ [i.row?.data.brand, i.row?.data.line].filter(Boolean).join(' ') || 'Free exercise' }} · {{ scheme(i.p) }}</template>
            </span>
          </div>
          <span v-if="i.target && i.state !== 'done'" class="num target">{{ weight(i.target.weight) }} kg</span>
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
.day.today { background: var(--sheet); outline: 1px solid var(--line); }
.day .none { width: 14px; height: 14px; }
.day[data-state='done'] .num { color: var(--mut); }
.hero-top { display: flex; justify-content: space-between; align-items: center; font-weight: 600; font-size: 14px; gap: 8px; }
.hero { background: var(--volt); color: var(--volt-ink); border-radius: 28px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.hero .dim { color: #3b4a12; }
.hero .big { font-size: 34px; margin: 0; }
.hero-meta { font-weight: 600; font-size: 14px; color: #3b4a12; margin-top: -6px; }
.segments { display: flex; gap: 6px; }
.segments i { flex: 1; height: 8px; border-radius: 4px; background: rgb(18 26 5 / 16%); }
.segments i.done { background: var(--volt-ink); }
.segments i.live { background: repeating-linear-gradient(-45deg, var(--volt-ink) 0 4px, rgb(18 26 5 / 45%) 4px 8px); }
.btn.on-volt { color: #3b4a12; align-self: center; }
.planned-card { display: flex; flex-direction: column; gap: 14px; padding: 20px; border-radius: 28px; outline: 1.5px solid var(--volt-line); }
.planned-card .big { font-size: 32px; margin: 0; }
.planned-card.later { outline-color: var(--line); }
.planned-card.later .big { font-size: 26px; }
.done-today { display: flex; flex-direction: column; gap: 10px; padding: 18px 20px; text-decoration: none; color: var(--ink); border-radius: 24px; }
.done-top { display: flex; justify-content: space-between; align-items: center; }
.done-top .small { display: inline-flex; align-items: center; gap: 2px; }
.done-today .mid { font-size: 26px; margin: 0; }
.done-figures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.done-figures div { display: flex; align-items: baseline; gap: 6px; }
.done-figures b { font-size: 22px; }
.strong { font-weight: 600; }
.target { font-size: 22px; }
.empty h2 { margin: 0; }
.row-mark { display: grid; place-items: center; width: 22px; flex: none; }
.row.now { background: var(--volt-soft); }
</style>
