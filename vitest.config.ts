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
        'src/renderer/src/cells/**/*.{ts,tsx}',
        'src/renderer/src/shell/**/*.{ts,tsx}',
        'src/renderer/src/table/**/*.{ts,tsx}',
        'src/renderer/src/hooks/**/*.ts',
      ],
      exclude: ['**/__tests__/**', 'src/test-setup.ts', '**/*.d.ts'],
    },
  },
  resolve: {
    alias: {
      // Match the aliases the app uses so test imports resolve correctly
      '@': resolve(__dirname, 'src/renderer/src'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      '@shared': resolve(__dirname, 'src/shared'),
      '@ui': resolve(__dirname, 'src/renderer/src/ui'),
    },
  },
  // Prevent Tailwind/PostCSS from running in tests — not needed for logic tests
  css: { modules: { localsConvention: 'camelCase' } },
})
