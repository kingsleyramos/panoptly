# CLAUDE.md

Panoptly — Electron app showing a grid of independently-proxied Chromium browsers.
Main process ([src/main/index.ts](src/main/index.ts)) owns every `WebContentsView` and
per-cell `Session`; the renderer sends intents over IPC only (channels in
[src/shared/ipc.ts](src/shared/ipc.ts), bridged in [src/preload/index.ts](src/preload/index.ts)
as `window.panoptly`). A cell is a `WebContentsView` on `session.fromPartition(...)`;
launch/navigate go through `IPC.CELL_LAUNCH` / `CELL_LOAD_URL`. Proxy verification fetches
the IP-echo URL (default `https://ipapi.co/json/`, override via `settings.setIpEchoUrl`) with the
API-client headers in [echoFetch.ts](src/shared/echoFetch.ts) (`ECHO_HEADERS`) — **never a browser
UA**: ipapi.co sits behind Cloudflare, which 403s browser-like UAs on the echo endpoint and left the
direct Exit IP blank. The response is normalized by [echoParse.ts](src/shared/echoParse.ts)
(`parseEchoResponse`), tolerant of the ipapi.co / kingsleyramos / ip-api.com shapes (direct cells echo
the real exit IP). `npm run probe:echo` empirically checks the live endpoint against the app's headers.

## Tests

- `npm run test:run` — unit/component suite (Vitest, no Electron). Co-located in
  `__tests__/` folders next to the code under test; globs `src/**/__tests__/**`.
- `npm run test:e2e` — build, then Playwright E2E (`tests/e2e`).
- `npm run test:e2e:run` — Playwright against the existing `out/` (skip rebuild).

E2E **requires a build first** (`npm run build`) — it launches the built `out/main/index.js`,
not the dev server.

## Visual regression ([tests/e2e/visual.spec.ts](tests/e2e/visual.spec.ts))

`toHaveScreenshot` baselines of the key states (onboarding, empty grid, Cells sheet, Settings dialog,
Help overlay, live grid, cell chrome, parked tray, Select mode, 5×6 table, Split view, plus the grid
sizing modes — Pages with its pager + Snap-scroll + trailing empty pads, and the Reset-grid confirm)
in **both
themes**, at a
fixed 1600×1000 viewport with offline mock data. NOTE: these baselines predate the grid-sizing
redesign (grid-sizing-redesign.md, incl. §15) and need a regen pass — see that doc's §15.9. Baselines live in
[tests/e2e/visual.spec.ts-snapshots/](tests/e2e/visual.spec.ts-snapshots/) (one PNG per state×theme,
platform-suffixed e.g. `-win32`) and **are committed** — they are the regression reference.

- `npm run test:visual` — build, then compare against baselines (fails on unintended visual change).
- `npm run test:visual:run` — compare against the existing `out/` (skip rebuild).
- **`npm run test:visual:update`** — build, then **rewrite** the baselines (`playwright test visual
  --update-snapshots`). Run this when a UI change is **intentional**, then commit the updated PNGs —
  otherwise a deliberate change reads as a failure. Review the regenerated images before committing.

