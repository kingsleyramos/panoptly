# Panoptly — Architecture

> The authoritative mental model for the main/renderer split. `CLAUDE.md` and `README.md` both link here for the technical constraints; this file is the single source of truth.

---

## Process model

```
┌────────────────────────────────────────────────────────────────────────┐
│  Main process (Node.js + Electron)                                     │
│                                                                        │
│  WebContentsView #0  WebContentsView #1  …  WebContentsView #N        │
│  session.fromPartition("persist:cell-0")  …  "persist:cell-N"        │
│                                                                        │
│  app.on('login')  →  OS credential store (DPAPI / Keychain)           │
│  ipcMain.handle / ipcMain.on  ←──────────────────────────────┐        │
│                                              contextBridge    │        │
└──────────────────────────────────────────────────────────────┼────────┘
                                                               │ IPC
┌──────────────────────────────────────────────────────────────┼────────┐
│  Preload (src/preload/index.ts)            contextIsolation   │        │
│  exposes window.panoptly = { ... }  ──────────────────────────┘        │
└──────────────────────────────────────────────────────────────────────┐ │
                                                                       │ │
┌──────────────────────────────────────────────────────────────────────┘ │
│  Renderer (React 18 + TypeScript, runs in BrowserWindow)               │
│                                                                        │
│  window.panoptly.*  →  intents only — never creates native views      │
│  src/renderer/src/App.tsx  (root)                                      │
│  src/renderer/src/shell/   (toolbar, rail, inspector, table, status)   │
└────────────────────────────────────────────────────────────────────────┘
```

## Key invariants

| Rule | Where enforced |
|------|---------------|
| Main process owns every `WebContentsView` and `Session` | `src/main/index.ts` |
| One `session.fromPartition(...)` per cell — cookies / cache never leak between cells | per-cell partition string |
| Proxy credentials supplied via `app.on('login')` only — never embedded in `proxyRules` strings | `src/main/index.ts` |
| Proxy passwords live only in the OS credential store and main process — never sent to the renderer via IPC and never written to disk in workspace/pool files | `src/main/credStore.ts` |
| All IPC through `contextBridge` with `contextIsolation: true`, `nodeIntegration: false` | `src/preload/index.ts` |
| Restrictive CSP on the packaged renderer (`default-src 'self'`) | `src/main/index.ts` |
| Fail-closed proxy: a cell with a valid proxy that can't connect does NOT silently fall back to a direct connection | `src/main/index.ts` |

## IPC surface

Channels are declared as constants in **`src/shared/ipc.ts`** and bridged in **`src/preload/index.ts`** as `window.panoptly`. The TypeScript shape is declared in **`src/preload/index.d.ts`** (`PanoptlyAPI`).

Pattern:
- **Renderer → main (invoke)**: renderer calls `window.panoptly.cell.launch(...)` → preload calls `ipcRenderer.invoke(IPC.CELL_LAUNCH, ...)` → main handles with `ipcMain.handle(IPC.CELL_LAUNCH, ...)`.
- **Main → renderer (push)**: main calls `safeSend(IPC.GRID_STATE_UPDATE, payload)` → preload exposes `window.panoptly.on.gridStateUpdate(cb)` which subscribes with `ipcRenderer.on(...)`.
- **Renderer → main (fire-and-forget)**: `ipcRenderer.send(IPC.RENDERER_ERROR, ...)` for uncaught renderer errors.

## Shell folder structure

```
src/renderer/src/shell/
  AppShell.tsx          — thin composer: Toolbar row + ViewBar row
  AppShell.types.ts     — prop contract shared by shell subcomponents
  chromeUtils.ts        — drag/no-drag, isMac, width helpers
  topbar/
    Toolbar.tsx         — Launch (split button), Verify All, Reload All, Mirror, Emulation, Search, Settings
    SearchBox.tsx
    EmulationControl.tsx
    WindowControls.tsx  — (Windows: min/max/close; macOS: invisible)
  viewbar/
    ViewBar.tsx         — Grid / Split / Table toggle, Select button, columns control
    GridSizingControl.tsx
    ColumnsControl.tsx
    StatusLegend.tsx
  inspector/            — right collapsible per-cell inspector (Placeholder / Parked / Live views)
  rail/                 — left collapsible WORKSPACE rail (workspaces, parked cells, proxy pools)
  statusbar/            — bottom status bar
```

## Data flow for a cell launch

1. User fills URL + proxy in the inspector (or the Launch sheet) and clicks **Launch**.
2. Renderer calls `window.panoptly.cell.launch(slotIndex, proxyLine, url, persistent)`.
3. Preload invokes `IPC.CELL_LAUNCH` over `ipcRenderer.invoke`.
4. Main process:
   a. Parses the proxy line (`src/shared/proxyParse.ts`).
   b. Extracts and stores the password in the OS credential store (`src/main/credStore.ts`).
   c. Creates `session.fromPartition(...)` with `proxyRules`.
   d. Creates a `WebContentsView`, sets bounds, adds it to `contentView`.
   e. Navigates to the URL.
   f. Kicks off proxy verification (`src/main/verify.ts`) through the cell's own proxy session.
5. Main pushes `IPC.GRID_STATE_UPDATE` and `IPC.CELL_NAV_STATE` to the renderer via `safeSend`.
6. Renderer's `useCellServerState` hook receives the push and updates React state.

## Proxy verification

Verification fetches the IP-echo URL (default `https://ipapi.co/json/`, overridable via `settings.setIpEchoUrl`) through the cell's own session with the API-client headers in `src/shared/echoFetch.ts` (`ECHO_HEADERS`). The response is normalized by `src/shared/echoParse.ts` (`parseEchoResponse`), tolerant of the ipapi.co / ip-api.com shapes. Direct cells echo the real exit IP.

Panoptly is **fail-closed by default**: a cell with a valid proxy that can't be reached does not fall back to a direct connection. An opt-in DANGER mode (Settings → Advanced) allows the fallback for valid-but-temporarily-unreachable proxies; invalid proxy lines are always dead.

## Session persistence

Workspaces are saved as JSON files under the `userData` directory. `PANOPTLY_USER_DATA` env var (used in E2E tests) redirects this to an isolated temp dir per run. Parked cells are serialized on park and restored on remount. The credential store is keyed by `host:port:user` and lives in the OS keystore — never in the workspace file (except for explicit opt-in cleartext export).

## Build

```
npm run build       — electron-vite (main + renderer + preload)
npm run build:win   — electron-builder portable Windows .exe
npm run build:mac   — electron-builder DMG (macOS, run on macOS)
```

The build does **not** run `tsc` on the renderer — always run `npm run typecheck` after renderer edits. Missing imports crash only at runtime.

## Testing

| Suite | Command | Notes |
|-------|---------|-------|
| Unit | `npm run test:run` | Vitest, jsdom, no Electron |
| E2E | `npm run test:e2e` | Playwright + live Electron build |
| Visual regression | `npm run test:visual` | Screenshot comparison vs committed baselines |

E2E and visual tests require a prior `npm run build`. See `CONTRIBUTING.md` for gate details.
