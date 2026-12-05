<script setup lang="ts">
// The state glyph with its word, and an optional detail ("In progress · 0:24", "Done · 14 sets").
import StateMark from './StateMark.vue'
import { STATE_LABEL, type State } from './states'
defineProps<{ state: State, detail?: string, onVolt?: boolean }>()
</script>

<template>
  <span class="state-chip" :class="[state, { 'on-volt': onVolt }]">
    <StateMark :state="state" :size="state === 'done' ? 14 : 10" />{{ STATE_LABEL[state] }}<template v-if="detail"> · {{ detail }}</template>
  </span>
</template>

<style scoped>
.state-chip { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px 5px 8px; border-radius: 999px; font-weight: 600; font-size: 13px; white-space: nowrap; background: var(--alt); color: var(--ink); }
.state-chip.planned { background: transparent; border: 1px solid var(--volt-line); color: var(--volt); }
.state-chip.live { background: var(--volt-soft); color: var(--volt); }
.state-chip.missed { color: var(--mut); }
.state-chip.on-volt { background: var(--volt-ink); color: var(--volt); }
</style>
