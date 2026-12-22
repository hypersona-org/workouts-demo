<script setup lang="ts">
import { computed, ref } from 'vue'
import DayView from './DayView.vue'
import Icon from './Icon.vue'
import LastTime from './LastTime.vue'
import StateChip from './StateChip.vue'
import StateMark from './StateMark.vue'
import { addSamples } from './samples'
import { dayKey, dayStatus, workoutsOn } from './states'
import { monday, nextDay, ordered, planWeek, sameDay, type Gym } from './store'
import { endWorkout, minutes, onMachine, resumeHash, scheme, startWorkout, summary, targetFor } from './training'
import { weight } from './curves'
import { useWide } from './wide'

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
// Figma round v142: arrows and a swipe move between weeks, and a picked day shows under the strip.
const weekOffset = ref(0)
// The day picked in the strip; its plan and workouts show under the strip. Today shows the usual cards.
const picked = ref<string>()
const pickedOther = computed(() => (picked.value && picked.value !== dayKey(today) ? picked.value : undefined))
function pick(key: string) { picked.value = picked.value === key || key === dayKey(today) ? undefined : key }
const week = computed(() => {
  const start = monday(today)
  start.setDate(start.getDate() + weekOffset.value * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    const status = dayStatus(props.gym, date, today)
    const count = workoutsOn(props.gym, date).length
    return { letter: date.toLocaleDateString('en-GB', { weekday: 'narrow' }), n: date.getDate(), key: dayKey(date), today: sameDay(date, today), state: status.state, more: count > 1 }
  })
})
const weekLabel = computed(() => {
  if (weekOffset.value === 0) return 'This week'
  if (weekOffset.value === -1) return 'Last week'
  if (weekOffset.value === 1) return 'Next week'
  const first = monday(today); first.setDate(first.getDate() + weekOffset.value * 7)
  const last = new Date(first); last.setDate(first.getDate() + 6)
  const f = (d: Date, month: boolean) => d.toLocaleDateString('en-GB', month ? { day: 'numeric', month: 'short' } : { day: 'numeric' })
  return `${f(first, first.getMonth() !== last.getMonth())} – ${f(last, true)}`
})
let touchX: number | undefined
const swipeStart = (e: TouchEvent) => { touchX = e.touches[0]?.clientX }
function swipeEnd(e: TouchEvent) {
  const x = e.changedTouches[0]?.clientX
  if (touchX === undefined || x === undefined) return
  if (Math.abs(x - touchX) > 50) weekOffset.value += x < touchX ? 1 : -1
  touchX = undefined
}
// Workouts already finished today, shown beside one under way (v142: a day can hold several).
const todayCount = computed(() => workoutsOn(props.gym, today).length)
const manageToday = ref(false)
const earlierToday = computed(() => current.value ? workoutsOn(props.gym, today).filter((w) => w.data.endTime).reverse() : [])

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
// A wide screen has room for how these machines went before, under the workout.
const wide = useWide()
const machines = computed(() => items.value.flatMap((i) => (i.row ? [i.row] : [])))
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
  // Read once: with a workout under way, `next` is today's plan day again, not the day this one follows.
  const day = next.value?.day
  startWorkout(props.gym, day)
  location.hash = resumeHash(props.gym, day)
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
const machinesTitle = computed(() => {
  if (current.value) return 'In this workout'
  return isToday.value ? 'Today’s machines' : `${nextWhen.value}’s machines`
})
</script>

