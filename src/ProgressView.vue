<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import StateChip from './StateChip.vue'
import { dayStatus } from './states'
import { CURVES, project, topSet, weight, type Curve, type Session } from './curves'
import { monday, ordered, planWeek, type Exercise, type Gym } from './store'
import { curveName, machineLabel, minutes, plannedFor, prescription, targetFor } from './training'

const props = defineProps<{ gym: Gym, exerciseKey?: string }>()
const DAY = 86_400_000
const WEEKS_AHEAD = 8

// The exercise on show: the one in the address, else the first with history.
const withHistory = computed(() => props.gym.exerciseRows.value.filter((r) => props.gym.sessions(r).length > 0))
const row = computed(() => props.gym.exercise(props.exerciseKey) ?? withHistory.value[0] ?? props.gym.exerciseRows.value[0])
function choose(event: Event) {
  location.hash = `#/progress/${encodeURIComponent((event.target as HTMLSelectElement).value)}`
}

const RANGES = [{ id: 28, label: '4 weeks' }, { id: 84, label: '12 weeks' }, { id: 365, label: 'A year' }]
const range = ref(84)
const since = computed(() => Date.now() - range.value * DAY)

const plan = computed(() => props.gym.activePlan.value)
const week = computed(() => planWeek(plan.value?.data))

interface Shown { row: Row<Exercise>, sessions: Session[], tops: { t: number, weight: number, reps: number }[] }
function shown(r: Row<Exercise>): Shown {
  const sessions = props.gym.sessions(r).filter((s) => Date.parse(s.date) >= since.value)
  const tops = sessions.map((s) => ({ t: Date.parse(s.date), ...topSet(s)! })).map((s) => ({ t: s.t, weight: s.weight ?? 0, reps: s.reps }))
  return { row: r, sessions, tops }
}
const data = computed(() => (row.value ? shown(row.value) : undefined))
const best = computed(() => {
  const all = row.value ? props.gym.sessions(row.value).map((s) => topSet(s)!) : []
  return [...all].sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || b.reps - a.reps)[0]
})

const p = computed(() => (row.value ? prescription(props.gym, row.value) : undefined))
const planned = computed(() => (row.value ? plannedFor(props.gym, row.value) : undefined))
const perWeek = computed(() => Math.max(1, planned.value?.day.weekdays?.length ?? 1))
const projection = computed(() => {
  if (!row.value || !p.value) return []
  return project(p.value, targetFor(props.gym, row.value), week.value, perWeek.value, WEEKS_AHEAD)
    .map((pt) => ({ t: Date.now() + pt.day * DAY, weight: pt.weight, reps: pt.reps }))
})
const end = computed(() => projection.value.at(-1))
const gain = computed(() => (end.value && best.value ? end.value.weight - (best.value.weight ?? 0) : undefined))
const date = (t: number, long = false) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short' })
const pace = computed(() => (end.value ? `${weight(end.value.weight)} kg × ${end.value.reps} around ${date(end.value.t, true)}` : ''))

