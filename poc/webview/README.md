# Overlay POC #3 — `<webview>` (cells as DOM elements)

**Branch:** `design-refresh/10.0-poc-webview`

## What it proves
Render each proxied cell as a DOM `<webview>` instead of a native `WebContentsView`. Because the cell is now a real element in the renderer DOM, **any HTML overlay composites on top of it with plain `z-index`** — non-disruptively, while the live page keeps rendering and stays interactive. This is the "full / universal overlay" capability the app can't do today.

The trick is the overlay layer is `position:absolute; z-index; pointer-events:none`, so passive overlays (ghost cursor, select checkmark, hover ring, tooltip) draw over the page but let mouse/keyboard fall through to it. Only input-capturing overlays (the right-click context menu) flip `pointer-events:auto`.

## Run
```
npm run poc:webview
# route cells through real proxies (optional):
# POC_PROXY_0=http://user:pass@host:port POC_PROXY_1=socks5://host:port  npm run poc:webview
```

## What to look at
- The **ghost cursor** and **hover ring** track over the *live* page. Click **Select mode** → a **checkmark badge** overlays the cell. **Right-click** → a context menu.
- Toggle **Overlays OFF** to confirm they were genuinely floating over live content.
- **Scroll / type in the page itself** (e.g. the DuckDuckGo search box) *while* overlays are showing — input passes straight through. That is the thing native `WebContentsView` makes impossible.

## Trade-offs observed
| | |
|---|---|
| **Overlay capability** | ✅ Universal. Anything HTML, over any cell, non-disruptive. The cleanest overlay story of all options. |
| **Plumbing** | ✅ Low. No main-process paint/input forwarding — the cell is just a DOM tag; nav (`reload`/`goBack`) is a method call. Far less code than OSR. |
| **Proxy isolation** | ✅ Preserved. Per-`partition` Session + `setProxy`, identical to today. Fail-closed posture carries over. (Re-verify WebRTC/leak guards per webview before trusting it.) |
| **GPU / perf** | ✅ Each `<webview>` is its own GPU-composited process, like today — no per-frame readback. Expect parity with the current `WebContentsView`. |
| **Official status** | ⚠️ **Electron discourages `<webview>`** ("not guaranteed to remain", historically buggy, separate architectural track). This is the headline risk: betting the cell substrate on a deprecated-leaning API. |
| **Feature parity to re-validate** | ⚠️ Per-cell emulation (device metrics / viewport), the mirror agent preload, crash/`render-process-gone` handling, `setBounds`-style precise placement (now CSS layout), context-menu/permission handlers — all exist for `<webview>` but via different APIs; each needs porting + a test. |

## Bottom line
The **least-code path to universal overlays**, and it preserves GPU compositing. The cost is strategic: depending on an API Electron openly steers people away from. Good if we accept that risk or treat it as a stepping stone; risky as the permanent foundation.
