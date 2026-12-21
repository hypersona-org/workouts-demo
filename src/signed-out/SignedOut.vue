<script setup lang="ts">
import Icon from '../Icon.vue'
import { FEATURES, ROWS, SHOT, STEPS } from './content'
import hypersonaGlyph from './hypersona-glyph.svg'

// The page before Connect, built like the Folio and Chronicle pages and kept in Pulse's own "Chalk and Volt" look:
// graphite, one volt accent and condensed numbers. The picture in the middle is the built app and the consent card
// Hypersona shows, drawn here and stored nowhere.
const props = defineProps<{ session: unknown, note: string }>()
const emit = defineEmits<{ failed: [note: string] }>()
// The Connect button says itself why connecting failed. Offline the reason is known here, so only this note shows.
const notConnected = (event: Event) => {
  if (navigator.onLine) { emit('failed', ''); return }
  event.preventDefault()
  emit('failed', 'You’re offline. Connect again when you’re back online.')
}

const ICON = `${import.meta.env.BASE_URL}icon.svg`
const SOURCE = 'https://github.com/hypersona-org/workouts-demo'
const connect = (el: unknown) => { if (el) (el as { session: unknown }).session = props.session }
const OTHERS: [string, string][] = [
  ['Folio', 'https://folio.hypersona.org/'],
  ['Chronicle', 'https://chronicle.hypersona.org/'],
  ['Recall', 'https://recall.hypersona.org/'],
]
</script>

<template>
  <main class="so">
    <header class="so-top">
      <span class="so-brand"><img :src="ICON" width="32" height="32" alt="" />Pulse</span>
      <a class="so-code" :href="SOURCE" target="_blank" rel="noopener">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" /></svg>
        Code
      </a>
    </header>

    <section class="so-hero">
      <p class="so-kicker"><span class="so-new">New</span>Scan, log, and follow the curve</p>
      <h1 class="so-title">Your training, on a curve <span class="so-mark">you own.</span></h1>
      <p class="so-body">
        Pulse keeps every set, plan and machine in your own Hypersona persona. It works at the gym without signal.
      </p>
      <div class="so-connect">
        <p v-if="note" class="so-note" role="status">{{ note }}</p>
        <hypersona-connect :ref="connect" @hypersona-connect-error="notConnected"></hypersona-connect>
        <p class="so-small">Hypersona asks you first, and you can stop Pulse any time.</p>
      </div>
    </section>

    <div class="so-stage-row" aria-hidden="true">
      <div class="so-stage">
        <svg class="so-curve" viewBox="0 0 1200 400" preserveAspectRatio="none"><path d="M0 360 L240 360 L300 300 L520 300 L580 230 L800 230 L860 150 L1200 150" /></svg>
        <figure class="so-window">
          <div class="so-window-bar"><span class="so-dots"><i></i><i></i><i></i></span><span>pulse.hypersona.org</span></div>
          <img :src="SHOT" alt="" width="1440" height="900" />
        </figure>
        <div class="so-consent">
          <div class="so-consent-app">
            <img :src="ICON" alt="" width="24" height="24" />
            <span class="so-consent-name">Pulse</span>
            <span class="so-reviewed">Reviewed by Hypersona</span>
          </div>
          <p class="so-consent-title">Pulse would like to use your Personal persona</p>
          <div v-for="row in ROWS" :key="row.kind" class="so-consent-row">
            <span>
              <span class="so-consent-kind">{{ row.kind }}</span>
              <span class="so-consent-actions">{{ row.actions }}</span>
            </span>
            <span class="so-switch on"></span>
          </div>
          <div class="so-consent-buttons"><span>Don't allow</span><span class="allow">Allow</span></div>
        </div>
        <p class="so-agent"><i></i>Arm curl <b>+2.5 kg</b> in 8 weeks</p>
      </div>
    </div>

    <section class="so-features" aria-label="What Pulse does">
      <article v-for="f in FEATURES" :key="f.title" class="so-feature">
        <span class="so-feature-icon"><Icon :name="f.icon" :size="20" /></span>
        <h2>{{ f.title }}</h2>
        <p>{{ f.text }}</p>
      </article>
    </section>

    <ol class="so-steps">
      <li v-for="([title, text], i) in STEPS" :key="title">
        <span class="so-step-number">{{ i + 1 }}</span>
        <h2>{{ title }}</h2>
        <p>{{ text }}</p>
      </li>
    </ol>

    <footer class="so-foot">
      <span class="so-brand small"><img :src="ICON" width="24" height="24" alt="" />Pulse</span>
      <nav class="so-links" aria-label="More apps">
        <span>Also try</span>
        <a v-for="[name, href] in OTHERS" :key="name" :href="href" target="_blank" rel="noopener">{{ name }}</a>
        <a :href="SOURCE" target="_blank" rel="noopener">Source on GitHub</a>
        <a href="legal/terms">Terms</a>
        <a href="legal/privacy">Privacy</a>
      </nav>
      <p class="so-made">
        <span>Your training stays in</span>
        <span class="so-made-where"><a class="so-hypersona" href="https://hypersona.org/" target="_blank" rel="noopener"><img :src="hypersonaGlyph" alt="" width="28" height="21" />Hypersona</a><span>· hosted in the EU</span></span>
      </p>
      <p class="so-tm">Technogym, Precor, Life Fitness, Cybex, Hammer Strength and Matrix are trademarks of their owners. Pulse is not affiliated with or endorsed by them; it reads the codes on their machines.</p>
    </footer>
  </main>
