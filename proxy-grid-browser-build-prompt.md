# Build prompt: Proxy Grid Browser (Windows desktop app)

You are an expert Electron + TypeScript engineer. Build a complete, runnable Windows desktop application called **Proxy Grid Browser**. Work in the milestones defined below, in order. After each milestone, the app must run and the milestone's acceptance criteria must pass before you continue. Do not skip ahead. Do not ask clarifying questions about decisions that are already specified here; everything you need to decide has been decided.

---

## 1. What the app is

A QA tool that displays a configurable grid of small, fully-functional, independently-proxied web browsers in a single window. A tester loads the same or different URLs through many proxies at once and interacts with each cell by hand (scroll, click, type, forms, cookies, JS — full browser behavior). Each cell has its own proxy, cookies, cache, and session, fully isolated from every other cell. A central panel manages all proxies and URLs in one place and fans them out to the cells.

Primary use case is mobile-view QA across many proxy exit IPs. Default grid fits 30 cells on a wide monitor at mobile width, all live and visible at once, no thumbnails and no expand/collapse.

This is a manual testing tool. **No automation, scripting, screenshots, or assertions in this version.**

---

## 2. Tech stack (pinned — do not substitute)

- **Electron** (latest stable).
- **TypeScript**, strict mode on.
- **electron-vite** for the dev/build setup with the **React + TypeScript** renderer template.
- **React** for the UI (chrome, config panel, grid placeholders only — NOT the browser cells).
- **electron-builder** for packaging, configured to output a **standalone portable Windows `.exe`** (`target: portable`). No installer, no admin rights.
- State management: plain React state + a typed store (Zustand is acceptable; do not pull in Redux).
- No database. Session files are plain JSON on disk.

The app must run in dev with `npm run dev` and package with an `npm run build:win` script that produces the portable `.exe`.

---

## 3. Non-negotiable architecture rules

These are the things that are easy to get wrong. Follow them exactly.

1. **Main vs renderer split.** The Electron **main process** owns the `BrowserWindow`, every browser cell (`WebContentsView`), every `session`, all proxy configuration, and the proxy-auth `login` event. The **renderer** (React) only draws UI and sends user intents to main over IPC. The renderer must never try to create or directly manipulate the cells.

2. **Cells are `WebContentsView`, not iframes or `<webview>`.** Use one `WebContentsView` per cell. Do NOT use `<iframe>` or `<webview>` for cells — they cannot give per-cell proxy isolation and proxies will leak across cells.

3. **`WebContentsView` is a native overlay positioned by pixel bounds.** It is NOT a DOM element. You cannot lay cells out with CSS grid, and you cannot CSS-transform/scale them. Position every cell by computing a rectangle and calling `view.setBounds({ x, y, width, height })`. Keep a single layout function as the source of truth for all cell rectangles; both the React chrome overlay and the `setBounds` calls read from it so they never drift.

4. **One isolated session per cell.** Create each cell's session with `session.fromPartition(...)`. Persistent cells use `persist:cell-<id>`; clean/ephemeral cells use a non-`persist:` partition (in-memory, discarded on close).

5. **Proxy server is set per session; proxy auth is NOT.** Set the proxy with `session.setProxy({ proxyRules })`. Never put proxy credentials on a command line or in `proxyRules`. Supply username/password in the `app.on('login', ...)` (or `webContents` `login`) event, matching the cell's session to its credentials via a session→credentials map you maintain.

6. **All IPC goes through a `contextBridge` preload** with a typed, minimal API. `contextIsolation: true`, `nodeIntegration: false`. No remote module.

7. **Never use `localStorage`/`sessionStorage` in the renderer for app state.** Use React state and persist via the main-process JSON session file over IPC.

---

## 4. Resolved decisions (use these exactly)

- **Proxy line format: auto-detect both.** If a line contains `@`, parse as `user:pass@host:port`. Otherwise parse as `host:port:user:pass`. Username/password are optional (a line may be `host:port`). Trim whitespace. A malformed line marks only its own row invalid (status = error) and is skipped; it never fails the whole batch.
- **Default grid layout: 15 columns × 2 rows** (mobile aspect ratio). Rows and columns are user-configurable on the fly.
- **Fresh-cell relaunch: clean session by default** (new in-memory partition, no cookies/cache, pull next proxy/URL from config or leave blank). Provide a separate "relaunch reusing session" option that recreates the cell on its existing `persist:` partition.
- **Refresh modes:** normal (`reload()`), hard (`reloadIgnoringCache()`), and "hard + clear cookies" (clear only `['cookies']` then `reloadIgnoringCache()`). Also provide a distinct "clear everything & reload" that wipes `['cookies','localstorage','indexdb','serviceworkers','caches']` then hard-reloads. Label the cookies-only one honestly as cookies-only.
- **Mobile emulation:** a per-grid toggle. Off = narrow viewport only (responsive CSS). On = set a mobile user-agent via `setUserAgent()` plus `webContents.enableDeviceEmulation({ screenPosition: 'mobile', ... })`; touch emulation via the CDP `Emulation.setTouchEmulationEnabled` is acceptable but optional.
- **IP-echo endpoint for proxy verification:** a configurable URL (constant with a sensible default public IP+geo JSON API). The verification request must be made **through the cell's own session/proxy** so it reflects that cell's exit IP.

