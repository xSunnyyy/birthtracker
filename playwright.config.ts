import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 15_000,
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4317' },
  webServer: { command: 'npm run build && npx vite preview --port 4317 --strictPort', port: 4317 },
})
