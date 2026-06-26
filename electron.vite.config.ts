import { resolve, basename } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

// CSS-Module class-name output. Dev emits a readable, traceable name in the DOM
// (`<file>__<local>`, e.g. `appshell__toolbar__control`) so DevTools pinpoints
// the element + its source file with no hash noise; production hashes for
// obfuscation + size. The file prefix keeps dev names collision-free while
// classes are mid-migration to globally-unique BEM blocks — once the rename is
// complete this can be simplified to the bare `'[local]'` name.
const devScopedName = (name: string, filename: string): string =>
  `${basename(filename).replace(/\.module\.\w+$/, '')}__${name}`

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
        }
      },
      css: {
        modules: {
          generateScopedName: isProd ? '[hash:base64:6]' : devScopedName
        }
      },
      plugins: [react()]
    }
  }
})
