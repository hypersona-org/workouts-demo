<script setup lang="ts">
// The one glyph for a workout's state (v141). Size is the outer box in px.
import Icon from './Icon.vue'
import type { State } from './states'
withDefaults(defineProps<{ state: State, size?: number }>(), { size: 14 })
</script>

<template>
  <span class="mark" :class="state" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <Icon v-if="state === 'done'" name="check" :size="Math.round(size * 0.7)" :stroke="3" />
  </span>
</template>

<style scoped>
.mark { display: inline-grid; place-items: center; border-radius: 999px; flex: none; box-sizing: border-box; }
.planned { border: 2px solid var(--volt); }
.live { background: var(--volt); box-shadow: 0 0 0 0 rgb(198 243 94 / 55%); animation: breathe 1.8s ease-out infinite; }
.done { background: var(--ink); color: var(--bg); }
.missed { position: relative; }
.missed::after { content: ''; width: 60%; height: 2px; border-radius: 2px; background: var(--mut); }
@keyframes breathe { 0% { box-shadow: 0 0 0 0 rgb(198 243 94 / 55%); } 70%, 100% { box-shadow: 0 0 0 6px rgb(198 243 94 / 0%); } }
@media (prefers-reduced-motion: reduce) { .live { animation: none; } }
</style>
