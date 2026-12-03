import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { clientDocument } from './scripts/client-document.mjs'

// The app runs at the root of https://pulse.hypersona.org. Set BASE_PATH to serve it from a subpath instead.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    clientDocument('Pulse'),vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('hypersona-') } } })],
  build: { target: 'es2022' },
})
