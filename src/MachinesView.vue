<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import { computed, reactive, ref } from 'vue'
import Icon from './Icon.vue'
import type { Exercise, Gym } from './store'
import { machineLabel } from './training'

const props = defineProps<{ gym: Gym }>()
const how = (e: Exercise) => (e.codes?.length ? (e.brand === 'Technogym' ? 'Read from the code' : 'Code learned') : 'Picked by hand')
const used = (r: Row<Exercise>) => props.gym.sessions(r).length

// One sheet edits an exercise or adds one by hand.
const editing = ref<Row<Exercise> | 'new'>()
const form = reactive({ name: '', brand: '', line: '', muscles: '', increment: '2.5', codes: [] as string[] })
function edit(r: Row<Exercise> | 'new') {
  const e = r === 'new' ? undefined : r.data
  Object.assign(form, { name: e?.name ?? '', brand: e?.brand ?? '', line: e?.line ?? '', muscles: (e?.muscles ?? []).join(', '), increment: String(e?.increment ?? 2.5), codes: [...(e?.codes ?? [])] })
  confirmDelete.value = false
  editing.value = r
}
const canSave = computed(() => form.name.trim().length > 0)
function save() {
  if (!canSave.value) return
  const increment = Number(form.increment.replace(',', '.'))
  const data: Partial<Exercise> = {
    name: form.name.trim(),
    brand: form.brand.trim() || undefined,
    line: form.line.trim() || undefined,
    muscles: form.muscles.split(',').map((m) => m.trim()).filter(Boolean),
    increment: Number.isFinite(increment) && increment > 0 ? increment : 2.5,
    codes: form.codes,
  }
  const target = editing.value
  if (target === 'new') props.gym.exercises.insert({ ...(Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as unknown as Exercise), unit: 'kg', dateCreated: new Date().toISOString() })
  else if (target) props.gym.exercises.update(target.key, data)
  editing.value = undefined
}
const confirmDelete = ref(false)
function remove() {
  const target = editing.value
  if (!target || target === 'new') return
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  props.gym.exercises.remove(target.key)
  editing.value = undefined
}
</script>

<template>
  <main class="page roomy">
    <header class="head">
      <div class="stack">
        <h1 class="display">Machines</h1>
        <span class="mut small">Scanned once, known from then on, in your Hypersona.</span>
      </div>
      <button class="pill line add" type="button" @click="edit('new')"><Icon name="plus" :size="16" />Add by hand</button>
    </header>

    <section v-if="!gym.exerciseRows.value.length" class="sheet empty">
      <h2 class="display">No machines yet</h2>
      <p class="mut" style="margin:0">Scan the QR code on a machine. Technogym codes name the exercise; a Precor or Life Fitness code is learned the first time you say which machine it is.</p>
      <a class="btn primary" href="#/scan"><Icon name="scan" :size="18" />Scan a machine</a>
    </section>

    <div v-else class="list machines">
      <button v-for="r in gym.exerciseRows.value" :key="r.key" class="row" type="button" @click="edit(r)">
        <span class="glyph" :class="{ on: how(r.data) === 'Read from the code' }"><Icon :name="r.data.codes?.length ? 'qr' : 'machines'" :size="18" /></span>
        <div class="stack grow"><span class="title">{{ r.data.name }}</span><span class="meta">{{ machineLabel(r.data) }} · {{ how(r.data) }}</span></div>
        <span v-if="used(r)" class="tiny mut">{{ used(r) }}×</span>
        <Icon name="chev" :size="18" class="sub" />
      </button>
    </div>

    <div v-if="editing" class="scrim" @click.self="editing = undefined">
      <form class="panel" @submit.prevent="save">
        <i class="grab"></i>
        <div class="head"><h2 class="display">{{ editing === 'new' ? 'Add a machine' : 'Edit the machine' }}</h2><button class="round" type="button" aria-label="Close" @click="editing = undefined"><Icon name="close" :size="18" /></button></div>
        <label class="field"><span>Exercise</span><input v-model="form.name" class="input" placeholder="Leg press" required /></label>
        <div class="grid2">
          <label class="field"><span>Brand</span><input v-model="form.brand" class="input" placeholder="Technogym" list="brands" /></label>
          <label class="field"><span>Line</span><input v-model="form.line" class="input" placeholder="Selection" /></label>
        </div>
        <datalist id="brands"><option>Technogym</option><option>Precor</option><option>Life Fitness</option><option>Hammer Strength</option><option>Cybex</option><option>Matrix</option></datalist>
        <div class="grid2">
          <label class="field"><span>Muscles</span><input v-model="form.muscles" class="input" placeholder="Legs, glutes" /></label>
          <label class="field"><span>Weight step, kg</span><input v-model="form.increment" class="input" inputmode="decimal" /></label>
        </div>
        <div v-if="form.codes.length" class="field">
          <span>Codes</span>
          <div v-for="(c, i) in form.codes" :key="c" class="code">
            <Icon name="qr" :size="16" /><span class="grow small">{{ c }}</span>
            <button type="button" class="btn ghost" :aria-label="`Forget ${c}`" @click="form.codes.splice(i, 1)">Forget</button>
          </div>
        </div>
        <button class="btn primary block" type="submit" :disabled="!canSave">Save</button>
        <button v-if="editing !== 'new'" class="btn ghost danger" type="button" @click="remove">{{ confirmDelete ? 'Tap again to delete. Logged sets stay.' : 'Delete this machine' }}</button>
      </form>
    </div>
    <p class="tiny sub tm">Technogym, Precor, Life Fitness, Cybex, Hammer Strength and Matrix are trademarks of their owners. Pulse is not affiliated with or endorsed by them; it reads the codes on their machines.</p>
  </main>
</template>

<style scoped>
@media (min-width: 1180px) {
  .machines { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; background: none; border-radius: 0; overflow: visible; }
  .machines .row { border: 0; border-radius: 20px; background: var(--sheet); padding: 18px; }
  .machines .row:hover { background: var(--alt); }
}
.add { padding: 8px 14px; }
.glyph { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: var(--alt); color: var(--mut); flex: none; }
.glyph.on { color: var(--volt); }
.code { display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 12px; border-radius: 14px; background: var(--alt); }
.code .grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.danger { color: var(--coral); align-self: center; }
.tm { margin: 8px 4px 0; line-height: 1.4; }
</style>
