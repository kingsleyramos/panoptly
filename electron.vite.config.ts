import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        output: { format: 'cjs', entryFileNames: '[name].js' }
      }
    },
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    build: {
      rollupOptions: {
        // Two preloads: the renderer bridge (index) and the per-cell mirror
        // agent injected into every cell's web view (Phase M).
        input: {
          index: resolve('src/preload/index.ts'),
          cellAgent: resolve('src/preload/cellAgent.ts')
        },
        output: { format: 'cjs', entryFileNames: '[name].js' }
      }
    },
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
      }
    },
    plugins: [react()]
  }
})
