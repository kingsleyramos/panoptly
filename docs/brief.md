# Panoptly: brief

**Size:** Standard · **Client:** @kingsleyramos · **Target date:** none

## Client
An individual. Kingsley has the final say on everything. After the rebuild Kingsley maintains it, working with agents; there is no outside team. No external standards or approval processes.

## Constraints
| Item | Requirement, preference or open | Why |
|---|---|---|
| Windows and macOS desktop app | Requirement | Where the client works and where users will run it |
| Keep the four-zone layout: top bar, left panel, right panel, bottom status strip | Requirement | The client likes the frame; everything inside it is open to redesign |
| Full rewrite allowed, any language | Open | Today's architecture can't meet R1 to R3 below |
| Rust for the core, TypeScript for the UI | Preference, set aside | Tauri/Rust webviews are native windows and fail R1 to R3. Electron rewritten, TypeScript UI ([ADR 0001](adr/0001-stack.md)) |
| Chromium as the engine | Open | Not required, but kept: the only engine with working per-cell proxies and proxy logins on both platforms |
| Small install, low memory | Requirement | Small codebase and lower memory than today. The ~100 MB installer target is measured in E1; Chromium sets a minimum size |
| No accounts, no cloud, no telemetry | Requirement | Single-user local tool; proxy logins stay in the OS credential store |
| Name "Panoptly" | Requirement | Everything else about the look starts fresh |
| Stack, distribution and signing | Delegated to the tech lead | Electron, cells drawn in the renderer, GitHub Actions and Releases, signing deferred ([ADR 0001](adr/0001-stack.md)) |

## Scale and resources
A fresh v1 that may launch with fewer features than today. A dropped feature comes back once using v1 shows the client needs it. One user (the client) at launch, built well enough to share or sell later. Daily use is 1 to 12 cells; 30 live cells is the ceiling it must handle smoothly. No deadline: quality over speed. Budget as low as possible: free tools, plus code-signing costs once it's distributed. The client reviews at three gates (design directions, chosen design, each working build), about an hour each.

## Quality targets
Windows 10/11 and current macOS. Keyboard-first throughout, WCAG 2.2 AA for the app's own controls. English only. Must stay smooth at 30 live cells: resizing, scrolling and zooming the grid never stutter or flicker.

## Change log and parking list
- 2026-12-10: Chromium dropped as a requirement; replaced by hard requirements R1 to R4.
- 2026-12-10: Stack decisions delegated to the tech lead; recorded in ADR 0001.
- 2026-12-10, parked: different input per cell (for example, filling a form with different data in each cell).

