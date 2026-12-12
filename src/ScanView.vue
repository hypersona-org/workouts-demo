<script setup lang="ts">
import type { Row } from '@hypersona-org/sdk/sync'
import jsQR from 'jsqr'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import Icon from './Icon.vue'
import { findAllByCode, readCode, type ReadCode } from './codes'
import { weight } from './curves'
import { type Exercise, type Gym } from './store'
import { lastBest, machineLabel, plannedFor, scheme, startWorkout, targetFor } from './training'

const props = defineProps<{ gym: Gym }>()
const video = ref<HTMLVideoElement>()
const read = shallowRef<ReadCode>()
const picking = ref(false)
const typing = ref(false)
const typed = ref('')
const newName = ref('')
const problem = ref<string>()
const torch = ref(false)
const canTorch = ref(false)
let stream: MediaStream | undefined
let timer: number | undefined

interface Detector { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> }
const Barcode = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector

// Figma round v140: one code can stand for two exercises on one machine. Then the person picks which one, and can add
// another exercise to the code from the result.
const matches = computed(() => (read.value ? findAllByCode(props.gym.exerciseRows.value, read.value.code) : []))
const match = computed(() => (matches.value.length === 1 ? matches.value[0] : undefined))
const adding = ref(false)
function another() { adding.value = true; picking.value = true; newName.value = '' }
/** An exercise with the name a Technogym code says, added by hand before, that has not learned the code yet. */
const named = computed(() => {
  const r = read.value
  if (!r?.name || match.value) return undefined
  return props.gym.exerciseRows.value.find((e) => e.data.name.toLowerCase() === r.name!.toLowerCase() && (!e.data.brand || e.data.brand === r.brand))
})

async function startCamera() {
  problem.value = undefined
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
  } catch {
    problem.value = 'Pulse can’t use the camera. Allow it in the browser’s settings, or pick the machine by hand.'
    return
  }
  const track = stream.getVideoTracks()[0]
  canTorch.value = !!(track?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch
  if (!video.value) return
  video.value.srcObject = stream
  await video.value.play().catch(() => undefined)
  const detector = Barcode ? new Barcode({ formats: ['qr_code'] }) : undefined
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const tick = async () => {
    const v = video.value
    if (!v || read.value || picking.value || !v.videoWidth) return
    try {
      let text: string | undefined
      if (detector) text = (await detector.detect(v))[0]?.rawValue
      else if (context) {
        // Read the middle of the picture only, where the frame is: faster, and it ignores other codes nearby.
        const size = Math.min(v.videoWidth, v.videoHeight) * 0.7
        canvas.width = canvas.height = 480
        context.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, 480, 480)
        text = jsQR(context.getImageData(0, 0, 480, 480).data, 480, 480, { inversionAttempts: 'attemptBoth' })?.data
      }
      if (text) found(text)
    } catch { /* a frame that cannot be read yet */ }
  }
  timer = window.setInterval(tick, 180)
}

function stopCamera() {
  window.clearInterval(timer)
  stream?.getTracks().forEach((t) => t.stop())
  stream = undefined
}

function found(text: string) {
  const r = readCode(text)
  if (!r) return
  read.value = r
  newName.value = r.name ?? ''
  navigator.vibrate?.(30)
}

async function toggleTorch() {
  const track = stream?.getVideoTracks()[0]
  torch.value = !torch.value
  await track?.applyConstraints({ advanced: [{ torch: torch.value } as MediaTrackConstraintSet] }).catch(() => undefined)
}

function close() { location.hash = '#/today' }
function again() { read.value = undefined; picking.value = false; typing.value = false; adding.value = false }

/** Opens the log for an exercise, in the workout under way or a new one. */
function log(row: Row<Exercise>) {
  if (!props.gym.current.value) startWorkout(props.gym, plannedFor(props.gym, row)?.day)
  location.hash = `#/log/${encodeURIComponent(row.key)}`
}
/** Remembers the scanned code on an exercise, so the next scan finds it. */
function learn(row: Row<Exercise>) {
  const code = read.value?.code
  if (code && !(row.data.codes ?? []).includes(code)) props.gym.exercises.update(row.key, { codes: [...(row.data.codes ?? []), code] })
  log(row)
}
function add() {
  const name = newName.value.trim()
  if (!name) return
  const r = read.value
  const row = props.gym.exercises.insert({
    name, unit: 'kg', increment: 2.5, dateCreated: new Date().toISOString(),
    ...(r?.brand ? { brand: r.brand } : {}), ...(r?.line ? { line: r.line } : {}), ...(r ? { codes: [r.code] } : {}),
  })
  log(row)
}
function submitTyped() { if (typed.value.trim()) { found(typed.value); typing.value = false } }

const info = (row: Row<Exercise>) => {
  const sessions = props.gym.sessions(row)
  const t = targetFor(props.gym, row)
  const planned = plannedFor(props.gym, row)?.planned
  return { last: lastBest(sessions) ?? 'Not yet', today: `${weight(t.weight)} kg`, plan: planned ? scheme(planned) : '3 × 8–12' }
}

