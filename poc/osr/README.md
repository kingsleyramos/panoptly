# Overlay POC #2 — Offscreen render → DOM `<canvas>`

**Branch:** `design-refresh/10.0-poc-osr`

## What it proves
Render the proxied page **offscreen** (it's never a visible native view) and paint its frames into a `<canvas>` in the renderer DOM. The cell is now an ordinary DOM element, so HTML overlays composite on top with trivial `z-index` — the same **universal, non-disruptive overlay** as the webview option, but built on the **supported** `BrowserWindow`/`WebContentsView` + `offscreen` API instead of the discouraged `<webview>`.

Input is forwarded with **`sendInputEvent`** — the *exact* API the app's mirror/co-pilot feature already uses — so the offscreen page stays interactive (move, click, scroll, type all work).

## Run
```
npm run poc:osr
# route the cell through a real proxy (optional):
# POC_PROXY=http://user:pass@host:port  npm run poc:osr
```

## What to look at
- The Wikipedia page renders **inside the canvas**, with the ghost cursor / hover ring / select badge / tooltip / right-click menu floating on top (all HTML).
- **Click links, scroll, and type** (e.g. a search field) — input is forwarded to the live page.
- Watch the **fps** readout: this POC uses the deliberately-naive `toDataURL` transport, so it'll be modest. That number is the headline trade-off (see below).

## Trade-offs observed
| | |
|---|---|
| **Overlay capability** | ✅ Universal, identical to webview — anything HTML, over any cell, non-disruptive. |
| **API support** | ✅ Supported, first-class (`offscreen` + `WebContentsView`/`BrowserWindow`). No reliance on the discouraged `<webview>`. This is its big edge over POC #3. |
| **Reuses existing infra** | ✅ `sendInputEvent` is already the app's mirror plumbing — input forwarding is a known quantity here. |
| **Perf — the core risk** | ⚠️ This demo's `toDataURL` (PNG-encode + IPC + decode every frame) is the *slow* path. Production must use **`getBitmap`** (raw BGRA, no encode) or, on Electron 30+, **`offscreen: { useSharedTexture: true }`** to pass the GPU texture across with zero readback. At 30 cells, frame transport + compositing is the thing to prove out — budget a real perf pass. |
| **Input fidelity** | ⚠️ Coordinate-based replay is approximate: this POC handles mouse/scroll/basic keys, but **IME/composition, native drag-and-drop, exact modifier+key mapping, and right-click→native menus** need careful work. Mirror already hits some of this; it's solvable but not free. |
| **Plumbing / migration** | ⚠️ Heaviest of the options: a frame pipeline + input layer + canvas sizing/DPR + focus management per cell, replacing today's `setBounds` placement. |
| **Misc** | Accessibility (the page is now pixels, not a focusable subtree), text selection, and `<video>`/WebGL pages all need verification under OSR. |

## Bottom line
The **supported, future-proof** route to universal overlays — it keeps us on first-class Electron APIs and reuses the mirror input pipeline. The price is the most engineering (frame pipeline + input fidelity) and a real **perf question at grid scale** that the GPU shared-texture path is designed to answer. If we want one foundation to bet on long-term, this is the strongest candidate — pending a perf spike with `getBitmap`/shared-texture.