// The chart: what was lifted, in volt, and where the curve leads, in sky. Drawn in a 640 × 220 box.
const W = 640
const H = 220
const chart = computed(() => {
  const done = data.value?.tops ?? []
  const ahead = projection.value
  const ts = [...done.map((d) => d.t), ...ahead.map((a) => a.t)]
  const ws = [...done.map((d) => d.weight), ...ahead.map((a) => a.weight)]
  if (ts.length === 0) return undefined
  const t0 = Math.min(...ts)
  const t1 = Math.max(...ts, t0 + DAY)
  const lo = Math.min(...ws)
  const hi = Math.max(...ws, lo + 1)
  const pad = (hi - lo) * 0.15
  const x = (t: number) => 8 + ((t - t0) / (t1 - t0)) * (W - 16)
  const y = (w: number) => H - 12 - ((w - lo + pad) / (hi - lo + 2 * pad)) * (H - 24)
  const line = (pts: { t: number, weight: number }[]) => pts.map((pt, i) => `${i ? 'L' : 'M'}${x(pt.t).toFixed(1)} ${y(pt.weight).toFixed(1)}`).join(' ')
  // The projection is a staircase: the weight holds until the next session changes it.
  const stairs = (pts: { t: number, weight: number }[]) => pts.flatMap((pt, i) => (i ? [{ t: pt.t, weight: pts[i - 1].weight }, pt] : [pt]))
  const joined = done.length ? [{ t: done.at(-1)!.t, weight: done.at(-1)!.weight }, ...ahead.slice(1)] : ahead
  const actual = line(done)
  const area = done.length > 1 ? `${actual} L${x(done.at(-1)!.t).toFixed(1)} ${H} L${x(done[0].t).toFixed(1)} ${H} Z` : ''
  const ticks = [0.25, 0.5, 0.75, 1].map((f) => 12 + f * (H - 36))
  const today = x(Math.min(Math.max(Date.now(), t0), t1))
  const liveT = props.gym.current.value ? Date.parse(props.gym.current.value.data.startTime) : undefined
  return { done: done.map((d) => ({ cx: x(d.t), cy: y(d.weight), live: d.t === liveT })), actual, area, ahead: line(stairs(joined)), last: ahead.at(-1) && { cx: x(ahead.at(-1)!.t), cy: y(ahead.at(-1)!.weight) }, ticks, today, from: date(t0), to: date(t1) }
})

// Choosing a curve changes the exercise in the active plan, so Today and the log follow it.
function setCurve(curve: Curve) {
  const pl = plan.value
  const r = row.value
  if (!pl || !r || !planned.value) return
  const refs = [r.key, r.resource]
  props.gym.plans.update(pl.key, {
    days: (pl.data.days ?? []).map((d) => ({
      ...d,
      exercises: (d.exercises ?? []).map((e) => (refs.includes(e.exercise) ? { ...e, curve, ...(curve === 'Percent' && e.percent === undefined ? { percent: 2 } : {}) } : e)),
    })),
  })
}
const curves = computed(() => CURVES.map((c) => ({ ...c, text: c.summary(`${weight(p.value?.increment ?? 2.5)} kg`, p.value?.percent ?? 2) })))
const curveMenu = ref(false)

// Desktop: other exercises, this week and the machines.
const others = computed(() => withHistory.value.filter((r) => r.key !== row.value?.key).map(shown).filter((s) => s.tops.length > 0).slice(0, 3).map((s) => {
  const first = s.tops[0]
  const last = s.tops.at(-1)!
  const lo = Math.min(...s.tops.map((t) => t.weight))
  const hi = Math.max(...s.tops.map((t) => t.weight), lo + 1)
  const span = Math.max(1, last.t - first.t)
  const spark = s.tops.map((t, i) => `${i ? 'L' : 'M'}${(4 + ((t.t - first.t) / span) * 192).toFixed(1)} ${(30 - ((t.weight - lo) / (hi - lo)) * 24).toFixed(1)}`).join(' ')
  return { row: s.row, last, change: last.weight - first.weight, spark }
}))
const thisWeek = computed(() => {
  const start = monday(new Date())
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  }).flatMap((d) => {
    // Figma round v141: the same four states as Today and Plans.
    const status = dayStatus(props.gym, d)
    if (!status.state) return []
    const w = status.workout?.data
    const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }).replace(',', '')
    const sets = w?.sets?.length ?? 0
    const detail = status.state === 'live' && w ? `${minutes(w.startTime)} · ${sets} ${sets === 1 ? 'set' : 'sets'}`
      : status.state === 'done' && w ? `${sets} sets · ${minutes(w.startTime, w.endTime)}` : undefined
    return [{ label, name: w?.name ?? status.day?.name ?? 'Workout', state: status.state, detail, key: status.workout?.key }]
  })
})
const machines = computed(() => props.gym.exerciseRows.value.slice(0, 4).map((r) => ({
  row: r,
  how: r.data.codes?.length ? (r.data.brand === 'Technogym' ? 'Read from the code' : 'Code learned') : 'Picked by hand',
})))
const planLine = computed(() => (plan.value ? `${plan.value.data.name} · week ${week.value + 1} of ${plan.value.data.weeks ?? '…'}` : 'No plan yet'))
void ordered
</script>

