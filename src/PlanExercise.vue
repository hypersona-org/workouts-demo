<script setup lang="ts">
import { computed } from 'vue'
import type { Gym, PlannedExercise } from './store'
import { scheme } from './training'

// One exercise of a plan day: its sets and reps and its curve. It opens the exercise's page.
const props = defineProps<{ gym: Gym, planned: PlannedExercise, muscles?: boolean }>()
const row = computed(() => props.gym.exercise(props.planned.exercise))
const works = computed(() => (props.muscles ? row.value?.data.muscles?.join(', ') : undefined))
const TAG: Record<string, string> = { DoubleProgression: 'Double', Linear: 'Linear', Wave: 'Wave', Percent: 'Percent' }
</script>

<template>
  <a class="row item" :href="`#/log/${encodeURIComponent(row?.key ?? '')}`">
    <span class="stack grow">
      <span class="strong">{{ planned.name ?? row?.data.name ?? 'Missing exercise' }}</span>
      <span v-if="works" class="mut tiny">{{ works }}</span>
    </span>
    <span class="num scheme">{{ scheme(planned) }}</span>
    <span class="tag" :class="planned.curve">{{ TAG[planned.curve] }}</span>
  </a>
</template>

<style scoped>
.item { padding: 14px 16px; }
.strong { font-weight: 600; }
.scheme { flex: none; font-size: 18px; color: var(--ink); }
.tag { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: var(--alt); min-width: 52px; text-align: center; }
.tag.DoubleProgression { color: var(--volt); }
.tag.Linear { color: var(--coral); }
.tag.Wave { color: var(--sky); }
.tag.Percent { color: var(--ink); }
@media (min-width: 1180px) {
  .item { padding: 14px 18px; }
}
</style>