onMounted(startCamera)
onBeforeUnmount(stopCamera)
</script>

<template>
  <div class="scan" role="dialog" aria-label="Scan a machine">
    <video ref="video" class="camera" playsinline muted aria-hidden="true" tabindex="-1"></video>
    <div class="shade"></div>

    <div class="top">
      <button class="round glass" type="button" aria-label="Close" @click="close"><Icon name="back" /></button>
      <span class="pill glass">Point at the code on the machine</span>
      <button v-if="canTorch" class="round glass" type="button" :aria-pressed="torch" aria-label="Light" @click="toggleTorch"><Icon name="flash" /></button>
      <span v-else class="round ghost-round"></span>
    </div>

    <svg v-if="!read && !picking" class="reticle" viewBox="0 0 160 160" fill="none" stroke="var(--volt)" stroke-width="6" stroke-linecap="round" aria-hidden="true">
      <path d="M4 40V14a10 10 0 0 1 10-10h26M120 4h26a10 10 0 0 1 10 10v26M156 120v26a10 10 0 0 1-10 10h-26M40 156H14a10 10 0 0 1-10-10v-26" />
    </svg>
    <p v-if="!read && !picking" class="hint small">
      {{ problem ?? 'Reads Technogym, Precor and Life Fitness codes. A code it does not know is remembered once you pick the machine.' }}
    </p>

    <div v-if="!read && !picking" class="bottom">
      <button class="btn quiet glass" type="button" @click="picking = true">Pick by hand</button>
      <button class="btn quiet glass" type="button" @click="typing = !typing"><Icon name="keyboard" :size="18" />Type a code</button>
      <form v-if="typing" class="typed" @submit.prevent="submitTyped">
        <input v-model="typed" class="input" placeholder="http://s.technogym.com/sel/arm_curl" aria-label="The code's text" />
        <button class="btn primary" type="submit">Read</button>
      </form>
    </div>

    <section v-if="read || picking" class="result">
      <div class="grab"></div>

      <template v-if="matches.length > 1 && !adding">
        <div class="stack">
          <span class="mut small">{{ [read?.brand, read?.line].filter(Boolean).join(' ') || 'One code' }} · {{ matches.length }} exercises</span>
          <h2 class="display name">Which exercise?</h2>
          <span class="mut small">This machine does more than one. Pick the one you start with; switch any time.</span>
        </div>
        <div class="choices">
          <button v-for="m in matches" :key="m.key" class="choice" type="button" @click="log(m)">
            <div class="stack grow"><span class="title">{{ m.data.name }}</span><span class="meta">{{ gym.sessions(m).length ? `Last ${info(m).last}` : 'New to you' }} · {{ info(m).plan }}</span></div>
            <span class="num fact volt">{{ info(m).today }}</span>
          </button>
        </div>
        <button class="btn quiet block" type="button" @click="another"><Icon name="plus" :size="18" />Another exercise on this machine</button>
        <button class="btn ghost" type="button" @click="again">Scan again</button>
      </template>

      <template v-else-if="match && !adding">
        <div class="machine">
          <span class="tile"><Icon name="machines" :size="30" /></span>
          <div class="stack">
            <span class="mut small">{{ machineLabel(match.data) }}</span>
            <h2 class="display name">{{ match.data.name }}</h2>
            <span class="pill small code">{{ read?.code }}</span>
          </div>
        </div>
        <div class="facts"><div v-for="(v, k) in { 'Last time': info(match).last, Today: info(match).today, Plan: info(match).plan }" :key="k" class="stack"><span class="tiny mut">{{ k }}</span><span class="num fact" :class="{ volt: k === 'Today' }">{{ v }}</span></div></div>
        <button class="btn primary block" type="button" @click="log(match)">Log {{ match.data.name.toLowerCase() }}</button>
        <div class="alts"><button class="btn ghost" type="button" @click="read = undefined; picking = true">Not this machine</button><button class="btn ghost" type="button" @click="another">It does another exercise too</button></div>
      </template>

      <template v-else-if="named && !adding">
        <div class="machine">
          <span class="tile"><Icon name="machines" :size="30" /></span>
          <div class="stack"><span class="mut small">{{ [read?.brand, read?.line].filter(Boolean).join(' ') }}</span><h2 class="display name">{{ named.data.name }}</h2></div>
        </div>
        <p class="mut" style="margin:0">You have a {{ named.data.name.toLowerCase() }} already. Pulse will remember this code on it.</p>
        <button class="btn primary block" type="button" @click="learn(named)">Log {{ named.data.name.toLowerCase() }}</button>
        <div class="alts"><button class="btn ghost" type="button" @click="read = undefined; picking = true">It’s another machine</button><button class="btn ghost" type="button" @click="again">Scan again</button></div>
      </template>

      <template v-else-if="read?.name && !adding">
        <div class="machine">
          <span class="tile"><Icon name="machines" :size="30" /></span>
          <div class="stack"><span class="mut small">{{ [read.brand, read.line].filter(Boolean).join(' ') }}</span><h2 class="display name">{{ read.name }}</h2><span class="pill small code">Read from {{ read.code.replace(/^https?:\/\//, '') }}</span></div>
        </div>
        <p class="mut" style="margin:0">New to Pulse. It starts with three sets of 8 to 12 and a double progression: change that in a plan.</p>
        <button class="btn primary block" type="button" @click="add">Add and log {{ read.name.toLowerCase() }}</button>
        <div class="alts"><button class="btn ghost" type="button" @click="read = undefined; picking = true">Pick by hand</button><button class="btn ghost" type="button" @click="again">Scan again</button></div>
      </template>

      <template v-else>
        <div class="stack">
          <h2 class="display name">{{ adding ? 'Add an exercise to this code' : read ? 'Which machine is this?' : 'Pick the machine' }}</h2>
          <span v-if="adding" class="mut small">Pick or name the other exercise this machine does. The next scan asks which one.</span>
          <span v-else-if="read" class="mut small">{{ read.brand ? `A ${read.brand} code` : 'A code' }} Pulse hasn’t seen. Pick the machine once and the next scan knows it.</span>
        </div>
        <div v-if="gym.exerciseRows.value.length" class="list choose">
          <button v-for="e in gym.exerciseRows.value.filter((x) => !matches.includes(x))" :key="e.key" class="row" type="button" @click="read ? learn(e) : log(e)">
            <div class="grow stack"><span class="title">{{ e.data.name }}</span><span class="meta">{{ machineLabel(e.data) }}</span></div>
            <Icon name="chev" class="sub" :size="18" />
          </button>
        </div>
        <form class="typed" @submit.prevent="add">
          <input v-model="newName" class="input" :placeholder="read?.brand ? `${read.brand} machine, such as Leg press` : 'New exercise, such as Leg press'" aria-label="Name of a new exercise" />
          <button class="btn primary" type="submit" :disabled="!newName.trim()">Add</button>
        </form>
        <button class="btn ghost" type="button" @click="again">Back to the camera</button>
      </template>
    </section>
  </div>
</template>

<style scoped>
.scan { position: fixed; inset: 0; z-index: 40; background: #050605; color: #f1f4ee; overflow: hidden; }
.camera { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgb(0 0 0 / 35%), transparent 30%, transparent 55%, rgb(0 0 0 / 50%)); }
.top { position: absolute; top: calc(env(safe-area-inset-top) + 16px); left: 20px; right: 20px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.glass { background: rgb(0 0 0 / 45%); color: #f1f4ee; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.ghost-round { visibility: hidden; }
.reticle { position: absolute; left: 50%; top: 38%; width: min(62vw, 260px); transform: translate(-50%, -50%); }
.hint { position: absolute; left: 32px; right: 32px; top: calc(38% + min(31vw, 130px) + 20px); text-align: center; color: #c9cfc8; margin: 0; }
.bottom { position: absolute; left: 20px; right: 20px; bottom: calc(env(safe-area-inset-bottom) + 28px); display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
.bottom .typed { width: 100%; }
.typed { display: flex; gap: 8px; }
.result {
  position: absolute; left: 0; right: 0; bottom: 0; margin: 0 auto; max-width: 560px; max-height: 80dvh; overflow: auto;
  background: var(--sheet); color: var(--ink); border-radius: 32px 32px 0 0;
  padding: 12px 20px calc(env(safe-area-inset-bottom) + 28px); display: flex; flex-direction: column; gap: 14px;
}
.grab { width: 40px; height: 4px; border-radius: 2px; background: var(--line); align-self: center; }
.machine { display: flex; gap: 14px; align-items: center; }
.tile { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 18px; background: var(--alt); color: var(--volt); flex: none; }
.name { font-size: 30px; }
.code { align-self: flex-start; color: var(--mut); max-width: 100%; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
.facts { display: flex; justify-content: space-between; padding: 14px; border-radius: 18px; background: var(--alt); }
.fact { font-size: 20px; }
.alts { display: flex; justify-content: center; gap: 18px; }
.choose { background: var(--alt); max-height: 36dvh; overflow: auto; }
.choices { display: flex; flex-direction: column; gap: 10px; }
.choice { display: flex; align-items: center; gap: 12px; padding: 16px; border-radius: 18px; background: var(--alt); text-align: left; }
.choice .grow { flex: 1; min-width: 0; }
.choice .title { font-weight: 600; font-size: 17px; }
.choice .meta { font-size: 13px; color: var(--mut); }
.choice:active { outline: 1.5px solid var(--volt); }
@media (min-width: 960px) { .result { bottom: 24px; border-radius: 28px; } }
</style>