---

## 5. Data models (TypeScript)

```ts
type CellState = 'empty' | 'live' | 'parked';

interface ProxyConfig {
  host: string;
  port: number;
  username?: string;
  password?: string;
  raw: string;        // original line
  valid: boolean;     // false if the line failed to parse
}

interface Cell {
  id: string;
  slotIndex: number;          // position in the grid order
  state: CellState;
  partition: string;          // e.g. "persist:cell-3" or ephemeral id
  persistent: boolean;
  proxy?: ProxyConfig;
  url?: string;
  status: 'idle' | 'loading' | 'live' | 'dead' | 'error';
  resolvedIp?: string;        // from proxy verification
  resolvedGeo?: string;
}

interface GridLayout {
  columnWeights: number[];    // defaults to all 1s (even spacing)
  rowWeights: number[];       // defaults to all 1s
  gap: number;                // px
}

interface SessionFile {       // saved/loaded as JSON
  version: 1;
  layout: GridLayout;
  mobileEmulation: boolean;
  cells: Array<Pick<Cell,
    'id' | 'slotIndex' | 'state' | 'partition' | 'persistent' | 'proxy' | 'url'>>;
}
```

Save persists config only (not live browsing state). On load, parked cells return parked and dormant — do NOT auto-navigate them.

---

## 6. Cell lifecycle (state machine)

```
   empty ──launch fresh──▶ live ──shrink grid below index──▶ parked
     ▲                       │                                  │
     └──close (destroy)──────┘◀──────grow grid / remount────────┘
   (parked can also be destroyed from the parked tray)
```

| Action | WebContents | Session |
|---|---|---|
| Launch fresh | create | new clean in-memory session |
| Launch (reuse) | create | reuse existing persist: partition |
| Normal refresh | reload() | unchanged |
| Hard refresh | reloadIgnoringCache() | unchanged |
| Hard + clear cookies | reloadIgnoringCache() | clear cookies first |
| Clear all & reload | reloadIgnoringCache() | clear cookies+storage+cache first |
| Close (X) | destroy | destroy |
| Park (auto on shrink) | unmount (keep alive) | preserved |
| Remount (on grow) | recreate view | preserved |

---

## 7. Features (acceptance criteria)

**Grid**
- N cells, configurable rows × columns, changeable on the fly via UI controls.
- Even spacing by default via the weight-based layout function. Changing rows/cols recomputes all `setBounds` instantly with no reload and no session loss.
- Resizing the window recomputes layout.

**Central config panel** (collapsible drawer so the grid can use full window width)
- A table of rows: `index | proxy | url | status`.
- Paste a block of proxies (one per line) and a block of URLs; an "Apply" action fans them to cells.
- Support "one URL for all cells" and per-row URLs.
- Per-row status reflects live / loading / dead / error.
- Invalid proxy lines flagged per-row, skipped, never fail the batch.

**Per-cell browser chrome** (compact, ~32px)
- Back, forward, refresh (split button with the four refresh modes), URL bar.

**Proxy verification**
- On load, each cell fetches the IP-echo endpoint through its own proxy and displays the resolved IP/geo. A dead/failed proxy is clearly marked dead so it can't be mistaken for a passing test.

**Cell lifecycle**
- Per-cell close (X) destroys cell+session; the empty slot shows a "+" to launch a fresh cell.
- Relaunch defaults to a clean session; a "reuse session" option exists.
- Shrinking the grid auto-parks trailing cells (alive, unmounted). Growing remounts them.
- A parked-cells tray lists parked cells; remount or destroy from there.

**Save / load**
- Save current config to a JSON session file; load restores it.
- On save, if parked cells exist beyond the current layout, show a warning: "N parked cells will be saved as parked. Continue?" (continue/cancel). Save is non-lossy.
- On load, parked cells return parked and dormant.

**Stats**
- Display total instance CPU and RAM, updating live, by summing `app.getAppMetrics()`.

**Multiple instances**
- Launching the app again opens a fully independent window/grid with its own config. No shared state required.

**Distribution**
- `npm run build:win` produces a standalone portable `.exe` that launches in its own window by double-click, with no terminal and no dependency on the user's Chrome.

---

## 8. Branching plan and build milestones

### 8.1 Branch and commit workflow

