<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import AboutView from './AboutView.vue'
import DoneView from './DoneView.vue'
import Icon from './Icon.vue'
import LogView from './LogView.vue'
import MachinesView from './MachinesView.vue'
import PlanEditor from './PlanEditor.vue'
import PlansView from './PlansView.vue'
import ProgressView from './ProgressView.vue'
import ScanView from './ScanView.vue'
import TodayView from './TodayView.vue'
import WorkoutBar from './WorkoutBar.vue'
import SignedOut from './signed-out/SignedOut.vue'
import { open, session, type Gym } from './store'

const gym = shallowRef<Gym>()
const opening = ref(true)
const lost = ref(false)
const note = ref('')
const route = ref(location.hash || '#/today')
addEventListener('hashchange', () => { route.value = location.hash || '#/today'; scrollTo(0, 0) })

onMounted(async () => {
  gym.value = await open(() => { lost.value = true; note.value = 'Pulse lost its connection. Connect again to carry on.' }, (text) => { note.value = text })
  opening.value = false
})

const icon = `${import.meta.env.BASE_URL}icon.svg`
const part = computed(() => route.value.slice(2).split('/'))
const page = computed(() => part.value[0] || 'today')
const arg = computed(() => (part.value[1] ? decodeURIComponent(part.value.slice(1).join('/')) : undefined))
const tabs = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'plans', label: 'Plans', icon: 'plans' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
]
// Escape closes the open sheet, as a tap beside it does.
addEventListener('keydown', (event) => { if (event.key === 'Escape') document.querySelector<HTMLElement>('.scrim')?.click() })
async function disconnect() {
  const waiting = gym.value?.pending.value ?? 0
  if (waiting && !confirm(`${waiting} change${waiting === 1 ? ' is' : 's are'} not saved in your Hypersona yet and will be lost. Disconnect anyway?`)) return
  await gym.value?.disconnect()
  location.reload()
}
const showBar = computed(() => !!gym.value?.current.value && !['today', 'log', 'done', 'scan'].includes(page.value))
const current = (id: string) => (page.value === id || (id === 'plans' && page.value === 'plan') ? 'page' : undefined)
</script>

<template>
  <main v-if="opening" class="page" aria-busy="true"></main>

  <SignedOut v-else-if="!gym || lost" :session="session" :note="note" @failed="note = $event" />

  <div v-else class="shell" :class="{ 'has-bar': showBar }">
    <nav class="side" aria-label="Pulse">
      <div class="brand"><img :src="icon" width="32" height="32" alt="" />Pulse</div>
      <a v-for="t in tabs" :key="t.id" class="nav" :href="`#/${t.id}`" :aria-current="current(t.id)"><Icon :name="t.icon" />{{ t.label }}</a>
      <a class="nav" href="#/machines" :aria-current="current('machines')"><Icon name="machines" />Machines</a>
      <a class="nav" href="#/you" :aria-current="current('you')"><Icon name="you" />About you</a>
      <div class="grow"></div>
      <WorkoutBar v-if="showBar" :gym="gym" docked />
      <a class="btn quiet block scan-side" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
      <div class="persona pill line">
        <span class="dot">{{ (gym.name || 'You').slice(0, 1) }}</span><span class="who">{{ gym.name || 'Your Hypersona' }}</span>
        <button class="mut tiny" type="button" aria-label="Disconnect Pulse" @click="disconnect">Disconnect</button>
      </div>
    </nav>

    <TodayView v-if="page === 'today'" :gym="gym" />
    <PlansView v-else-if="page === 'plans'" :gym="gym" />
    <PlanEditor v-else-if="page === 'plan'" :gym="gym" :plan-key="arg" />
    <ProgressView v-else-if="page === 'progress'" :gym="gym" :exercise-key="arg" />
    <MachinesView v-else-if="page === 'machines'" :gym="gym" />
    <LogView v-else-if="page === 'log'" :gym="gym" :exercise-key="arg" />
    <DoneView v-else-if="page === 'done'" :gym="gym" :workout-key="arg" />
    <AboutView v-else-if="page === 'you'" :gym="gym" :exercise-key="arg" @disconnect="disconnect" />
    <TodayView v-else :gym="gym" />

    <ScanView v-if="page === 'scan'" :gym="gym" />

    <WorkoutBar v-if="showBar" :gym="gym" />

    <nav v-if="!['log', 'scan', 'plan', 'you', 'done'].includes(page)" class="tabbar" aria-label="Pulse">
      <a v-for="t in tabs" :key="t.id" class="tab" :href="`#/${t.id}`" :aria-current="current(t.id)" :aria-label="t.label">
        <Icon :name="t.icon" /><span class="label">{{ t.label }}</span>
      </a>
      <a class="tab scan" href="#/scan" aria-label="Scan a machine"><Icon name="scan" :size="22" :stroke="2.2" /></a>
    </nav>
  </div>
</template>

<style scoped>
.has-bar :deep(.page) { padding-bottom: calc(env(safe-area-inset-bottom) + 180px); }
.persona { justify-content: flex-start; gap: 8px; padding: 6px 12px 6px 6px; }
.persona .who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.persona button { padding: 6px 0; background: none; font-weight: 600; }
.persona button:hover { color: var(--ink); }
.dot { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 999px; background: var(--coral); color: #121212; font-weight: 700; font-size: 12px; }
.btn.scan-side { background: var(--ink); color: var(--bg); font-size: 14px; }
</style>
