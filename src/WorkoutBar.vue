<script setup lang="ts">
// Figma round v141: while a workout is in progress it stays one tap away on every screen, as this volt bar.
import { computed, onUnmounted, ref } from 'vue'
import Icon from './Icon.vue'
import StateMark from './StateMark.vue'
import type { Gym } from './store'
import { minutes, resumeHash } from './training'

const props = defineProps<{ gym: Gym, docked?: boolean }>()
const now = ref(Date.now())
const tick = setInterval(() => { now.value = Date.now() }, 15_000)
onUnmounted(() => clearInterval(tick))
const w = computed(() => props.gym.current.value?.data)
const time = computed(() => (w.value ? (void now.value, minutes(w.value.startTime)) : ''))
const sets = computed(() => w.value?.sets?.length ?? 0)
const href = computed(() => resumeHash(props.gym))
</script>

<template>
  <a v-if="w" class="bar" :class="{ docked }" :href="href" :aria-label="`${w.name} in progress, ${time}, ${sets} sets. Continue`">
    <StateMark state="live" :size="10" class="mark" />
    <span class="stack grow">
      <b>{{ w.name }}</b>
      <span class="small">In progress · {{ time }} · {{ sets }} {{ sets === 1 ? 'set' : 'sets' }}</span>
    </span>
    <span class="go">Continue<Icon name="chev" :size="16" :stroke="2.4" /></span>
  </a>
</template>

<style scoped>
.bar { display: flex; align-items: center; gap: 12px; padding: 10px 10px 10px 16px; border-radius: 22px; background: var(--volt); color: var(--volt-ink); text-decoration: none; box-shadow: var(--shadow); }
.bar:not(.docked) { position: fixed; left: 50%; transform: translateX(-50%); width: min(calc(100% - 32px), 420px); bottom: calc(env(safe-area-inset-bottom) + 88px); z-index: 19; box-sizing: border-box; }
.bar .mark { background: var(--volt-ink); animation: none; box-shadow: 0 0 0 3px rgb(18 26 5 / 18%); }
.bar b { font-family: var(--display); font-size: 19px; line-height: 1.1; }
.bar .small { color: #3b4a12; font-weight: 600; }
.go { display: inline-flex; align-items: center; gap: 2px; padding: 9px 12px 9px 14px; border-radius: 999px; background: var(--volt-ink); color: var(--volt); font-weight: 700; font-size: 14px; }
.grow { flex: 1; min-width: 0; }
.docked { flex-wrap: wrap; box-shadow: none; padding: 14px; }
.docked .go { width: 100%; justify-content: center; }
@media (min-width: 960px) { .bar:not(.docked) { display: none; } }
</style>
