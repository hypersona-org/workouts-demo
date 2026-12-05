<script setup lang="ts">
import { computed } from 'vue'
import Icon from './Icon.vue'
import { weight } from './curves'
import type { Gym } from './store'
import { summary } from './training'

// Figma round v140: what a workout came to, right after End workout and from Today's "Done today".
const props = defineProps<{ gym: Gym, workoutKey?: string }>()
const row = computed(() => props.gym.workoutRows.value.find((w) => w.key === props.gym.workouts.currentKey(props.workoutKey ?? '')))
const s = computed(() => (row.value ? summary(props.gym, row.value.data) : undefined))
const when = computed(() => row.value && new Date(row.value.data.startTime).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))
const kg = (n: number) => n.toLocaleString('en-GB')
</script>

<template>
  <main class="page">
    <header class="head">
      <a class="round" href="#/today" aria-label="Back to today"><Icon name="back" /></a>
      <span class="mut small strong">{{ when }}</span>
      <span class="round ghost-round"></span>
    </header>

    <template v-if="row && s">
      <div class="stack">
        <span class="done-mark"><Icon name="check" :size="22" :stroke="2.6" /></span>
        <h1 class="display">{{ row.data.name ?? 'Workout' }} done</h1>
        <span class="mut">{{ s.machines.length }} {{ s.machines.length === 1 ? 'machine' : 'machines' }}, saved in your Hypersona</span>
      </div>

      <section class="tiles">
        <div class="tile"><span class="tiny mut">Time</span><b class="num">{{ s.minutes }}</b></div>
        <div class="tile"><span class="tiny mut">Sets</span><b class="num">{{ s.sets }}</b></div>
        <div class="tile"><span class="tiny mut">Lifted</span><b class="num">{{ kg(s.lifted) }}<small> kg</small></b></div>
      </section>

      <section class="list">
        <a v-for="m in s.machines" :key="m.name" class="row" :href="m.key ? `#/progress/${encodeURIComponent(m.key)}` : '#/progress'">
          <div class="grow stack">
            <span class="title">{{ m.name }}</span>
            <span class="meta num-meta">{{ m.sets.map((x) => `${weight(x.weight)} × ${x.reps}`).join('   ') }}</span>
          </div>
          <Icon name="chev" class="sub" :size="18" />
        </a>
      </section>

      <a class="btn primary block" href="#/today">Back to Today</a>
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
.done-mark { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 999px; background: var(--volt); color: var(--volt-ink); margin-bottom: 10px; }
.tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.tile { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 18px; background: var(--sheet); }
.tile b { font-size: 28px; line-height: 1; white-space: nowrap; }
.tile small { font-size: 14px; color: var(--mut); }
.num-meta { font-family: var(--display); font-size: 15px; font-weight: 600; white-space: pre; }
.empty h2 { margin: 0; }
</style>