## Assumptions
- Standard size accepted (the client answered every other kickoff question and didn't object).
- Linux is out of v1.
- Today's extra features (Table view, Split view, three grid sizing modes, RAM/CPU columns, Select mode, the separate Viewport and Location pickers) are under review. The designer, tech lead and QA propose what to keep, merge or cut; the client approves.

## Goal
A quiet, fast desktop tool that shows a grid of live, independently proxied browsers that one person can drive all at once. It has worked when the client can check a batch of proxies against a site and use the site through all of them from one window, without closing panels or waiting on the app.

## Who it's for
First the client, for proxy and site QA work. Later, other QA engineers, proxy testers and marketing teams who need to see one site through many network identities. They use it daily and know the job, so the app should never make them hunt for a setting.

## Hard requirements
- **R1 Overlays:** any app UI (a modal, a menu, a tooltip, a selection highlight) can draw over a live cell without hiding or freezing it.
- **R2 Smooth resize:** resizing the window or the grid reflows every cell smoothly, with no lag, gaps or flicker.
- **R3 Clean clipping:** a grid bigger than the window (5×5, say) scrolls or zooms, and cells cut off at the edge are clipped cleanly inside the app.
- **R4 Control all at once:** a leader cell's clicks, typing, scrolling and navigation copy to every cell or a chosen group.

## What's in it
**E1 Engine proof.** A throwaway build that proves the chosen embedding meets R1 to R4 at 25 to 30 live proxied cells, and measures memory, frame rate and install size before anything else is built.

**E2 Shell and grid.** The four-zone window. Add, close and reorder cells. The grid reflows on resize. Canvas zoom of the whole grid (from 30 small tiles down to 4 large ones). Pop one cell to full size and back with one key. Keyboard movement around the grid.

**E3 Proxies and identity.** Paste proxies in the common formats (HTTP, HTTPS, SOCKS4/5, with or without login). Each cell has its own proxy, cookies and storage. Every cell's exit IP, location and latency is verified, including cells with no proxy. Leak checks (WebRTC, real IP). Fail-closed by default when a proxy fails. Timezone, language and geolocation follow each cell's exit IP automatically. Mobile/desktop viewport switch. Saved proxy lists, with passwords in the OS credential store. Test proxies before launching.

**E4 Control all.** Leader-cell broadcast to all cells or a picked group. One URL for the whole grid, with per-cell overrides. Page zoom applied to all cells at once. Bulk reload, re-verify and relaunch of failed cells.

**E5 Workspaces and release.** Save and reopen a workspace. Suspend cells to free memory and wake them later. Export results. Signed installers for Windows and macOS, with auto-update.

## Capabilities
| Capability | Needed for | Covered by (tech lead fills in) |
|---|---|---|
| Embed many live browsers, drawn inside the app's own canvas | R1, R2, R3 | Electron `<webview>`, proven at 30 cells in E1 ([ADR 0002](adr/0002-cell-rendering.md)) |
| Per-cell proxy with login, per-cell isolated storage | E3 | Electron sessions per partition; local relay for SOCKS5 logins |
| Replay input from one cell into others | R4, E4 | Electron `sendInputEvent` |
| Look up exit IP and location | E3 | The client's own ip.kingsleyramos.dev (default), ipapi.co optional |
| Store proxy passwords securely | E3 | OS credential store |
| Save workspaces locally | E5 | Local files, no database |
| Signed installers, auto-update | E5 | GitHub Actions and Releases; signing deferred until the app is shared |

## Taste
- **Loves:** the Claude desktop app, for its quietness, its sidebar, its typography and its simple color scheme. VS Code, for its density.
- **Dislikes:** the current Panoptly styling (feels outdated). Microsoft's admin-console look.
- **Feels:** utility, intuitive, easy. **Never:** overly complicated.
- **Brand assets:** keep the name Panoptly; everything else starts fresh.
- **Must not look like:** Multilogin, GoLogin, AdsPower, BrowserStack, or busy anti-detect dashboards in general.
- **At home on:** both Windows and macOS, as a precise tool. Every icon and setting has a reason for where it sits, and no space is wasted.

## Content
All UI copy is written by the designer. There is no other content; the data is the user's own proxies and URLs.

## Not in this version
Linux. Accounts, cloud sync, team or paid plans. Different input per cell. Anti-detect fingerprint spoofing beyond timezone, language and geolocation. Languages other than English.

## Decisions
- Keep the four-zone layout; redesign everything inside it.
- Rewrite allowed; Chromium not required.
- Zoom means both whole-grid canvas zoom and pop-one-cell-to-full-size.
- Control-all uses a leader cell, broadcasting to all cells or a picked group.
- One URL for the grid by default, with per-cell overrides.
- Timezone, language and geolocation follow the exit IP automatically.
- Before design starts, the tech lead and QA each give their own view of how the tool should work for a human.
- Technical stack choices are the tech lead's; see ADR 0001.

## Success
1. 25 live proxied cells run in one window: a modal opens over them, the window resizes, and the grid zooms and scrolls, all with no flicker, no hidden cells and no cell poking outside the app.
2. Paste 10 proxies and a URL, and every cell is verified (exit IP, location, leak status) without leaving the main window.
3. Smaller installer and lower memory than today's app at the same cell count.