</template>

<style scoped>
.so { min-height: 100dvh; padding-top: env(safe-area-inset-top); }
.so a { text-decoration: none; }

.so-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 48px; }
.so-brand { display: inline-flex; align-items: center; gap: 10px; font: 700 26px/1 var(--display); }
.so-brand img { border-radius: 9px; }
.so-brand.small { font-size: 20px; }
.so-brand.small img { border-radius: 7px; }
.so-code { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; background: var(--sheet); font-weight: 600; font-size: 14px; }
.so-code:hover { border-color: var(--mut); }

/* Hero */
.so-hero { display: flex; flex-direction: column; align-items: center; gap: 22px; padding: 72px 24px 56px; text-align: center; }
.so-kicker { display: inline-flex; align-items: center; gap: 8px; margin: 0; padding: 5px 14px 5px 5px; border-radius: 999px; background: var(--volt-soft); border: 1px solid var(--volt-line); color: var(--volt); font-weight: 600; font-size: 13px; }
.so-new { padding: 2px 8px; border-radius: 999px; background: var(--volt); color: var(--volt-ink); font-weight: 700; font-size: 12px; }
.so-title { margin: 0; max-width: 900px; font: 700 100px/0.92 var(--display); letter-spacing: -0.01em; text-transform: uppercase; text-wrap: balance; }
.so-mark { position: relative; display: inline-block; isolation: isolate; white-space: nowrap; color: var(--volt); }
.so-mark::before { content: ''; position: absolute; z-index: -1; left: -6px; right: -6px; top: 0.58em; height: 0.3em; border-radius: 6px; background: var(--volt-line); transform: rotate(-1.5deg); }
.so-body { max-width: 600px; margin: 0; color: var(--mut); font-size: 19px; line-height: 1.55; }
.so-connect { display: flex; flex-direction: column; align-items: center; gap: 12px; padding-top: 6px; }
.so-small { margin: 0; color: var(--sub); font-size: 13px; }
.so-note { margin: 0 0 4px; padding: 10px 14px; border-radius: 14px; background: var(--alt); }

