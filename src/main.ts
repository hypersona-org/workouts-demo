import { createApp } from 'vue'
import '@hypersona-org/sdk/connect'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')

// Installable and opens offline at the gym. Only in a build: the dev server serves changing files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined)
}
