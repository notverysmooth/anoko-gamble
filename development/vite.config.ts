import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// A classic script can be loaded by double-clicking the HTML under file://.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    vue(),
    {
      name: 'standalone-file-entry',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          return html.replace(/<script type="module" crossorigin/g, '<script defer')
            .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"')
        },
      },
      writeBundle() {
        cpSync(resolve('../assets'), resolve('dist/assets'), { recursive: true })
      },
    },
  ],
  build: {
    assetsDir: 'app',
    modulePreload: false,
    rollupOptions: { output: { format: 'iife', name: 'AnokoGamble' } },
  },
})
