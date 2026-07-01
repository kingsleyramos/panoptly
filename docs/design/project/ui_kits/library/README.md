# Panoptly Component Library (visual gallery)

A browseable, live-themeable gallery of every Panoptly primitive. Open `index.html` and click into any
component — each page shows its variants, sizes, and states, with a **dark/light + accent switcher** in the
top bar. Every page is driven entirely by the portable token export
(`../../design-language/dist/tokens.css`), so the gallery doubles as a live proof that the token package
themes the whole system.

## Structure
- `index.html` — the gallery home (components grouped by Core / Data / Feedback / Overlays).
- `<component>.html` — one page per component (29 total).
- `gallery.build.mjs` — the generator (component specs → pages). No dependencies.
- `_icons.json` — inline Lucide glyph data (v1.21) used by the generator.

## Regenerate
```bash
node gallery.build.mjs   # rewrites index.html + every <component>.html
```
Edit the component specs in `gallery.build.mjs`, then rerun. The pages are generated — don't hand-edit them.
If token names change, rebuild the design-language package first (`../../design-language`), then regenerate.
