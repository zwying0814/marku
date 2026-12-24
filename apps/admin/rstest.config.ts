import { defineConfig } from '@rstest/core'
import { withRsbuildConfig } from '@rstest/adapter-rsbuild'

export default defineConfig({
  extends: withRsbuildConfig(),
  testEnvironment: 'jsdom',
  setupFiles: ['./src/test/setup.ts'],
  restoreMocks: true,
})
