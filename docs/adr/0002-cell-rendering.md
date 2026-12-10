# 0002. How cells are drawn: `<webview>`

**Status:** Accepted, 2026-12-10. Closes the E1 question ADR 0001 left open.
**Revisit:** if Electron deprecates or breaks `<webview>`, or a Mac run of E1 contradicts these numbers.

## Context
ADR 0001 kept Electron and moved cells inside the renderer, with two candidates to prove at 25 to 30 live proxied cells: (A) a `<webview>` per cell, and (B) offscreen rendering with `useSharedTexture`, each frame imported in main and drawn into a `<canvas>`. E1 built both on one harness (`poc/e1/`, run with `npm run poc:e1`) and measured everything ADR 0001 listed. A third mode, a native `WebContentsView` per cell (how today's app draws cells), was measured for memory and CPU only, as the baseline for brief success criterion 3.

Every run used 30 cells with a fixed 1280×800 device viewport scaled down by CSS to fit (scale 0.175, 6×5 grid), one persistent partition per cell, and only offline servers: 10 cells through an HTTP proxy that requires a login, 10 through SOCKS5 with a login via the in-app relay, and 10 through a plain HTTP proxy. "All video" means every cell playing a looping 640×360 VP9 clip. This GPU has no VP9 hardware decode, so that test is the worst case.

**Machine:** Windows 10 Pro 19045, Intel i7-6700K (4 cores, 8 threads), 32 GB RAM, Intel HD Graphics 530, display at 100% scaling. Electron 42.5.0, Chromium 148.

## Results at 30 live proxied cells
Raw numbers and screenshots are in `poc/e1/results/` (`webview-30.json`, `osr-30.json`, `wcv-30.json`, plus 12-cell runs).

| Measure | A: `<webview>` | B: offscreen + shared texture | Baseline: `WebContentsView` (today) |
|---|---|---|---|
| Processes | 34 (one renderer per cell) | 34 (one renderer per cell) | 34 |
| Memory, idle (private / working set) | 995 MB / 2,832 MB | 1,481 MB / 3,267 MB | 982 MB / 2,755 MB |
| GPU process memory, idle | 88 MB | 577 MB | 71 MB |
| Memory, all video (private) | 1,573 MB | 2,402 MB | 1,508 MB |
| CPU / GPU, idle | 0.2% / 0% | 0.1% / 0% | 0.1% / 0% |
| CPU / GPU, all video (share of whole machine / 3D engine) | 45% / 20% | 76% / 59% | 42% / 18% |
| Video frames dropped, all video (30 cells, 23 to 30 s sample) | 1,414 | 23,331 | 1,543 |
| Frames per second a cell can show (every cell animating) | 60 in all 30 cells | 12.7 in the slowest cell | not measured |
| Offscreen frames delivered per cell, all video | n/a | 12.6 average, 11.9 slowest (video is 30) | n/a |
| Window resize, idle: p95 frame time, frames over 33 ms, flicker | 16.9 ms, 0, no holes in 16 screenshots | 16.8 ms, 0, no holes | not tested |
| Window resize, all video | 33.5 ms (steady 30 fps), max 34 ms, no holes | 200 ms, max 284 ms, no holes | not tested |
| Whole-grid zoom animation, idle / all video (p95) | 16.8 ms / 33.5 ms, no holes | 16.8 ms / 150 ms, no holes | not tested |
| Clicks under the scaled grid (20 clicks in 5 cells) | 20/20 landed, mean error 2.3 page px, max 3.6 (one screen pixel = 5.7 page px) | 20/20, mean 2.2, max 4.2 | not tested |
| Hover and click a button inside a cell | 5/5 and 5/5 | 5/5 and 5/5 | not tested |
| Partly clipped cell (half cut off by the viewport edge) | Clipped cleanly; a click on the visible half lands (0.3 px error); a click where the hidden half would be goes to the app, not the cell | Same | fails today (native views draw over the app; known, not re-measured) |
| Modal over live cells | Modal drawn, no holes, click goes to the modal and not the cell under it, 30/30 cells keep running at 60 fps | Modal drawn and clickable; cells keep running at 12.7 fps | fails today (cells must be hidden; known, not re-measured) |
| Tooltip over a live cell | Drawn; clicks pass through it to the cell | Same | fails today (known, not re-measured) |
| Broadcast one click from cell 1 to 29 cells | 8 ms median, 13 ms max; 29/29 clicked, typed "hello", scrolled | 11 ms median, 21 ms max; 29/29 for all three | not tested |
| HTTP proxy with login (407 then the `login` event) | 10/10 | 10/10 | 10/10 |
| SOCKS5 with login through the relay | 10/10 | 10/10 | 10/10 |
| Texture pool | n/a | Each cell has its own pool of 11 frames. A cell that holds its frames stalls alone; the others keep going and it recovers once the frames are released. No pool ran out and no texture send failed at 30 cells | n/a |
| One cell's renderer crashes (R5) | Other 29 cells and the app keep running; the cell reloads | Same | Same |
| Moving a cell in the page | CSS `order` keeps the cell. Moving the element in the DOM **reloads the cell and loses its state** | Both keep the cell | n/a |
| Time to load all 30 cells | 2.6 s | 1.7 s | 1.4 s |

At 12 cells (daily use) the gap is the same shape. With every cell playing video, A used 19% CPU and 10% GPU and resized at a steady 30 to 60 fps. B used 30% CPU and 59% GPU, showed 20 fps per cell, and resize frames reached 83 ms.

**Installer** (the same Electron binary for A and B, measured with `npm run poc:e1:pack`): the Windows NSIS installer is **101.6 MB** with every Chromium language and **93.1 MB** with English only (`electronLanguages: ["en-US"]`); unpacked it is 308 MB. The PoC's own code is 60 KB of that; the rest is Electron and Chromium, so the real app will land close to these numbers. The ~100 MB target is met if we ship English only.

## Decision
**Cells are `<webview>` elements (approach A).** It passes R1 to R4 and R5 at 30 cells with no holes or flicker, routes clicks exactly through a CSS-scaled grid, keeps every cell at 60 fps under a modal, and costs the same memory and CPU as today's native views. Offscreen rendering (B) also passes R1 to R4, but at 30 cells it needs 1.5 times the memory, three times the GPU, shows each cell at about 12 fps, and stutters on resize under load (p95 200 ms). It is also an experimental API. It is dropped, not kept as a live fallback; its code stays in `poc/e1/` for reference.

Rules E2 to E4 must follow:
1. **Never move a `<webview>` element in the DOM.** Doing so destroys its page and reloads it. Reorder cells with CSS (`order`, grid placement); add and remove are fine.
2. **Fixed device viewport, zoom by CSS transform.** Each cell keeps its own viewport size (desktop or mobile) and the grid is scaled with `transform: scale()`. Hit testing through the transform is exact, and resize and zoom never re-lay-out the pages.
3. **Leader broadcast needs input capture inside the leader cell.** In A, real mouse and keyboard input goes straight to the cell's page, so the host page never sees it. E4 adds a small preload to the leader cell that reports its input; main replays it with `sendInputEvent` into the other cells (measured above at 8 ms median for 29 cells).
4. **Proxy logins** use the `login` event in main for HTTP/HTTPS proxies, and the in-app relay for SOCKS5 with a login. Each cell gets its own relay on a random loopback port, closed with the cell. Any local process can use an open relay port while the cell lives; that is accepted for a single-user desktop tool, and E3 adds it to `docs/THREAT-MODEL.md`.
5. **The cell layer stays behind one small module**, as ADR 0001 required, so a future swap touches one place.

## Consequences
- **Memory:** A is the same as today's app (+1% private memory at 30 cells), because each cell's Chromium renderer is the cost (about 25 MB private idle, 38 MB playing video). Brief success criterion 3 (lower memory than today) has to come from suspending idle cells (E5) and a lighter shell, not from how cells are drawn.
- **Under heavy load the app drops to a steady 30 fps rather than stuttering.** With 30 software-decoded videos the host frame rate settles at 30 fps (p95 33.5 ms, no frames over 34 ms). Newer GPUs with VP9/AV1 decode should do better.
- **Risk:** Electron's docs still discourage `<webview>`. None of the instability they warn about appeared in these runs (no crashes, no stuck input, no lost frames). We pin the Electron version and re-run `npm run poc:e1 -- --mode=webview --auto` before each Electron upgrade.
- **Not yet measured:** macOS. Before the first macOS build, run the same command on a Mac and add the numbers here. Resize was driven by `setBounds` steps, not the OS drag loop, so a manual drag-resize check stays in the E2 test plan.

## How the numbers were taken
- **Memory and process count:** `app.getAppMetrics()` after loading and a 5 s settle. Cell renderers are told apart by `webContents.getOSProcessId()`.
- **CPU:** OS process times (PowerShell `Get-Process`) over a 15 to 30 s window, summed over every app process. **GPU:** Windows `GPU Engine` 3D utilisation counters for the app's processes. The `GPU Process Memory\Shared Usage` counter counts shared textures once per process that holds them, so for B it reads tens of GB; we use GPU-process private memory instead.
- **Frame time:** the host page's `requestAnimationFrame` intervals while main resized the window every 16 ms (120 steps) or animated the grid zoom. **Flicker:** a magenta layer sits behind every cell; any pure magenta pixel in a screenshot of the grid is a cell that failed to draw.
- **Input:** clicks and hovers were sent through Chromium's own browser-side input routing (DevTools `Input.dispatchMouseEvent` on the host page), rounded to whole screen pixels as a real mouse would land. Each cell page records where the event arrived.
- **Broadcast:** `sendInputEvent` from main into 29 cells; latency is from the start of the fan-out to each cell's click handler.
- **Texture pool (B):** main stopped releasing one cell's textures for 3 s and counted how many frames arrived before that cell stalled, while watching the other cells' frame rates.
- **Crash:** `forcefullyCrashRenderer()` on one cell, then a script call into every other cell and the host page.

## Sources
E1 harness and results: `poc/e1/`. Electron docs (fetched 2026-12-10): [webview tag](https://www.electronjs.org/docs/latest/api/webview-tag) · [offscreen rendering](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering) · [sharedTexture](https://www.electronjs.org/docs/latest/api/shared-texture) · [session.setProxy and `<-loopback>`](https://www.electronjs.org/docs/latest/api/session#sessetproxyconfig).