<template>
  <main class="page roomy">
    <header class="head">
      <div class="stack">
        <span class="mut small">{{ dayLabel }}</span>
        <h1 class="display">Today</h1>
      </div>
      <div class="end">
        <span v-if="gym.pending.value" class="pill line small" title="Saved on this device, sent when you’re back online">{{ gym.pending.value }} waiting to be saved</span>
        <a class="round you" href="#/you" aria-label="About you"><Icon name="you" :size="20" /></a>
      </div>
    </header>

    <section class="week-wrap" :aria-label="weekLabel" @touchstart.passive="swipeStart" @touchend="swipeEnd">
      <div class="week-nav">
        <button class="round small-round" type="button" aria-label="The week before" @click="weekOffset--"><Icon name="back" :size="16" /></button>
        <button class="week-label" type="button" :disabled="weekOffset === 0" @click="weekOffset = 0; picked = undefined">{{ weekLabel }}<span v-if="weekOffset !== 0" class="mut tiny"> · back to this week</span></button>
        <button class="round small-round" type="button" aria-label="The week after" @click="weekOffset++"><Icon name="chev" :size="16" /></button>
      </div>
      <div class="week">
        <button v-for="d in week" :key="d.key" class="day" :class="{ today: d.today, picked: d.key === (pickedOther ?? dayKey(today)) }" :data-state="d.state" type="button" :aria-pressed="d.key === (pickedOther ?? dayKey(today))" :aria-label="`Show ${d.key}`" @click="pick(d.key)">
          <span class="tiny mut">{{ d.letter }}</span>
          <span class="num">{{ d.n }}</span>
          <span class="marks">
            <StateMark v-if="d.state" :state="d.state" :size="d.state === 'done' ? 14 : 10" />
            <i v-else class="none"></i>
            <i v-if="d.more" class="more" title="More than one workout"></i>
          </span>
        </button>
      </div>
    </section>

    <DayView v-if="pickedOther" :gym="gym" :day="pickedOther" />
    <DayView v-else-if="manageToday" :gym="gym" :day="dayKey(today)" select @done="manageToday = false" />
    <template v-else>
      <div class="cols" :class="{ one: !items.length }">
        <div class="col">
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

          <template v-if="earlierToday.length">
            <div class="row-head"><h2 class="section">Earlier today</h2><button class="link-btn" type="button" @click="manageToday = true">Select</button></div>
            <a v-for="w in earlierToday" :key="w.key" class="sheet earlier" :href="`#/done/${encodeURIComponent(w.key)}`">
              <StateChip state="done" :detail="minutes(w.data.startTime, w.data.endTime)" />
              <span class="grow strong">{{ w.data.name ?? 'Workout' }}</span>
              <span class="mut small">{{ w.data.sets?.length ?? 0 }} sets</span>
              <Icon name="chev" class="sub" :size="16" />
            </a>
          </template>

          <div v-if="!current && todayCount > 1" class="row-head"><h2 class="section">{{ todayCount }} workouts today</h2><button class="link-btn" type="button" @click="manageToday = true">Select</button></div>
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
        </div>

        <div v-if="items.length" class="col beside">
          <h2 class="section">{{ machinesTitle }}</h2>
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
        </div>
      </div>
      <LastTime v-if="wide && !empty" :gym="gym" :machines="machines" :started="current?.data.startTime" />
    </template>
  </main>
</template>

<style scoped>
/* A phone keeps one column; a wide screen puts the machines beside the workout. */
.cols, .col { display: contents; }
.end { display: flex; align-items: center; gap: 8px; }
.you { text-decoration: none; color: var(--ink); }
@media (min-width: 960px) { .you { display: none; } }
.week-wrap { display: flex; flex-direction: column; gap: 6px; touch-action: pan-y; }
.week-nav { display: flex; align-items: center; justify-content: space-between; }
.small-round { width: 32px; height: 32px; color: var(--mut); }
.week-label { background: none; color: var(--ink); font-weight: 600; font-size: 14px; }
.week-label:disabled { color: var(--mut); }
.week { display: flex; justify-content: space-between; }
.day { text-decoration: none; color: inherit; }
.marks { display: flex; align-items: center; gap: 3px; height: 14px; }
.more { width: 4px; height: 4px; border-radius: 2px; background: var(--mut); }
.earlier { display: flex; align-items: center; gap: 10px; padding: 12px 14px; text-decoration: none; color: var(--ink); }
.earlier .grow { flex: 1; }
.day { width: 46px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 0; border-radius: 16px; }
.day .num { font-size: 20px; }
.day { background: none; color: inherit; font: inherit; }
.day.today { background: var(--sheet); }
.day.picked { outline: 1.5px solid var(--volt); background: var(--sheet); }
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
.row-head { display: flex; justify-content: space-between; align-items: baseline; }
.link-btn { background: none; border: 0; color: var(--volt); font: inherit; font-weight: 600; padding: 4px 0; cursor: pointer; }
@media (min-width: 1180px) {
  .cols { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 24px; align-items: start; }
  .cols.one { grid-template-columns: minmax(0, 720px); }
  .col { display: flex; flex-direction: column; gap: 16px; }
  .cols .section { font-size: 18px; margin: 0; }
  .hero, .planned-card { min-height: 326px; justify-content: space-between; }
  .beside { gap: 10px; min-height: 326px; padding-top: 18px; border-radius: 28px; background: var(--sheet); }
  .beside .section { padding: 0 18px; }
  .beside .list { border-radius: 0 0 28px 28px; }
  .beside .row { padding: 12px 18px; }
  .week { padding: 8px; border-radius: 22px; background: var(--sheet); }
  .week .day { flex: 1; }
}
</style>
