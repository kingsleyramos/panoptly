# Panoptly Design Language — portable token package

A framework-agnostic export of Panoptly's design tokens, ready to drop into **any** application.
The single source of truth is `tokens/*.json` (W3C Design Tokens format); [Style Dictionary](https://styledictionary.com)
generates every format under `dist/`.

```
tokens/
  tokens.json         Source of truth — dark base (color, space, radius, size, type, shadow, motion)
  tokens.light.json   Light-theme overrides
build.js              Style Dictionary build (verbatim values; no px→rem / ms→s conversion)
dist/                 Generated exports (committed — the deliverable):
  tokens.css            CSS custom properties — :root (dark) + [data-theme="light"] (overrides)
  _tokens.scss          SCSS variables
  tokens.js             ES module — camelCase consts
  tokens.d.ts           TypeScript declarations
  tokens.flat.json      Flat { "name": "value" } map (design-tool / codegen friendly)
  tailwind.preset.cjs   Tailwind preset (theme.extend)
DESIGN-LANGUAGE.md    The portable design-language spec (principles + foundations + component contracts)
```

## Use it in another app

- **Plain CSS / any framework** — copy `dist/tokens.css`, import it once, and reference `var(--color-…)`,
  `var(--space-…)`, etc. Add `data-theme="light"` on any root element to switch themes.
- **Sass** — `@use 'dist/tokens' as *;` then reference `$color-surface-cell`, `$space-4`, …
- **JS / TS** — `import { colorAccentStrong, spaceMd } from './dist/tokens.js'` (typed via `tokens.d.ts`).
- **Tailwind** — `presets: [require('./dist/tailwind.preset.cjs')]` in `tailwind.config.js`.
- **Design tools / codegen** — consume `dist/tokens.flat.json` or the DTCG source `tokens/tokens.json`.

## Regenerate

```bash
npm install     # once — installs Style Dictionary locally (node_modules is gitignored)
npm run build   # rewrites dist/ from tokens/*.json
```

Edit tokens in `tokens/*.json` only, then rebuild — never hand-edit `dist/`. Values are emitted
**verbatim** so the export matches the shipped app 1:1.
