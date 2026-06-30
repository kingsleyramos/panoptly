import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

// CSS-Module class-name output. Dev emits the LITERAL BEM name in the DOM
// (`'[local]'`, e.g. `cell-tile__footer`, `button--primary`) so DevTools shows
// exactly what the stylesheet calls it, no hash noise; production hashes for
// obfuscation + size. Safe to drop the hash in dev because the BEM rename made
// every block__element name globally unique (no cross-file collisions).
export default defineConfig(({ command }) => {
  const isProd = command === 'build'
  return {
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
          '@shared': resolve('src/shared'),
          '@ui': resolve('src/renderer/src/ui'),
        }
      },
      css: {
        modules: {
          generateScopedName: isProd ? '[hash:base64:6]' : '[local]'
        }
      },
      plugins: [react()]
    }
  }
})
