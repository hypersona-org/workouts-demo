<script setup lang="ts">
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import SetSheet from './SetSheet.vue'
import StateChip from './StateChip.vue'
import { weight } from './curves'
import type { Gym } from './store'
import { resumeWorkout, summary } from './training'

// Figma round v140: what a workout came to, right after End workout and from Today's "Done today".
const props = defineProps<{ gym: Gym, workoutKey?: string }>()
const row = computed(() => props.gym.workoutRows.value.find((w) => w.key === props.gym.workouts.currentKey(props.workoutKey ?? '')))
const s = computed(() => (row.value ? summary(props.gym, row.value.data) : undefined))
const when = computed(() => row.value && new Date(row.value.data.startTime).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))
const kg = (n: number) => n.toLocaleString('en-GB')
// Figma round v142: a set opens to be changed, and a finished workout can be resumed. Another under way is ended first.
const editing = ref<number>()
const asking = ref(false)
const other = computed(() => { const c = props.gym.current.value; return c && c.key !== row.value?.key ? c : undefined })
function resume() {
  if (!row.value) return
  if (other.value && !asking.value) { asking.value = true; return }
  location.hash = resumeWorkout(props.gym, row.value.key)
}
</script>

<template>
  <main class="page">
    <header class="head">
      <a class="round" href="#/today" aria-label="Back to today"><Icon name="back" /></a>
      <span class="mut small strong">Workout</span>
      <span class="round ghost-round"></span>
    </header>

    <template v-if="row && s">
      <div class="stack">
        <StateChip state="done" :detail="when" class="done-chip" />
        <h1 class="display">{{ row.data.name ?? 'Workout' }}</h1>
        <span class="mut">{{ s.machines.length }} {{ s.machines.length === 1 ? 'machine' : 'machines' }}, saved in your Hypersona</span>
      </div>

      <section class="tiles">
        <div class="tile"><span class="tiny mut">Time</span><b class="num">{{ s.minutes }}</b></div>
        <div class="tile"><span class="tiny mut">Sets</span><b class="num">{{ s.sets }}</b></div>
        <div class="tile"><span class="tiny mut">Lifted</span><b class="num">{{ kg(s.lifted) }}<small> kg</small></b></div>
      </section>

      <section class="list">
        <div v-for="m in s.machines" :key="m.name" class="row">
          <div class="grow stack">
            <a class="title machine" :href="m.key ? `#/progress/${encodeURIComponent(m.key)}` : '#/progress'">{{ m.name }}<Icon name="chev" class="sub" :size="16" /></a>
            <span class="set-chips">
              <button v-for="x in m.sets" :key="x.position" class="set-chip num" type="button" :aria-label="`Edit ${m.name} set, ${weight(x.weight)} kg × ${x.reps}`" @click="editing = x.position">{{ weight(x.weight) }} × {{ x.reps }}</button>
            </span>
          </div>
        </div>
      </section>

      <p class="mut small hint">Tap a set to change it.</p>
      <div class="grid2">
        <button class="btn quiet" type="button" @click="resume"><Icon name="timer" :size="18" />Resume</button>
        <a class="btn primary" href="#/today">Back to Today</a>
      </div>
      <SetSheet v-if="editing !== undefined" :gym="gym" :workout-key="row.key" :position="editing" @close="editing = undefined" />
      <div v-if="asking && other" class="scrim" @click.self="asking = false">
        <section class="panel" role="dialog" aria-label="Resume workout">
          <div class="grab"></div>
          <h2 class="display">Resume {{ row.data.name ?? 'this workout' }}?</h2>
          <p class="mut" style="margin:0">{{ other.data.name ?? 'A workout' }} is in progress. Pulse finishes it, with its {{ other.data.sets?.length ?? 0 }} sets, and reopens {{ row.data.name ?? 'this one' }}.</p>
          <button class="btn primary block" type="button" @click="resume">Finish {{ other.data.name }} and resume</button>
          <button class="btn ghost" type="button" @click="asking = false">Keep {{ other.data.name }} going</button>
        </section>
      </div>
    </template>

    <section v-else class="sheet empty">
      <h2 class="display">This workout isn’t here</h2>
      <p class="mut" style="margin:0">It may still be loading, or it was deleted on another device.</p>
      <a class="btn primary" href="#/today">Back to Today</a>
    </section>
  </main>
</template>

<style scoped>
.page { padding-bottom: calc(env(safe-area-inset-bottom) + 32px); gap: 18px; }
.strong { font-weight: 600; }
.ghost-round { visibility: hidden; }
.done-chip { align-self: flex-start; margin-bottom: 12px; }
.tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.tile { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 18px; background: var(--sheet); }
.tile b { font-size: 28px; line-height: 1; white-space: nowrap; }
.tile small { font-size: 14px; color: var(--mut); }
.machine { display: inline-flex; align-items: center; gap: 4px; text-decoration: none; color: var(--ink); }
.set-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.set-chip { padding: 5px 10px; border-radius: 999px; background: var(--alt); color: var(--ink); font-family: var(--display); font-size: 15px; font-weight: 600; }
.hint { margin: -8px 0 0; text-align: center; }
.panel h2 { font-size: 28px; margin: 0; }
.num-meta { font-family: var(--display); font-size: 15px; font-weight: 600; white-space: pre; }
.empty h2 { margin: 0; }
</style>