<template>
  <main class="page wide">
    <header class="head">
      <div class="stack">
        <h1 class="display">Progress</h1>
        <span class="mut small desk">{{ planLine }}</span>
      </div>
      <label v-if="gym.exerciseRows.value.length" class="pill line pick phone">
        <span class="sr">Exercise</span>
        <select :value="row?.key" @change="choose">
          <option v-for="r in gym.exerciseRows.value" :key="r.key" :value="r.key">{{ r.data.name }}</option>
        </select>
        <Icon name="down" :size="16" />
      </label>
      <div class="segment desk" role="group" aria-label="Range">
        <button v-for="r in RANGES" :key="r.id" type="button" :aria-pressed="range === r.id" @click="range = r.id">{{ r.label }}</button>
      </div>
    </header>

    <section v-if="!row" class="sheet empty">
      <h2 class="display">Nothing to show yet</h2>
      <p class="mut" style="margin:0">Log a few sets and the curve starts here.</p>
      <a class="btn primary" href="#/scan">Scan a machine</a>
    </section>

    <div v-else class="layout">
      <div class="main">
        <div class="figures phone">
          <div class="stack"><span class="mut small">Best set</span><b class="num big">{{ best ? `${weight(best.weight)} kg × ${best.reps}` : '–' }}</b></div>
          <div v-if="gain !== undefined" class="stack"><span class="mut small">In {{ WEEKS_AHEAD }} weeks</span><b class="num big volt">{{ gain >= 0 ? '+' : '−' }}{{ weight(Math.abs(gain)) }} kg</b></div>
        </div>

        <section class="sheet chart-card">
          <div class="desk chart-head">
            <div class="stack">
              <span class="mut small">
                <select class="inline" :value="row.key" aria-label="Exercise" @change="choose">
                  <option v-for="r in gym.exerciseRows.value" :key="r.key" :value="r.key">{{ r.data.name }}</option>
                </select>
                · {{ machineLabel(row.data) }}
              </span>
              <b class="num huge">{{ best ? `${weight(best.weight)} kg × ${best.reps}` : '–' }}</b>
              <span v-if="end && gain !== undefined" class="sky small strong">{{ gain >= 0 ? '+' : '−' }}{{ weight(Math.abs(gain)) }} kg in {{ WEEKS_AHEAD }} weeks. At this pace {{ pace }}.</span>
            </div>
            <div class="menu-wrap">
              <button class="pill curve-pill" type="button" :disabled="!planned" :aria-expanded="curveMenu" @click="curveMenu = !curveMenu">
                <svg width="20" height="14" viewBox="0 0 40 30" aria-hidden="true"><path :d="CURVES.find((c) => c.curve === p?.curve)?.path" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
                {{ p ? curveName[p.curve].replace(/^./, (c) => c.toUpperCase()) : '' }}<Icon name="down" :size="16" />
              </button>
              <div v-if="curveMenu" class="menu" role="menu">
                <button v-for="c in curves" :key="c.curve" type="button" role="menuitemradio" :aria-checked="p?.curve === c.curve" @click="setCurve(c.curve); curveMenu = false">
                  <b>{{ c.title }}</b><span class="mut tiny">{{ c.text }}</span>
                </button>
              </div>
            </div>
          </div>
          <div class="legend phone small mut"><span><i class="key volt-key"></i>Your sets</span><span v-if="chart?.done.some((d) => d.live)"><i class="key live-key"></i>Today, in progress</span><span><i class="key sky-key"></i>{{ p ? curveName[p.curve].replace(/^./, (c) => c.toUpperCase()) : '' }}</span></div>
          <div v-if="chart" class="plot">
          <svg class="chart" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" :aria-label="`${row.data.name}: top weight per workout, and where the curve leads`">
            <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--volt)" stop-opacity="0.28" /><stop offset="1" stop-color="var(--volt)" stop-opacity="0" /></linearGradient></defs>
            <line v-for="t in chart.ticks" :key="t" x1="0" :x2="W" :y1="t" :y2="t" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" />
            <path v-if="chart.area" :d="chart.area" fill="url(#fade)" />
            <path :d="chart.ahead" fill="none" stroke="var(--sky)" stroke-width="2.5" stroke-dasharray="6 6" vector-effect="non-scaling-stroke" />
            <path v-if="chart.actual" :d="chart.actual" fill="none" stroke="var(--volt)" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          </svg>
          <div class="dots" aria-hidden="true">
            <i v-for="(d, i) in chart.done" :key="i" class="dot-v" :class="{ live: d.live }" :style="{ left: `${(d.cx / W) * 100}%`, top: `${(d.cy / H) * 100}%` }"></i>
            <i v-if="chart.last" class="dot-end" :style="{ left: `${(chart.last.cx / W) * 100}%`, top: `${(chart.last.cy / H) * 100}%` }"></i>
          </div>
          </div>
          <div v-if="chart" class="axis tiny mut"><span>{{ chart.from }}</span><span class="strong today" :style="{ left: `${(chart.today / W) * 100}%` }">Today</span><span>{{ chart.to }}</span></div>
          <p v-if="end" class="sky small strong phone pace">At this pace: {{ pace }}.</p>
        </section>

        <h2 class="section phone">How the load goes up</h2>
        <p v-if="!planned" class="notice phone">Put {{ row.data.name.toLowerCase() }} in a plan to choose its curve. Until then it follows double progression.</p>
        <div class="curves phone">
          <button v-for="c in curves" :key="c.curve" type="button" class="sheet curve" :aria-pressed="p?.curve === c.curve" :disabled="!planned" @click="setCurve(c.curve)">
            <svg width="40" height="30" viewBox="0 0 40 30" aria-hidden="true"><path :d="c.path" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
            <b>{{ c.title }}</b>
            <span class="small mut">{{ c.text }}</span>
          </button>
        </div>

        <div v-if="others.length" class="minis desk">
          <a v-for="o in others" :key="o.row.key" class="sheet mini" :href="`#/progress/${encodeURIComponent(o.row.key)}`">
            <div class="head"><span class="strong small">{{ o.row.data.name }}</span><span class="num volt">{{ o.change >= 0 ? '+' : '−' }}{{ weight(Math.abs(o.change)) }} kg</span></div>
            <b class="num mid">{{ weight(o.last.weight) }} kg × {{ o.last.reps }}</b>
            <svg viewBox="0 0 200 34" width="100%" height="34" aria-hidden="true"><path :d="o.spark" fill="none" stroke="var(--volt)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </a>
        </div>
      </div>

      <aside class="aside">
        <section class="list">
          <div class="row card-head"><h2 class="display grow">This week</h2><span class="mut small">{{ thisWeek.filter((d) => d.state === 'done').length }} of {{ thisWeek.length }} done</span></div>
          <component :is="d.key ? 'a' : 'div'" v-for="d in thisWeek" :key="d.label" class="row week-row" :href="d.key ? (d.state === 'live' ? '#/today' : `#/done/${encodeURIComponent(d.key)}`) : undefined">
            <span class="num week-day">{{ d.label }}</span>
            <div class="stack grow"><span class="strong">{{ d.name }}</span><span v-if="d.detail" class="tiny mut">{{ d.detail }}</span></div>
            <StateChip :state="d.state" />
          </component>
          <div v-if="!thisWeek.length" class="row mut small">No plan days this week.</div>
        </section>
        <section class="list desk">
          <div class="row card-head"><h2 class="display grow">Machines</h2><a class="pill line" href="#/machines"><Icon name="plus" :size="16" />Add by hand</a></div>
          <p class="mut small blurb">Scanned once, known from then on, in your Hypersona.</p>
          <a v-for="m in machines" :key="m.row.key" class="row" :href="`#/progress/${encodeURIComponent(m.row.key)}`">
            <span class="glyph" :class="{ on: m.how === 'Read from the code' }"><Icon :name="m.row.data.codes?.length ? 'qr' : 'machines'" :size="18" /></span>
            <div class="stack grow"><span class="strong">{{ m.row.data.name }}</span><span class="tiny mut">{{ machineLabel(m.row.data) }} · {{ m.how }}</span></div>
          </a>
        </section>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.page { gap: 16px; }
