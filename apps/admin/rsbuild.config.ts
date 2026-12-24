import { readFileSync } from 'node:fs'
import { defineConfig } from '@rsbuild/core'
import { pluginReact } from '@rsbuild/plugin-react'
import { pluginTailwindcss } from '@rsbuild/plugin-tailwindcss'

const packageJson = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }

export default defineConfig({
  plugins: [pluginReact(), pluginTailwindcss()],
  html: {
    template: './index.html',
  },
  source: {
    entry: {
      index: './src/main.tsx',
    },
    define: {
      __MARKU_VERSION__: JSON.stringify(packageJson.version),
    },
    tsconfigPath: './tsconfig.app.json',
  },
  server: {
    port: 36581,
    strictPort: true,
    proxy: {
      '/api/v1': {
        target: process.env.MARKU_API_PROXY_TARGET ?? 'http://localhost:36580',
      },
    },
  },
})
