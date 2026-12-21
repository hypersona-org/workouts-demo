<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import StateChip from './StateChip.vue'
import StateMark from './StateMark.vue'
import { dayStatus, type State } from './states'
import { isoDay, monday, ordered, planWeek, weekdayName, type Gym, type Plan, type PlanDay } from './store'
import { minutes, scheme } from './training'

const props = defineProps<{ gym: Gym }>()
const active = computed(() => props.gym.activePlan.value)
const others = computed(() => props.gym.planRows.value.filter((p) => p.key !== active.value?.key))
const week = computed(() => planWeek(active.value?.data))
const todayIso = isoDay(new Date())

const from = (p: Plan) => (p.startDate ? ` · from ${new Date(p.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : '')
const days = (p: Plan) => ordered(p.days)

/** "Push A" shows as "Push" over "A", so seven days fit a phone. */
function split(name: string): [string, string] {
  const m = /^(.*\S)\s+(\S{1,2})$/.exec(name)
  return m ? [m[1], m[2]] : [name, '']
}
const schedule = computed(() => Array.from({ length: 7 }, (_, i) => {
  const day = active.value?.data.days?.find((d) => d.weekdays?.includes(i + 1))
  const date = new Date(monday(new Date()))
  date.setDate(date.getDate() + i)
  // Figma round v141: the schedule is this week's, so each cell carries where that day stands.
  const state = day ? dayStatus(props.gym, date).state : undefined
  return { n: i + 1, letter: weekdayName(i + 1).slice(0, 1), day, label: day ? split(day.name) : ['Rest', ''] as [string, string], state }
}))

/** A plan day's state this week: in progress first, then the next planned, then the last done, then missed. */
const RANK: Record<State, number> = { live: 0, planned: 1, done: 2, missed: 3 }
function weekState(d: PlanDay): { state: State, detail: string } | undefined {
  const cells = schedule.value.filter((c) => c.day?.position === d.position && c.state)
  const pick = cells.sort((a, b) => RANK[a.state!] - RANK[b.state!] || (a.state === 'done' ? b.n - a.n : a.n - b.n))[0]
  if (!pick?.state) return undefined
  const current = props.gym.current.value
  if (pick.state === 'live' && current) return { state: 'live', detail: minutes(current.data.startTime) }
  return { state: pick.state, detail: pick.n === todayIso ? 'today' : weekdayName(pick.n) }
}

const open = ref<number | undefined>(ordered(props.gym.activePlan.value?.data.days)[0]?.position)
const toggle = (d: PlanDay) => { open.value = open.value === d.position ? undefined : d.position }
const when = (d: PlanDay) => (d.weekdays?.length ? d.weekdays.map(weekdayName).join(', ') : 'Any day')
const TAG: Record<string, string> = { DoubleProgression: 'Double', Linear: 'Linear', Wave: 'Wave', Percent: 'Percent' }

function activate(row: Row<Plan>) {
  for (const p of props.gym.planRows.value) if (p.data.active && p.key !== row.key) props.gym.plans.update(p.key, { active: false })
  props.gym.plans.update(row.key, { active: true })
}
</script>

<template>
  <main class="page">
    <header class="head">
      <h1 class="display">Plans</h1>
      <a class="pill line new" href="#/plan/new"><Icon name="plus" :size="16" />New plan</a>
    </header>

    <section v-if="!active" class="sheet empty">
      <h2 class="display">No plan yet</h2>
      <p class="mut" style="margin:0">A plan gives each workout day its weekdays and each exercise its sets, reps and curve. Today then knows what is next.</p>
      <a class="btn primary" href="#/plan/new"><Icon name="plus" :size="18" />Make a plan</a>
    </section>

    <template v-else>
      <a class="sheet card" :href="`#/plan/${encodeURIComponent(active.key)}`" aria-label="Edit the plan">
        <div class="head">
          <div class="stack"><h2 class="display title">{{ active.data.name }}</h2><span class="mut small">{{ active.data.weeks ?? '…' }} weeks{{ from(active.data) }}</span></div>
          <span class="pill on">Week {{ week + 1 }}</span>
        </div>
        <div v-if="active.data.weeks" class="bar" aria-hidden="true">
          <i v-for="w in active.data.weeks" :key="w" :class="{ done: w - 1 < week, now: w - 1 === week }"></i>
        </div>
        <span class="small mut">This week</span>
        <div class="days">
          <div v-for="d in schedule" :key="d.n" class="cell" :class="{ on: d.day, today: d.n === todayIso }" :data-state="d.state">
            <span class="tiny">{{ d.letter }}</span>
            <b>{{ d.label[0] }}</b>
            <span class="tiny">{{ d.label[1] }}</span>
            <StateMark v-if="d.state" :state="d.state" :size="d.state === 'done' ? 14 : 10" />
            <i v-else class="none"></i>
          </div>
        </div>
      </a>

      <section class="list">
        <template v-for="d in days(active.data)" :key="d.position">
          <button class="row day" type="button" :aria-expanded="open === d.position" @click="toggle(d)">
            <div class="stack grow"><span class="title">{{ d.name }}</span><span class="meta">{{ when(d) }} · {{ d.exercises?.length ?? 0 }} exercises</span></div>
            <StateChip v-if="weekState(d)" :state="weekState(d)!.state" :detail="weekState(d)!.detail" class="day-chip" />
            <Icon :name="open === d.position ? 'up' : 'down'" :size="18" class="mut" />
          </button>
          <template v-if="open === d.position">
            <a v-for="e in ordered(d.exercises)" :key="e.position" class="row item" :href="`#/log/${encodeURIComponent(gym.exercise(e.exercise)?.key ?? '')}`">
              <span class="grow strong">{{ e.name ?? gym.exercise(e.exercise)?.data.name ?? 'Missing exercise' }}</span>
              <span class="num scheme">{{ scheme(e) }}</span>
              <span class="tag" :class="e.curve">{{ TAG[e.curve] }}</span>
            </a>
          </template>
        </template>
      </section>
    </template>

    <template v-if="others.length">
      <h2 class="section">Other plans</h2>
      <div class="list">
        <div v-for="p in others" :key="p.key" class="row">
          <a class="stack grow link" :href="`#/plan/${encodeURIComponent(p.key)}`"><span class="title">{{ p.data.name }}</span><span class="meta">{{ p.data.weeks ?? '…' }} weeks · {{ p.data.days?.length ?? 0 }} days</span></a>
          <button class="pill line" type="button" @click="activate(p)">Follow this one</button>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
.page { gap: 16px; }
.new { padding: 8px 14px; text-decoration: none; }
.card { display: flex; flex-direction: column; gap: 14px; padding: 18px 16px; text-decoration: none; }
.card .head { align-items: flex-start; }
.title { font-size: 26px; }
.strong { font-weight: 600; }
.bar { display: flex; gap: 4px; }
.bar i { flex: 1; height: 5px; border-radius: 3px; background: var(--alt); }
.bar i.done { background: var(--volt); }
.bar i.now { background: #8fb33d; }
.days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin-top: -6px; }
.cell { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 0; border-radius: 12px; background: var(--alt); color: var(--sub); min-width: 0; }
.cell b { font-size: 14px; line-height: 1; font-family: var(--display); }
.cell .tiny { line-height: 14px; min-height: 14px; }
.cell b + .tiny { margin: -1px 0 2px; font-weight: 600; }
.cell.on { background: var(--volt-soft); outline: 1px solid var(--volt-line); color: var(--volt); }
.cell.on .tiny:first-child { color: var(--mut); }
.cell.today { outline: 1.5px solid var(--volt); }
.cell .none { width: 14px; height: 14px; }
.cell[data-state='done'] { background: var(--sheet); outline: 1px solid var(--line); color: var(--mut); }
.cell[data-state='live'] { background: var(--volt-soft); outline: 1.5px solid var(--volt); }
.cell[data-state='missed'] { background: var(--alt); outline: none; color: var(--sub); }
.day-chip { font-size: 12px; padding: 4px 9px 4px 7px; }
.day { padding: 16px; }
/* On a phone the state sits beside the name, so the weekday and the exercises keep one line. */
@media (max-width: 480px) {
  .day { display: grid; grid-template-columns: 1fr auto auto; row-gap: 2px; }
  .day .stack { display: contents; }
  .day .meta { grid-area: 2 / 1 / auto / 3; }
  .day .day-chip { grid-area: 1 / 2; }
  .day > :last-child { grid-area: 1 / 3 / span 2; }
}
.day .title { font-size: 18px; font-family: var(--display); font-weight: 700; }
.item { padding: 14px 16px; }
.scheme { font-size: 18px; color: var(--ink); }
.tag { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: var(--alt); min-width: 52px; text-align: center; }
.tag.DoubleProgression { color: var(--volt); }
.tag.Linear { color: var(--coral); }
.tag.Wave { color: var(--sky); }
.tag.Percent { color: var(--ink); }
.link { text-decoration: none; }
@media (min-width: 960px) {
  .cell { padding: 14px 0; }
  .cell b { font-size: 16px; }
}
</style>
