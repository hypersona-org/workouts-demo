import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { clientDocument } from './scripts/client-document.mjs'
import { legalPages } from './scripts/legal.mjs'

// The browser tests (e2e/) run the app with each kind kept in memory: with PULSE_E2E set, the app's store import
// resolves to e2e/fake-store.ts. Builds for Pages never set it.
const memoryStore: Plugin = {
  name: 'pulse-e2e-memory-store',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === './store' && importer?.endsWith('/src/App.vue')) return fileURLToPath(new URL('./e2e/fake-store.ts', import.meta.url))
  },
}

// The app runs at the root of https://pulse.hypersona.org. Set BASE_PATH to serve it from a subpath instead.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    ...(process.env.PULSE_E2E ? [memoryStore] : []),
    clientDocument('Pulse'),
    legalPages('Pulse'),
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('hypersona-') } } })],
  build: { target: 'es2022' },
})
