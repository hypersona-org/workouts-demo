import { defineConfig, devices } from '@playwright/test'

// Phone checks of Pulse in a browser, against the app with its data kept in memory (e2e/fake-store.ts).
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:5174', trace: 'off' },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'vite --port 5174 --strictPort',
    env: { PULSE_E2E: '1' },
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
  },
})