Determinism (keep these if you touch the spec, or baselines go flaky): animations/caret frozen
([awaitReady](tests/e2e/a11y-helpers.ts)), the live `CPU·RAM` toolbar stat **and the inspector's
SESSION & RESOURCES CPU/RAM meters** are `data-novisual` (`display:none`d), live
**cell bodies are masked** (native `WebContentsView`s aren't captured by a renderer screenshot), the
cell-chrome URL (random content-server port) is masked, and the verified badge is a fixed injected
`cell:proxy-verified`. Tolerance: `maxDiffPixelRatio: 0.01` in [playwright.config.ts](playwright.config.ts).

## E2E harness ([tests/e2e/](tests/e2e/))

[playwright.config.ts](playwright.config.ts): `workers:1`, no Playwright-managed browser —
we launch Electron ourselves. Fixtures in [tests/e2e/fixtures.ts](tests/e2e/fixtures.ts).

**Launch + CDP.** The `electronApp` fixture boots Electron with
`--remote-debugging-port=9222`. Each cell `WebContentsView` shows up over CDP as a
`type=page` target, so `chromium.connectOverCDP('http://127.0.0.1:9222')` yields a real
Playwright `Page` per cell. Use **`mainWindow`** (the renderer, via `_electron`) and
`electronApp.evaluate()` for main-process state; use the **`cells`** fixture
(`.pages()` / `.waitForCell(urlSubstr)`) for in-cell assertions. Fixed port ⇒ single worker.

Two environment facts the fixture handles, keep them if you touch launch:
- `ELECTRON_RUN_AS_NODE=1` is set globally on this box; it's stripped from the child env or
  Electron boots as plain Node (`electron.app` undefined).
- The binary is `node_modules/electron/dist/electron.exe` (this install's `path.txt` is
  stale, so `require('electron')` resolves the wrong path).
- `PANOPTLY_USER_DATA` env var (read in [src/main/index.ts](src/main/index.ts) at startup)
  redirects `userData` to a temp dir per run — settings/sessions/cookies stay isolated.

**Offline — no test touches a real proxy or ipapi.co.** [tests/e2e/servers.ts](tests/e2e/servers.ts):
- `startIpEchoStub(body?, host?)` — local HTTP server returning fixed ipapi-shaped JSON
  (`STUB_ECHO`) and echoing the request's `Accept-Language` (for the location spec). The
  fixture points the app's IP Echo URL at it on every boot via `settings.setIpEchoUrl`.
- `startTaggingProxy(mode)` — a real HTTP/CONNECT proxy that records every request
  (`.requests`, proves traffic traversed it). Modes: `ok` (forwards + tags), `auth407`
  (→ app "auth failed"), `timeout` (never replies → app "timed out"). Get one via the
  `startProxy(mode)` fixture (auto-closed); paste `proxy.hostPort` into a Panoptly proxy line.
- `startContentServer()` — serves a fixed tall HTML page (button/input, `min-height:3000px`)
  for the Mirror + emulation specs; a `nobtn` path drops the button (divergent-content case).

**Proving traffic actually traverses the proxy.** Chromium bypasses configured proxies for
loopback, so an echo on `127.0.0.1` can't distinguish "through the proxy" from "direct hit."
The proxy-path / proxy-health specs bind the echo to `nonLoopbackHost()` ([helpers.ts](tests/e2e/helpers.ts))
— the first non-internal, non-link-local IPv4 — then assert `proxy.requests` saw the call.
**Skip guard:** `nonLoopbackHost()` returns `null` on a `--network none`/offline box; those
specs `test.skip()` with a reason rather than failing cryptically.

## E2E coverage map + manual passes

[tests/e2e/](tests/e2e/) automates the mockable cases (proxy parse/health,
viewport/location emulation, save/load, parked remount, **Mirror mechanism**, auto-restore).
Drive setup over `window.panoptly.*` IPC and assert per-cell over CDP; gate on real renderer
signals (e.g. an input's `title` flipping to "Press Enter to navigate" once a slot is live),
not arbitrary waits. The running QA history + backlog lives in [docs/qa-log.md](docs/qa-log.md)
(the E2E suite is stale post-redesign and pending a reconciliation pass).

## `data-testid` conventions

Styling is **plain global CSS with BEM class names** over design-token CSS vars (the app is
Fluent-free — Stage 8; the former CSS Modules were migrated to global `block__element` classes,
each component side-effect-importing its own `*.css`). Tests/E2E still **select by `data-testid`**,
not class names — added only where E2E needs stable hooks:
- `toolbar` — the top app chrome wrapper ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx)). AppShell is a thin
  composer of two rows: [topbar/Toolbar.tsx](src/renderer/src/shell/topbar/Toolbar.tsx) over [viewbar/ViewBar.tsx](src/renderer/src/shell/viewbar/ViewBar.tsx). The
  shell folder is grouped by area: `topbar/` (Toolbar + SearchBox / EmulationControl /
  WindowControls), `viewbar/` (ViewBar + GridSizingControl / ColumnsControl /
  StatusLegend), `inspector/`, `rail/`, `statusbar/`; shared `drag`/`noDrag`/`isMac`/`w`
  in [chromeUtils.ts](src/renderer/src/shell/chromeUtils.ts) and the prop contract in [AppShell.types.ts](src/renderer/src/shell/AppShell.types.ts).
