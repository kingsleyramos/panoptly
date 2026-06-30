// @ts-check
import js from '@eslint/js'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

// flat/recommended is an array of config objects; spread it for TypeScript support.
// The second item (flat/eslint-recommended) disables rules TypeScript supersedes
// (including no-undef, no-redeclare, etc.) — leaving TypeScript as the source of truth.
const tsRecommended = /** @type {import('eslint').Linter.Config[]} */ (
  tsPlugin.configs['flat/recommended']
)

export default /** @type {import('eslint').Linter.Config[]} */ ([
  // ── Ignore build outputs ──────────────────────────────────────────────────
  { ignores: ['out/**', 'node_modules/**', 'resources/**', '*.d.ts', 'docs/design/**'] },

  // ── JS config / script files ─────────────────────────────────────────────
  {
    ...js.configs.recommended,
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
  },

  // ── TypeScript-ESLint recommended (scoped to TS/TSX) ─────────────────────
  // Spread each config item and pin it to TS files (flat/recommended is
  // un-scoped by default; scoping prevents it from interfering with JS files).
  ...tsRecommended.map((cfg) => ({
    ...cfg,
    files: ['**/*.{ts,tsx}'],
  })),

  // ── Shared TypeScript rules + parser ─────────────────────────────────────
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    },
    rules: {
      // TypeScript's type system supersedes these JS rules.
      'no-undef': 'off',
      'no-unused-vars': 'off',

      // Start as warn — will be hardened to error in a follow-up PR once the
      // codebase is fully annotated. (~11 explicit-any sites today.)
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      '@typescript-eslint/no-non-null-assertion': 'warn',
      // require() imports are common in Node/Electron scripts; allow with warning
      '@typescript-eslint/no-require-imports': 'warn',
    },
  },

  // ── Renderer (Chromium) — browser globals + React Hooks ──────────────────
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        // electron contextBridge injects window.panoptly — trust the preload d.ts
      },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },

  // ── Main / preload / shared — Node + Electron globals ────────────────────
  {
    files: [
      'src/main/**/*.ts',
      'src/preload/**/*.ts',
      'src/shared/**/*.ts',
      'scripts/**/*.{js,ts}',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  // ── Config / build files ──────────────────────────────────────────────────
  {
    files: [
      'electron.vite.config.ts',
      'vitest.config.ts',
      'playwright.config.ts',
      'eslint.config.js',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  // ── Test files — relax some rules that don't apply to tests ──────────────
  {
    files: ['**/__tests__/**', 'tests/**'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      // Non-null assertions and explicit any are common and intentional in test fixtures
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      // React hooks rules produce false positives in fixture/helper functions
      'react-hooks/rules-of-hooks': 'off',
    },
  },
])
