<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed } from 'vue'
import { sparkline, topWeights, weight } from './curves'
import type { Exercise, Gym } from './store'

// How the machines of a workout went so far, for a wide screen: the best set of last time and its weight over the
// last sessions. The workout under way is left out, so "last time" is the time before it.
const props = defineProps<{ gym: Gym, machines: Row<Exercise>[], started?: string }>()
const WIDTH = 200
const HEIGHT = 34
const lifts = computed(() => [...new Map(props.machines.map((row) => [row.key, row])).values()].flatMap((row) => {
  const tops = topWeights(props.gym.sessions(row).filter((s) => s.date !== props.started))
  const last = tops.at(-1)
  if (!last || tops.length < 2) return []
  return [{ row, last, times: tops.length, change: last.weight - tops[0].weight, path: sparkline(tops.map((t) => t.weight), WIDTH, HEIGHT) }]
}).slice(0, 4))
</script>

<template>
  <section v-if="lifts.length" class="lifts" aria-labelledby="last-time">
    <h2 id="last-time" class="section">Last time</h2>
    <div class="grid">
      <a v-for="l in lifts" :key="l.row.key" class="sheet lift" :href="`#/progress/${encodeURIComponent(l.row.key)}`">
        <span class="top">
          <span class="name small">{{ l.row.data.name }}</span>
          <span v-if="l.change > 0" class="num volt change" :title="`Over the last ${l.times} times`">+{{ weight(l.change) }} kg</span>
        </span>
        <b class="num">{{ weight(l.last.weight) }} kg × {{ l.last.reps }}</b>
        <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" width="100%" :height="HEIGHT" preserveAspectRatio="none" aria-hidden="true">
          <path :d="l.path" fill="none" stroke="var(--volt)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
      </a>
    </div>
  </section>
</template>

<style scoped>
.lifts { display: flex; flex-direction: column; gap: 12px; margin-top: 4px; }
.section { font-size: 18px; margin: 0; }
.grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.lift { display: flex; flex-direction: column; gap: 8px; padding: 16px 18px; text-decoration: none; }
.lift:hover { background: var(--alt); }
.top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; min-height: 24px; }
.name { min-width: 0; overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.change { flex: none; }
b { font-size: 26px; line-height: 1; }
</style>