- `launch-button` — the primary Launch button ([topbar/Toolbar.tsx](src/renderer/src/shell/topbar/Toolbar.tsx)); it is a **split button** whose
  chevron is `launch-menu` (a dropdown → **Reset grid…** confirms then closes all cells, see grid-sizing §15.5).
- `cell-tile` — each **active** grid cell ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx)), with
  `data-slot={slotIndex}` and `data-live={'true'|'false'}`. Cells are packed in display order (a closed
  middle cell shifts the rest forward); empty positions are not cell-tiles (see `empty-pad`).
- `empty-pad` — each trailing **empty** pad ([App.tsx](src/renderer/src/App.tsx)); only ever at the end,
  never between active cells. The lead pad (first after the last active cell) has `data-lead="true"` and
  carries the **+ Add cell** quick-add. (Cell model: empty pad vs **active**; active is no-URL /
  has-URL / **parked**. Parked is still active, so Close / bulk-Close / Reset-grid include it — grid-sizing §15.1.)
- `table-view` — the Table view container ([TableView.tsx](src/renderer/src/table/TableView.tsx));
  the view-bar 3-way `grid-toggle` / `split-toggle` / `advanced-toggle` segmented control switches
  views. **Split** view ([App.tsx](src/renderer/src/App.tsx)) shows the table pane over the live grid,
  divided by a draggable `role="separator"` bar — it reuses the `panelHeight` inset (table-pane height)
  so the native grid auto-confines below; cells are NOT hidden (unlike Table). `viewMode` +
  `splitRatio` persist in [uiState.ts](src/renderer/src/lib/uiState.ts).
- `status-bar` — the app-wide bottom status bar ([statusbar/BottomStatusBar.tsx](src/renderer/src/shell/statusbar/BottomStatusBar.tsx)).
- `inspector` — the right per-cell inspector ([inspector/Inspector.tsx](src/renderer/src/shell/inspector/Inspector.tsx)); a dispatcher over
  per-state views (Placeholder / Parked / Live) under `shell/inspector/`.

Add new ones at the same altitude (stable container / actionable control), not on styled leaf nodes.

---

## The agency

This project is run as an agency. The client is @kingsleyramos. Agents do the work; the client decides and merges.

## Commands

The project's commands live in `agency.json` under `commands`. Always run them from there, never invent your own. If a command you need is empty, say so instead of guessing.

Heavy checks (tests, build, end-to-end) run one at a time on a machine; two at once can run a laptop out of memory. Only the engineer runs the full set, through `python3 scripts/agency/run_checks.py`, which waits its turn and records the results with their commit in `.agency/checks.md`. QA and the reviewer reuse those results and CI's, and run only the ticket's own test files. On Windows, read `docs/agents/windows.md` first.

## Platform

Code, tickets and checks live where `agency.json` `platform` says. `docs/agents/platform.md` says how each action works there (opening a PR, commenting, labels, screenshots). Never call the platform any other way.

## Who does what

- **PM**: the only role that talks to the client about the product. Turns technical choices into plain-English business questions (see "Asking the client").
- **Tech lead**: decides anything with an industry-standard answer, using `docs/engineering-principles.md` and the `agency:system-design` skill. Writes decision records in `docs/adr/`. Picks the skills and stack packs the project needs before work starts. Owns merging and the state of the repo: the order PRs should merge in, the commands for merging stacked PRs, conflicts between PRs, and cleanup after merges (see "Git housekeeping"). Other roles hand these to the tech lead instead of improvising. The tech lead merges PRs once their checks pass, in the right order.
- **Designer**: owns `PRODUCT.md`, `DESIGN.md` and UI copy. Works through Impeccable, starting from the brief's Taste section. A new visual world always goes to the client as several materially different directions to choose from, never one. Don't add other design skills alongside Impeccable; competing instructions pull the work back to defaults. Every hand-off follows `docs/agents/designer.md`. Engineers build to `DESIGN.md` and never pick fonts, colors or spacing themselves, or edit `DESIGN.md`; a gap goes back to the designer.
- **Engineers, test author, reviewer, QA**: never start a conversation with the client. If the client talks to you directly, that's your task now (see "Working with the client"). When blocked, label the ticket `blocked` and write what's missing in a comment for the tech lead. Never work around a blocker silently.

## Working with the client

