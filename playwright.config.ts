import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  outputDir: 'test-results',
  globalSetup: './e2e/global-setup.ts',
  // One app per spec file; each has its own home, project and profile.
  workers: 3,
})
