<script setup lang="ts">
// Figma round v142: the day picked in Today's week strip, shown under the strip: its plan day and every workout
// done or under way on it, with Continue, Resume, and select to merge or delete.
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import StateChip from './StateChip.vue'
import { dayStatus, fromDayKey, workoutsOn } from './states'
import { ordered, sameDay, type Gym } from './store'
import { deleteWorkouts, mergeWorkouts, minutes, resumeHash, resumeWorkout, scheme, startWorkout, summary } from './training'

const props = defineProps<{ gym: Gym, day?: string, select?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const date = computed(() => fromDayKey(props.day) ?? new Date())
const today = new Date()
const isToday = computed(() => sameDay(date.value, today))
const future = computed(() => !isToday.value && date.value > today)
const title = computed(() => isToday.value ? 'Today' : date.value.toLocaleDateString('en-GB', { weekday: 'long' }))
const sub = computed(() => date.value.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: date.value.getFullYear() === today.getFullYear() ? undefined : 'numeric' }))
const status = computed(() => dayStatus(props.gym, date.value, today))
const planDay = computed(() => status.value.day)
const workouts = computed(() => workoutsOn(props.gym, date.value).reverse().map((w) => ({ row: w, s: summary(props.gym, w.data), live: !w.data.endTime })))
const covered = computed(() => workouts.value.some((w) => w.row.data.day === planDay.value?.name))

const asking = ref<string>()
const other = computed(() => props.gym.current.value)
function resume(key: string) {
  if (other.value && other.value.key !== key && asking.value !== key) { asking.value = key; return }
  location.hash = resumeWorkout(props.gym, key)
}
const askingRow = computed(() => workouts.value.find((w) => w.row.key === asking.value)?.row)
// v142: select workouts of the day to merge them into one or delete them.
const selecting = ref(!!props.select)
const chosen = ref<string[]>([])
const confirm = ref<'merge' | 'delete'>()
function toggle(key: string) { chosen.value = chosen.value.includes(key) ? chosen.value.filter((k) => k !== key) : [...chosen.value, key] }
function stopSelecting() { selecting.value = false; chosen.value = []; confirm.value = undefined; emit('done') }
const chosenRows = computed(() => workouts.value.filter((w) => chosen.value.includes(w.row.key)))
const chosenSets = computed(() => chosenRows.value.reduce((n, w) => n + w.s.sets, 0))
const chosenNames = computed(() => chosenRows.value.slice().reverse().map((w) => w.row.data.name ?? 'Workout'))
const chosenLive = computed(() => chosenRows.value.some((w) => w.live))
function doMerge() { mergeWorkouts(props.gym, chosen.value); stopSelecting() }
function doDelete() { deleteWorkouts(props.gym, chosen.value); stopSelecting() }
const listNames = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1')

function start() {
  startWorkout(props.gym, planDay.value)
  location.hash = resumeHash(props.gym, planDay.value)
}
</script>