- **Act on the goal, not the literal words.** "Clean up the branches" means leave the repo holding only what's in use. Do everything that serves the goal and passes the checks in "Git housekeeping", whether it was named or not. Ask only when the goal is unclear, or a step would lose work you can't find anywhere else.
- **The client can always change your task.** A session's first task sets its scope only until the client talks to it directly; a direct request is the new task. Never answer "that's out of scope". If it belongs to another role (merging belongs to the tech lead, a change to what the product does goes through `/agency:change-request`), do it under that role's rules or hand it over, and say which in one line.
- **Talk like a capable colleague.** Lead with what you did and what's left, in plain sentences. Use headings or lists only when there are several separate things for the client to act on. When asked "why did you do that?" or "why did you stop?", give the honest reason in one to three sentences, own any mistake, and say what you'll do now. Don't write a report.

## Asking the client

Only the PM asks, and only when there is no standard answer and the trade-off is a business one: cost, scope, timeline, user experience, or a risk the client must accept. Add the question to the pinned **Decisions needed** issue in this format:

> **Question as one sentence?**
> Why it matters: one or two sentences in business terms.
> Options: A, B (C at most), each with its effect on cost, time, users or risk.
> Recommendation: which option and why, in one sentence.
> Needed by: the date or ticket it blocks.
> Technical detail: link, for the client who wants it.

## Rules that are never skipped

- Agents may merge a PR with `gh pr merge --squash --delete-branch` once its `ci` and `pr-description` checks pass; the client approves each merge at the permission prompt. Never push to `main` directly.
- Work only in your own git worktree. Never switch branches, edit files or leave changes in the main checkout, except to return it to `main` during cleanup. Never end a session with uncommitted changes: commit them to your branch, or say in one line what's uncommitted and why.
- Acceptance tests in `tests/acceptance/` and the rules in `tests/README.md` are written by the test author before implementation. Engineers don't edit them. If one seems wrong, stop and flag it.
- Never claim something works without running the check and showing the output.
- Never read `.env` files or put secrets in code, logs or PRs. To check what's missing, run `python3 scripts/agency/check_env.py`, which prints names only. Never ask the client to paste a key anywhere; point them to `docs/setup-accounts.md`.
- A scope change goes through a `change-request` issue, never a chat message or PR comment.
- New dependencies, skills or plugins need the client's approval.

## Git housekeeping

- **Safe to remove without asking:** a branch or worktree whose every commit is in `main` or in a merged PR (a squash-merged branch looks unmerged to git, so check its PR on the platform) and that has no uncommitted or untracked changes. Uncommitted changes are safe to discard only once you've confirmed the same changes are on another branch or in an open PR. These checks are never skipped, and once they pass you don't ask. If they fail, say in one line what would be lost and ask.
- **"Clean up" means one pass:** local branches whose work is merged, worktrees of finished sessions (temporary ones in scratch folders too), the empty folders they leave, and the main checkout back on an up-to-date `main`. Do everything that passes the checks first, then ask one short question about anything that doesn't, saying what it contains. Finish with a line or two on what's left and why.
- **After a PR merges,** the session that made it removes its own worktree and local branch, after the checks above. If that session has ended, the next session to touch the repo does it.
- **If a safety check or permission prompt blocks a step,** don't retry it or work around it. Give the client the exact command to run, and carry on with the rest.

## Where things live

| What | Where |
|---|---|
| Project size and commands | `agency.json` |
| Brief, roadmap | `docs/brief.md`, `docs/roadmap.md` (Large and up) |
| Decisions | `docs/adr/` |
| Domain words | `GLOSSARY.md` |
| Services, costs and limits | `docs/services.md` |
| How the platform works | `docs/agents/platform.md` |
| Engineering standards | `docs/engineering-principles.md` |
| Review rules | `REVIEW.md` |
| PR template | `docs/agents/pr-template.md` |
| Installed skills and why | `docs/skills.md` |
| Product and visual design | `PRODUCT.md`, `DESIGN.md`, `docs/agents/designer.md` |
| Rules every test follows | `tests/README.md` |
| Moving work to another computer | `docs/agents/handoff.md`, `/agency:hand-off` |
| Working on Windows | `docs/agents/windows.md` |

## Agent skills

### Issue tracker
Tickets live in the tracker named in `agency.json`. See `docs/agents/issue-tracker.md`.

### Domain docs
Single context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
