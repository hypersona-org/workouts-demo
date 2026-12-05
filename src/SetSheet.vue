<script setup lang="ts">
// Figma round v142: any set, in the workout under way or a finished one, opens here to change its weight and reps or
// to delete it.
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import { weight } from './curves'
import { ordered, type Gym } from './store'

const props = defineProps<{ gym: Gym, workoutKey: string, position: number }>()
const emit = defineEmits<{ close: [] }>()
const row = computed(() => props.gym.workoutRows.value.find((w) => w.key === props.workoutKey))
const sets = computed(() => ordered(row.value?.data.sets))
const set = computed(() => sets.value.find((s) => s.position === props.position))
const exercise = computed(() => props.gym.exercise(set.value?.exercise))
const number = computed(() => sets.value.filter((s) => s.exercise === set.value?.exercise).findIndex((s) => s.position === props.position) + 1)
const inc = computed(() => exercise.value?.data.increment ?? 2.5)
const kgText = ref(set.value ? weight(set.value.weight ?? 0) : '')
const repsText = ref(set.value ? String(set.value.reps) : '')
const parse = (t: string) => { const n = Number(t.replace(',', '.')); return t.trim() !== '' && Number.isFinite(n) ? n : undefined }
const kg = computed(() => { const n = parse(kgText.value); return n !== undefined && n >= 0 ? n : undefined })
const reps = computed(() => { const n = parse(repsText.value); return n !== undefined && Number.isInteger(n) && n >= 1 ? n : undefined })
function step(which: 'kg' | 'reps', by: number) {
  if (which === 'kg') kgText.value = weight(Math.max(0, (kg.value ?? 0) + by))
  else repsText.value = String(Math.max(1, (reps.value ?? 0) + by))
}
const select = (e: FocusEvent) => (e.target as HTMLInputElement).select()
function save() {
  if (!row.value || kg.value === undefined || reps.value === undefined) return
  props.gym.workouts.update(row.value.key, { sets: sets.value.map((s) => (s.position === props.position ? { ...s, weight: kg.value, reps: reps.value! } : s)) })
  emit('close')
}
function remove() {
  if (!row.value) return
  props.gym.workouts.update(row.value.key, { sets: sets.value.filter((s) => s.position !== props.position) })
  emit('close')
}
</script>

<template>
  <div class="scrim" @click.self="emit('close')">
    <section v-if="set" class="panel" role="dialog" :aria-label="`Edit set ${number}`">
      <div class="grab"></div>
      <div class="stack">
        <span class="mut small strong">{{ exercise?.data.name ?? set.name }}<template v-if="row?.data.endTime"> · {{ row.data.name }}, done</template></span>
        <h2 class="display">Set {{ number }}</h2>
      </div>
      <div class="pickers">
        <div class="picker">
          <div class="top"><span>Weight</span><span>{{ exercise?.data.unit ?? 'kg' }}</span></div>
          <input v-model="kgText" class="value" type="text" inputmode="decimal" autocomplete="off" aria-label="Weight" :aria-invalid="kg === undefined" @focus="select" />
          <div class="steps"><button type="button" @click="step('kg', -inc)">−{{ weight(inc) }}</button><button type="button" @click="step('kg', inc)">+{{ weight(inc) }}</button></div>
        </div>
        <div class="picker">
          <div class="top"><span>Reps</span><span>reps</span></div>
          <input v-model="repsText" class="value" type="text" inputmode="numeric" autocomplete="off" aria-label="Reps" :aria-invalid="reps === undefined" @focus="select" />
          <div class="steps"><button type="button" @click="step('reps', -1)">−1</button><button type="button" @click="step('reps', 1)">+1</button></div>
        </div>
      </div>
      <button class="btn primary block" type="button" :disabled="kg === undefined || reps === undefined" @click="save"><Icon name="check" :size="18" :stroke="2.6" />Save set</button>
      <button class="btn ghost danger" type="button" @click="remove"><Icon name="trash" :size="16" />Delete this set</button>
    </section>
  </div>
</template>

<style scoped>
.panel h2 { font-size: 30px; margin: 0; }
.pickers { display: flex; gap: 10px; }
.danger { color: var(--coral); align-self: center; display: inline-flex; gap: 6px; align-items: center; }
.strong { font-weight: 600; }
</style>