- The integration branch is `main`. You work only on feature branches: create them, commit, and push. **You never merge and never open PRs.** The human reviews, opens the PR, and merges each branch manually.
- There is **one feature branch per milestone**, forming a single linear chain (each milestone depends on the previous). Because `main` will not be updated until the human merges, **cut each branch from the tip of the previous feature branch, not from `main`.** The human merges the branches into `main` in numerical order (1 → 10), which keeps each PR diff clean.
- Branch naming uses conventional prefixes: `chore/`, `feat/`, `build/`. Commit messages follow Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `docs:`). Make small, logical commits within each branch — do not dump a whole milestone into one commit.
- A branch is done only when the app runs and that milestone's acceptance criteria pass. At that point: commit, push, then output exactly `Branch <name> complete; ready for PR` with a 2–4 line summary of what it contains and how it meets the criteria. Then create the next branch from the current tip and continue.
- Do not start a branch's work before its base branch's work is committed.

### 8.2 Branch chain

| # | Branch | Milestone | Base branch |
|---|--------|-----------|-------------|
| 1 | `chore/scaffold` | Scaffold | `main` |
| 2 | `feat/proxied-cell` | One proxied cell | `chore/scaffold` |
| 3 | `feat/grid-layout` | Layout engine | `feat/proxied-cell` |
| 4 | `feat/cell-chrome` | Per-cell chrome + IPC | `feat/grid-layout` |
| 5 | `feat/config-panel` | Central config panel | `feat/cell-chrome` |
| 6 | `feat/proxy-verification` | Proxy verification | `feat/config-panel` |
| 7 | `feat/cell-lifecycle` | Cell lifecycle | `feat/proxy-verification` |
| 8 | `feat/session-save-load` | Save / load | `feat/cell-lifecycle` |
| 9 | `feat/stats-mobile-emulation` | Stats + mobile toggle | `feat/session-save-load` |
| 10 | `build/packaging` | Packaging | `feat/stats-mobile-emulation` |

### 8.3 Milestones (do in this order; app must run after each)

1. **`chore/scaffold` — Scaffold.** electron-vite + React + TS project. `contextIsolation` on, typed preload, empty window renders. `npm run dev` works.
2. **`feat/proxied-cell` — One proxied cell.** Create a single `WebContentsView` in main on its own `persist:` session, set a proxy via `setProxy`, handle proxy auth in the `login` event, navigate to a URL passed over IPC. Verify with a real authenticated proxy that the cell loads through it.
3. **`feat/grid-layout` — Layout engine.** The weight-based layout function + `setBounds`. Render N cells in an even grid; changing rows/cols and resizing the window reflow correctly with no reload.
4. **`feat/cell-chrome` — Per-cell chrome + IPC.** Back/forward/refresh (all four refresh modes)/URL bar wired through the preload to the right cell's `WebContents`.
5. **`feat/config-panel` — Central config panel.** Proxy/URL paste, parser (auto-detect both formats, per-row validation), Apply fan-out, per-row status.
6. **`feat/proxy-verification` — Proxy verification.** IP-echo through each cell's session; show resolved IP/geo and dead/live status.
7. **`feat/cell-lifecycle` — Cell lifecycle.** Close/relaunch (clean default + reuse option), park-on-shrink, parked tray, remount.
8. **`feat/session-save-load` — Save/load** with the non-lossy parked-cell warning.
9. **`feat/stats-mobile-emulation` — Stats** (total CPU/RAM) and the **mobile-emulation toggle.**
10. **`build/packaging` — Packaging.** electron-builder portable `.exe`, app icon, `build:win` script.

---

## 9. Do NOT

- Do not use iframes or `<webview>` for cells.
- Do not try to lay out or scale cells with CSS; they are native overlays positioned by bounds.
- Do not put proxy credentials on the command line or in `proxyRules`.
- Do not enable `nodeIntegration` or disable `contextIsolation`.
- Do not use `localStorage`/`sessionStorage` for app state.
- Do not add automation, scripting, screenshots, or per-cell stats (out of scope for this version).
- Do not auto-navigate parked cells on load.
- Do not introduce a database or a heavyweight state library.

---

## 10. Deliverable

A complete, runnable repository:

- Clear `src/main`, `src/preload`, `src/renderer` structure.
- A typed IPC contract shared between main and renderer.
- A `README.md` covering: how to run in dev, how to build the portable `.exe`, the proxy line formats accepted, and where session files are saved.
- Code commented where the Electron-specific constraints (rules in §3) are being satisfied, so a maintainer understands why.

Begin by creating `chore/scaffold` from `main` and completing milestone 1. Work the branch chain in order; at the end of each branch, run the app, confirm the milestone's acceptance criteria, commit and push, output `Branch <name> complete; ready for PR` with a short summary, then cut the next branch from the current tip and continue. Do not merge — the human handles PRs and merges.
