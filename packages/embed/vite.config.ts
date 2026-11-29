import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

const packageJson = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }

export default defineConfig({
  resolve: {
    alias: {
      '@marku/client': fileURLToPath(
        new URL('../client/src/index.ts', import.meta.url),
      ),
    },
  },
  define: {
    __MARKU_EMBED_VERSION__: JSON.stringify(packageJson.version),
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    lib: {
      entry: 'src/index.ts',
      name: 'MarkuEmbed',
      formats: ['es', 'iife'],
      fileName: (format) =>
        format === 'iife' ? 'marku-embed.iife.js' : 'marku-embed.js',
    },
  },
  test: {
    environment: 'jsdom',
    restoreMocks: true,
  },
})
