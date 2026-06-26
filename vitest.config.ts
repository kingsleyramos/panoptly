import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/shared/**/*.ts',
        'src/renderer/src/lib/**/*.ts',
        'src/renderer/src/components/**/*.tsx',
        'src/renderer/src/CellChrome.tsx',
        'src/renderer/src/ConfigPanel.tsx',
        'src/renderer/src/ParkedTray.tsx',
      ],
      exclude: ['**/__tests__/**', 'src/test-setup.ts', '**/*.d.ts'],
    },
  },
  resolve: {
    alias: {
      // Match the aliases the app uses so test imports resolve correctly
      '@': resolve(__dirname, 'src/renderer/src'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
    },
  },
  // Prevent Tailwind/PostCSS from running in tests — not needed for logic tests
  css: { modules: { localsConvention: 'camelCase' } },
})