/* The picture: the built app in a window, the consent card and one note. */
.so-stage-row { padding: 0 48px 24px; }
.so-stage { position: relative; overflow: hidden; height: 700px; border-radius: 32px; border: 1px solid var(--line);
  background: radial-gradient(60% 80% at 85% 0%, #2b3a12, transparent 70%), linear-gradient(180deg, #181b19, #121513); }
.so-curve { position: absolute; z-index: 0; inset: auto 0 40px; width: 100%; height: 400px; fill: none; stroke: var(--volt); stroke-width: 3; opacity: 0.25; vector-effect: non-scaling-stroke; }
.so-window, .so-consent, .so-agent { z-index: 1; }
.so-window { position: absolute; top: 64px; left: 12.5%; width: 75%; margin: 0; overflow: hidden; border-radius: 14px 14px 0 0; border: 1px solid var(--raised); background: var(--bg); box-shadow: 0 30px 80px rgb(0 0 0 / 60%); }
.so-window-bar { position: relative; display: flex; align-items: center; justify-content: center; height: 32px; background: var(--sheet); border-bottom: 1px solid var(--line); color: var(--sub); font-size: 12px; }
.so-dots { position: absolute; left: 16px; display: flex; gap: 6px; }
.so-dots i { width: 10px; height: 10px; border-radius: 50%; background: var(--raised); }
.so-window img { display: block; width: 100%; height: auto; }

/* The consent card, in Hypersona's own type and colours, as the person sees it on Hypersona. */
.so-consent { position: absolute; left: 40px; bottom: 40px; display: flex; flex-direction: column; gap: 14px; width: 340px; padding: 22px;
  border-radius: 17px; background: #fff; box-shadow: 0 24px 60px rgb(0 0 0 / 50%); color: #251540; font-family: 'IBM Plex Sans', var(--body); font-weight: 400; text-align: left; }
.so-consent-app { display: flex; align-items: center; gap: 8px; }
.so-consent-app img { border-radius: 6px; }
.so-consent-name { font: 700 17px/19px 'Chivo', var(--body); letter-spacing: -0.015em; }
.so-reviewed { padding: 3px 8px; border-radius: 77px; background: #eadff8; font-size: 9.4px; font-weight: 500; line-height: 12.5px; }
.so-consent-title { margin: 0; font: 700 17px/22px 'Chivo', var(--body); letter-spacing: -0.015em; }
.so-consent-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; border-top: 0.78px solid #e8e0f0; }
.so-consent-row > span:first-child { display: flex; flex-direction: column; gap: 1.5px; }
.so-consent-kind { font-size: 11.7px; font-weight: 600; line-height: 15.6px; }
.so-consent-actions { color: #6d5a8a; font-size: 10.1px; line-height: 14px; }
.so-switch { position: relative; flex: none; width: 25px; height: 14px; border: 1px solid #0b6e99; border-radius: 7px; background: #0b6e99; }
.so-switch::after { content: ''; position: absolute; top: 1px; left: 12px; width: 10px; height: 10px; border-radius: 50%; background: #fff; }
.so-consent-buttons { display: flex; gap: 8px; }
.so-consent-buttons span { flex: 1; padding: 9px 12px; border: 1.17px solid #e8e0f0; border-radius: 9.4px; font-size: 11.7px; font-weight: 600; line-height: 15.6px; text-align: center; }
.so-consent-buttons .allow { border-color: #7c5cbf; background: #7c5cbf; color: #fef9f6; }

.so-agent { position: absolute; top: 420px; right: 48px; display: flex; align-items: center; gap: 8px; margin: 0; padding: 10px 18px 10px 14px;
  border-radius: 999px; background: var(--volt); color: var(--volt-ink); box-shadow: 0 10px 30px rgb(0 0 0 / 45%); font-weight: 600; font-size: 14px; white-space: nowrap; }
.so-agent b { font: 700 17px/1 var(--display); }
.so-agent i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--volt-ink); }

/* What it does */
.so-features { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; max-width: 1344px; margin: 0 auto; padding: 72px 48px 0; }
.so-feature { display: flex; flex-direction: column; gap: 10px; padding: 24px; border-radius: 24px; background: var(--sheet); }
.so-feature-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: var(--volt-soft); color: var(--volt); }
.so-feature h2, .so-steps h2 { margin: 6px 0 0; font: 700 28px/1.05 var(--display); }
.so-feature p, .so-steps p { margin: 0; color: var(--mut); font-size: 15px; line-height: 1.55; font-weight: 400; }

/* How it works */
.so-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px; max-width: 1344px; margin: 0 auto; padding: 72px 72px 80px; list-style: none; }
.so-steps li { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.so-step-number { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--volt-line); color: var(--volt); font: 700 18px/1 var(--display); }

/* Footer */
.so-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 32px; padding: 28px 96px 36px; background: var(--sheet); border-top: 1px solid var(--line); }
.so-links { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; color: var(--sub); font-size: 14px; }
.so-links a { color: var(--mut); font-weight: 600; }
.so-links a:hover { color: var(--ink); }
.so-made { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0; color: var(--mut); font-size: 14px; }
/* Kept together: on a narrow phone the line breaks before them, never before the dot. */
.so-made-where { display: inline-flex; align-items: center; gap: 10px; white-space: nowrap; }
.so-hypersona { display: inline-flex; align-items: center; gap: 8px; color: var(--ink); font: 700 19px/22px 'Chivo', var(--body); letter-spacing: -0.02em; }
.so-hypersona img { filter: invert(1); }
.so-tm { flex-basis: 100%; margin: 0; color: var(--sub); font-size: 12px; font-weight: 400; }

/* Between a tablet and a wide screen the window would be too small to read: only the card and the note stay. */
@media (max-width: 1100px) {
  .so-stage { display: flex; flex-direction: column; align-items: center; gap: 28px; height: auto; padding: 28px 24px; }
  .so-window { display: none; }
  .so-consent, .so-agent { position: relative; inset: auto; }
  .so-consent { width: min(100%, 340px); }
  .so-features { grid-template-columns: minmax(0, 1fr); max-width: 640px; }
  .so-steps { padding: 72px 48px 80px; }
}

@media (max-width: 760px) {
  .so-top { padding: 16px 20px; }
  .so-hero { gap: 18px; padding: 32px 20px 32px; }
  .so-kicker { font-size: 12px; }
  .so-title { font-size: 58px; }
  .so-body { font-size: 17px; }
  .so-stage-row { padding: 0 20px; }
  .so-stage { border-radius: 24px; padding: 24px 16px; }
  .so-features { gap: 14px; padding: 48px 20px 0; }
  .so-steps { grid-template-columns: minmax(0, 1fr); gap: 28px; padding: 56px 24px 48px; }
  .so-foot { flex-direction: column; align-items: flex-start; padding: 24px 24px calc(env(safe-area-inset-bottom) + 36px); }
}

@media (prefers-reduced-motion: no-preference) {
  .so-window, .so-consent, .so-agent { animation: so-rise 500ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .so-consent { animation-delay: 120ms; }
  .so-agent { animation-delay: 240ms; }
}
@keyframes so-rise { from { opacity: 0; transform: translateY(12px); } }
</style>