.strong { font-weight: 600; }
.desk { display: none; }
.pick { position: relative; gap: 4px; padding: 8px 14px; }
.pick select { appearance: none; background: none; border: 0; color: inherit; font: inherit; padding-right: 2px; max-width: 46vw; }
.layout { display: flex; flex-direction: column; gap: 16px; }
.main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.figures { display: flex; gap: 36px; }
.big { font-size: 30px; line-height: 1.1; }
.huge { font-size: 40px; line-height: 1.1; }
.mid { font-size: 28px; line-height: 1.1; }
.chart-card { position: relative; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.legend { display: flex; gap: 18px; }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.key { display: inline-block; width: 18px; height: 3px; border-radius: 2px; }
.volt-key { background: var(--volt); }
.sky-key { background: repeating-linear-gradient(90deg, var(--sky) 0 5px, transparent 5px 8px); }
.chart { width: 100%; height: 190px; display: block; }
.plot { position: relative; }
.dots { position: absolute; inset: 0; pointer-events: none; }
.dot-v, .dot-end { position: absolute; transform: translate(-50%, -50%); border-radius: 999px; }
.dot-v { width: 8px; height: 8px; background: var(--volt); }
.dot-v.live { width: 12px; height: 12px; background: var(--sheet); border: 2.5px solid var(--volt); box-shadow: 0 0 0 4px rgb(198 243 94 / 25%); }
.dot-end { width: 12px; height: 12px; border: 2.5px solid var(--sky); background: var(--sheet); }
.axis { position: relative; display: flex; justify-content: space-between; height: 16px; }
.axis .today { position: absolute; transform: translateX(-50%); color: var(--ink); }
.pace { margin: 0; }
.curves { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.curve { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 16px; text-align: left; min-height: 124px; color: var(--mut); border: 1.5px solid transparent; }
.curve b { color: var(--ink); font-size: 15px; margin-top: 6px; }
.curve[aria-pressed='true'] { background: var(--volt-soft); border-color: var(--volt); color: var(--volt); }
.curve:disabled { opacity: 0.55; cursor: default; }
.inline { field-sizing: content; appearance: none; background: none; border: 0; color: inherit; font: inherit; padding: 0; cursor: pointer; }
.chart-head { justify-content: space-between; align-items: flex-start; gap: 16px; }
.menu-wrap { position: relative; }
.curve-pill { background: var(--volt-soft); color: var(--volt); border: 1.5px solid var(--volt); padding: 8px 14px; }
.menu { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; width: 260px; padding: 6px; border-radius: 18px; background: var(--alt); box-shadow: var(--shadow); display: flex; flex-direction: column; }
.menu button { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: 12px; text-align: left; }
.menu button[aria-checked='true'] { background: var(--volt-soft); color: var(--volt); }
.minis { grid-template-columns: repeat(3, 1fr); gap: 16px; }
.mini { display: flex; flex-direction: column; gap: 10px; padding: 18px; text-decoration: none; }
.aside { display: flex; flex-direction: column; gap: 20px; }
.live-key { width: 10px; height: 10px; border-radius: 999px; border: 2px solid var(--volt); display: inline-block; margin-right: 6px; vertical-align: -1px; }
.week-row { padding: 14px 16px; gap: 12px; }
.week-day { min-width: 56px; font-size: 15px; color: var(--mut); }
.card-head { padding: 16px; }
.card-head h2 { font-size: 24px; }
.chip { min-width: 64px; text-align: center; padding: 6px 10px; border-radius: 10px; background: var(--volt-soft); color: var(--volt); font-size: 16px; }
.chip.off { background: var(--alt); color: var(--mut); }
.blurb { margin: -10px 16px 6px; }
.glyph { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: var(--alt); color: var(--mut); flex: none; }
.glyph.on { color: var(--volt); }

@media (min-width: 960px) {
  .phone { display: none; }
  .desk { display: flex; }
  .list.desk { display: block; }
  .minis { display: grid; }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 20px; align-items: start; }
  .chart-card { padding: 22px; gap: 14px; }
  .chart { height: 240px; }
}
</style>