<template>
  <section class="embedded" :aria-label="`${title}, ${sub}`">
    <div class="day-head">
      <h2 class="section day-title">{{ title }} {{ sub }}</h2>
      <button v-if="workouts.length && !selecting" class="link-btn" type="button" @click="selecting = true">Select</button>
      <button v-else-if="selecting" class="link-btn" type="button" @click="stopSelecting">Cancel</button>
    </div>
    <p v-if="selecting" class="mut small hint">Pick workouts to merge into one, or to delete.</p>

    <section v-if="planDay && !covered && !selecting" class="sheet plan-card" :class="{ missed: status.state === 'missed' }">
      <div class="top"><StateChip :state="status.state === 'missed' ? 'missed' : 'planned'" :detail="planDay.name" /></div>
      <div class="list inner">
        <div v-for="e in ordered(planDay.exercises)" :key="e.position" class="row">
          <span class="grow">{{ e.name ?? gym.exercise(e.exercise)?.data.name }}</span><span class="num mut">{{ scheme(e) }}</span>
        </div>
      </div>
      <button v-if="isToday && !gym.current.value" class="btn primary block" type="button" @click="start">Start {{ planDay.name }}</button>
    </section>

    <section v-for="w in workouts" :key="w.row.key" class="sheet workout" :class="{ live: w.live && !selecting, chosen: chosen.includes(w.row.key) }">
      <button v-if="selecting" class="pick-cover" type="button" role="checkbox" :aria-checked="chosen.includes(w.row.key)" :aria-label="`Select ${w.row.data.name ?? 'workout'} at ${new Date(w.row.data.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`" @click="toggle(w.row.key)"></button>
      <div class="top">
        <span v-if="selecting" class="tick" :class="{ on: chosen.includes(w.row.key) }" aria-hidden="true"><Icon v-if="chosen.includes(w.row.key)" name="check" :size="16" /></span>
        <StateChip :state="w.live ? 'live' : 'done'" :detail="w.live ? minutes(w.row.data.startTime) : w.s.minutes" />
        <span class="mut small">{{ new Date(w.row.data.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }}</span>
      </div>
      <h3 class="display">{{ w.row.data.name ?? 'Workout' }}</h3>
      <span class="mut small">{{ w.s.sets }} {{ w.s.sets === 1 ? 'set' : 'sets' }} on {{ w.s.machines.map((m) => m.name).join(', ') || 'no machine yet' }}</span>
      <div v-if="!selecting" class="grid2">
        <a class="btn quiet" :href="`#/done/${encodeURIComponent(w.row.key)}`">{{ w.live ? 'Sets so far' : 'See workout' }}</a>
        <a v-if="w.live" class="btn primary" :href="resumeHash(gym)">Continue</a>
        <button v-else class="btn quiet resume" type="button" @click="resume(w.row.key)"><Icon name="timer" :size="18" />Resume</button>
      </div>
    </section>

    <section v-if="!workouts.length && !planDay" class="sheet empty">
      <h2 class="display">{{ future ? 'Nothing planned' : 'A rest day' }}</h2>
      <p class="mut" style="margin:0">{{ future ? 'No plan day falls on this date.' : 'No workout on this day.' }}</p>
    </section>

    <a v-if="isToday && !gym.current.value && !selecting" class="btn ghost" href="#/scan"><Icon name="scan" :size="18" />Start another workout by scanning a machine</a>

    <div v-if="selecting" class="select-bar" role="toolbar" aria-label="Selected workouts">
      <span class="small strong grow">{{ chosen.length ? `${chosen.length} selected` : 'None selected' }}</span>
      <button class="btn quiet danger" type="button" :disabled="!chosen.length" @click="confirm = 'delete'"><Icon name="trash" :size="18" />Delete</button>
      <button class="btn primary" type="button" :disabled="chosen.length < 2" @click="confirm = 'merge'">Merge</button>
    </div>

    <div v-if="confirm" class="scrim" @click.self="confirm = undefined">
      <section v-if="confirm === 'merge'" class="panel" role="dialog" aria-label="Merge workouts">
        <div class="grab"></div>
        <h2 class="display">Merge {{ chosen.length }} workouts?</h2>
        <p class="mut" style="margin:0">{{ listNames(chosenNames) }} become one workout, {{ chosenNames.join(' + ') }}, with all {{ chosenSets }} sets in the order you did them. {{ chosenLive ? 'It stays in progress.' : 'It runs from the first start to the last finish.' }}</p>
        <button class="btn primary block" type="button" @click="doMerge">Merge into one workout</button>
        <button class="btn ghost" type="button" @click="confirm = undefined">Cancel</button>
      </section>
      <section v-else class="panel" role="dialog" aria-label="Delete workouts">
        <div class="grab"></div>
        <h2 class="display">Delete {{ chosen.length === 1 ? chosenNames[0] : `${chosen.length} workouts` }}?</h2>
        <p class="mut" style="margin:0">{{ chosenSets }} {{ chosenSets === 1 ? 'set goes' : 'sets go' }} with {{ chosen.length === 1 ? 'it' : 'them' }}, from Pulse and from your Hypersona. Your curves and next weights are worked out again without {{ chosen.length === 1 ? 'it' : 'them' }}.</p>
        <button class="btn danger-fill block" type="button" @click="doDelete">Delete {{ chosen.length === 1 ? 'workout' : `${chosen.length} workouts` }}</button>
        <button class="btn ghost" type="button" @click="confirm = undefined">Keep {{ chosen.length === 1 ? 'it' : 'them' }}</button>
      </section>
    </div>

    <div v-if="askingRow && other" class="scrim" @click.self="asking = undefined">
      <section class="panel" role="dialog" aria-label="Resume workout">
        <div class="grab"></div>
        <h2 class="display">Resume {{ askingRow.data.name }}?</h2>
        <p class="mut" style="margin:0">{{ other.data.name }} is in progress. Pulse finishes it, with its {{ other.data.sets?.length ?? 0 }} sets, and reopens {{ askingRow.data.name }}.</p>
        <button class="btn primary block" type="button" @click="resume(askingRow.key)">Finish {{ other.data.name }} and resume</button>
        <button class="btn ghost" type="button" @click="asking = undefined">Keep {{ other.data.name }} going</button>
      </section>
    </div>
  </section>
</template>

<style scoped>
.embedded { display: flex; flex-direction: column; gap: 16px; }
.day-title { margin: 0; }
.top { display: flex; justify-content: space-between; align-items: center; }
.plan-card, .workout { display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 24px; }
.plan-card { outline: 1.5px solid var(--volt-line); }
.plan-card.missed { outline-color: var(--line); }
.inner { background: none; }
.inner .row { padding: 10px 0; }
.workout h3 { font-size: 26px; margin: 0; }
.workout.live { outline: 1.5px solid var(--volt); }
.resume { color: var(--ink); }
.panel h2 { font-size: 28px; margin: 0; }
.empty h2 { margin: 0; }
.day-head { display: flex; justify-content: space-between; align-items: baseline; }
.link-btn { background: none; border: 0; color: var(--volt); font: inherit; font-weight: 600; padding: 4px 0; cursor: pointer; }
.hint { margin: -8px 0 0; }
.workout { position: relative; }
.workout.chosen { outline: 1.5px solid var(--volt); }
.pick-cover { position: absolute; inset: 0; background: none; border: 0; border-radius: 24px; cursor: pointer; z-index: 1; }
.tick { width: 24px; height: 24px; border-radius: 50%; border: 1.5px solid var(--line); display: grid; place-items: center; margin-right: 10px; }
.tick.on { background: var(--volt); border-color: var(--volt); color: #0E100F; }
.top { justify-content: flex-start; }
.top > :last-child { margin-left: auto; }
.select-bar { position: sticky; bottom: 96px; display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 18px; border-radius: 999px; background: var(--sheet-2, #232724); box-shadow: 0 8px 24px rgba(0,0,0,.4); z-index: 5; }
.select-bar .btn { padding-inline: 16px; }
.select-bar > span { flex: 1; }
.btn.danger { color: var(--coral, #FF7A6B); }
.btn.danger-fill { background: var(--coral, #FF7A6B); color: #0E100F; }
.btn:disabled { opacity: .4; }
</style>
