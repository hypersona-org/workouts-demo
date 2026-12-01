<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import AboutView from './AboutView.vue'
import Icon from './Icon.vue'
import LogView from './LogView.vue'
import MachinesView from './MachinesView.vue'
import PlanEditor from './PlanEditor.vue'
import PlansView from './PlansView.vue'
import ProgressView from './ProgressView.vue'
import ScanView from './ScanView.vue'
import TodayView from './TodayView.vue'
import { open, session, type Gym } from './store'

const gym = shallowRef<Gym>()
const opening = ref(true)
const lost = ref(false)
const route = ref(location.hash || '#/today')
addEventListener('hashchange', () => { route.value = location.hash || '#/today'; scrollTo(0, 0) })

onMounted(async () => {
  gym.value = await open(() => { lost.value = true })
  opening.value = false
})

const icon = `${import.meta.env.BASE_URL}icon.svg`
const connect = (el: unknown) => { if (el) (el as { session: unknown }).session = session }
const part = computed(() => route.value.slice(2).split('/'))
const page = computed(() => part.value[0] || 'today')
const arg = computed(() => (part.value[1] ? decodeURIComponent(part.value.slice(1).join('/')) : undefined))
const tabs = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'plans', label: 'Plans', icon: 'plans' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
]
async function disconnect() {
  await gym.value?.disconnect()
  location.reload()
}
const current = (id: string) => (page.value === id || (id === 'plans' && page.value === 'plan') ? 'page' : undefined)
</script>

<template>
  <main v-if="opening" class="page" aria-busy="true"></main>

  <main v-else-if="!gym || lost" class="page welcome">
    <img :src="icon" width="64" height="64" alt="" class="mark" />
    <h1 class="display">{{ lost ? 'Connect again' : 'Pulse' }}</h1>
    <p class="lede">
      Scan the machine, log your sets, and follow the curve your weights climb. Your workouts live in your own
      Hypersona, not on our server: this app has no backend, and it works at the gym without signal.
    </p>
    <div class="connect"><hypersona-connect :ref="connect"></hypersona-connect></div>
    <ul class="points">
      <li><Icon name="scan" /> Reads the QR codes on Technogym machines, and learns Precor and Life Fitness codes once.</li>
      <li><Icon name="progress" /> Double progression, linear, wave or percent: pick the curve, Pulse picks today's weight.</li>
      <li><Icon name="plans" /> Plans with a weekly schedule, so Today knows what is next.</li>
    </ul>
    <footer class="foot small mut"><span>Synthetic workouts only in examples.</span><a href="https://github.com/hypersona-org/workouts-demo">Source on GitHub</a><span class="tm">Technogym, Precor, Life Fitness, Cybex, Hammer Strength and Matrix are trademarks of their owners. Pulse is not affiliated with or endorsed by them; it reads the codes on their machines.</span></footer>
  </main>

  <div v-else class="shell">
    <nav class="side" aria-label="Pulse">
      <div class="brand"><img :src="icon" width="32" height="32" alt="" />Pulse</div>
      <a v-for="t in tabs" :key="t.id" class="nav" :href="`#/${t.id}`" :aria-current="current(t.id)"><Icon :name="t.icon" />{{ t.label }}</a>
      <a class="nav" href="#/machines" :aria-current="current('machines')"><Icon name="machines" />Machines</a>
      <a class="nav" href="#/you" :aria-current="current('you')"><Icon name="you" />About you</a>
      <div class="grow"></div>
      <a class="btn quiet block scan-side" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
      <button class="persona pill line" type="button" @click="disconnect">
        <span class="dot">{{ (gym.name || 'You').slice(0, 1) }}</span>{{ gym.name || 'Your Hypersona' }}<span class="mut tiny">Disconnect</span>
      </button>
    </nav>

    <TodayView v-if="page === 'today'" :gym="gym" />
    <PlansView v-else-if="page === 'plans'" :gym="gym" />
    <PlanEditor v-else-if="page === 'plan'" :gym="gym" :plan-key="arg" />
    <ProgressView v-else-if="page === 'progress'" :gym="gym" :exercise-key="arg" />
    <MachinesView v-else-if="page === 'machines'" :gym="gym" />
    <LogView v-else-if="page === 'log'" :gym="gym" :exercise-key="arg" />
    <AboutView v-else-if="page === 'you'" :gym="gym" :exercise-key="arg" />
    <TodayView v-else :gym="gym" />

    <ScanView v-if="page === 'scan'" :gym="gym" />

    <nav v-if="!['log', 'scan', 'plan', 'you'].includes(page)" class="tabbar" aria-label="Pulse">
      <a v-for="t in tabs" :key="t.id" class="tab" :href="`#/${t.id}`" :aria-current="current(t.id)" :aria-label="t.label">
        <Icon :name="t.icon" /><span class="label">{{ t.label }}</span>
      </a>
      <a class="tab scan" href="#/scan" aria-label="Scan a machine"><Icon name="scan" :size="22" :stroke="2.2" /></a>
    </nav>
  </div>
</template>

<style scoped>
.welcome { padding-top: calc(env(safe-area-inset-top) + 56px); gap: 18px; }
.welcome .mark { border-radius: 16px; }
.welcome h1 { font-size: 56px; }
.lede { font-size: 17px; color: var(--mut); margin: 0; max-width: 34em; }
.connect { margin: 8px 0; }
.points { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 12px; }
.points li { display: flex; gap: 12px; align-items: flex-start; color: var(--ink); }
.points svg { color: var(--volt); flex: none; margin-top: 1px; }
.foot .tm { flex-basis: 100%; }
.foot { display: flex; justify-content: space-between; gap: 12px; margin-top: 24px; flex-wrap: wrap; }
.persona { justify-content: flex-start; gap: 8px; padding: 6px 12px 6px 6px; }
.persona .tiny { margin-left: auto; }
.dot { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 999px; background: var(--coral); color: #121212; font-weight: 700; font-size: 12px; }
.btn.scan-side { background: var(--ink); color: var(--bg); font-size: 14px; }
</style>
