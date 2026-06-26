# Panoptly Roadmap

Living plan, **ordered by build sequence** — milestone numbers now ascend with the
order we'd build them. Shipped milestones keep their historical numbers (M1–M12);
all future work is renumbered **M13–M33** to read top-to-bottom. (Earlier drafts
used different numbers for the future items; this sequence supersedes them.)
Pre-release, so back-compat breaks are fine. Status tables are a reference
appendix at the bottom.

**Sequencing rationale:** land what's built → quick wins + the per-cell
foundation → the two critical-flagged builds (sync interaction, resource
throttling) → the shared-debugger infra and its consumers → polish → the
large/low-value items last. A "window" in the product list = one **cell** here, so
the grid already _is_ the multi-instance view — which is why true multi-OS-window
(M32) sits near the bottom.

## Shipped (M1–M12, historical numbers)

- **M1 — Persistence & settings.** Settings store (`settings.json`), window-state
  store, settings schema/validation, tabbed Settings dialog.
- **M2 — Accessible launch.** URL-first launch bar, `buildLaunchPlan`
  (URL×proxy pairing), auto grid-sizing, first-run starter, "open a list of URLs".
- **M4 — Launch hardening.** WebRTC leak block, clear-cookies-on-launch,
  image/media blocking (all opt-in, per-cell at launch).
- **M5 — Toolbar IA.** Two-row chrome, action cluster, menus, status/stats.
- **M6 — Cell interaction.** Per-cell overflow menu, Open DevTools, solo/expand.
- **M7.1 — Table columns.** Show/hide + resizable columns, persisted prefs.
- **M7.2 — Grid resize.** Resizable grid rows/cols (weight model) + reset.
- **Emulation modes.** Force mobile / desktop / off (UA + device metrics).
- **QA pass 1.** Launch crash fix, launch-affordance hardening, tabs-spinner
  down-step, field sizing, tooltips.
- **QA pass 2.** "Open URL in all cells", larger table text, per-row actions menu,
  full-width grid-style adjacent-border column resize (measured-px), pinned "#".
- **Startup splash.** No white flash — window deferred to `ready-to-show`, themed
  inline splash removed once React mounts.
- **Table mini-milestone.** Drag-to-reorder columns + optional per-cell **RAM/CPU**
  columns (off by default). Show/hide in **View ▸ Table columns** + reset.
- **M9 — Saved proxy pool + file import.** Named proxy sets in **Proxies ▾**
  (load / Save as… / Import / Export `.txt`·`.csv`), de-duped, persisted.
- **M12 — Viewport emulation & scaling.** Toolbar **Viewport** picker renders a
  cell at a target width, scaled to fit; one bounds-aware `syncCellEmulation`.
  Global, persisted. _(Per-cell → M14; quick visual spot-check owed.)_
- **M8 (part 1) — Location override.** Toolbar **Location** picker spoofs browser
  geolocation + locale (`Accept-Language`) to a city. Global, persisted.
  _(Timezone → M23, per-cell → M14, geocode → M28 remain.)_

> _Retired numbers:_ the old M3/M10/M11/M13/M14 reservations are folded into the
> renumbered sequence below (e.g. multi-window is now **M32**).

---

# Build order

## Phase 0 — Land what's built _(housekeeping, do first)_

- **Merge the open chain.** M9 → M12 → M8-part-1 (+ roadmap commits) are on
  `feat-m8-geolocation`, **unmerged**. Push + open PRs to `main`.
- **Live-verify** M12 scale-to-fit and M8 geo spoof (CDP or a 2-min manual pass).
- **Tidy:** fix the stale "Staggered batch launch" README line (concurrency/delay
  _are_ configurable now); prune dead local branches.

## Phase 1 — Foundation & quick wins

- **M13 — Pre-launch proxy health testing + proxy-health view. ✅ Shipped.**
  Throwaway `session.fromPartition` per proxy → `setProxy` → `session.fetch` the
  echo URL → ✓ exit-IP·latency / ✗ reason, via **Proxies ▾ → Test** (bounded
  concurrency). Plus **Reload/Relaunch ▾ → Relaunch dead proxies** (relaunch only
  unreachable cells). Pure summary/format helpers unit-tested (`shared/proxyTest`).
- **M14 (part 1) — Per-cell viewport + zoom overrides. ✅ Shipped.** Each cell's
  ⋯ menu has **Cell viewport…** (Inherit / Auto / preset) and **Cell zoom…**
  (50–200%), overriding the global defaults per slot via a `cellOverrides` map in
  main; the bounds-aware `syncCellEmulation` resolves per-cell ?? global. Closes
  core #9 (per-cell viewport). _Follow-ups:_ per-cell **location/locale**,
  **free-form label**, **touch/DPR**, and **persistence** across restart (overrides
  are session-scoped for now). **Land the M26 toolbar consolidation with these.**
- **M15 — Resource throttling of inactive cells. ❌ Removed (QA Round 2 / C5).**
  Shipped, then cut: three measurement runs showed no meaningful CPU win for the
  frame-rate cap + `setBackgroundThrottling`. **Superseded by the memory governor**
  (Phase 2.9 / C13 + C22): opt-in auto-park of excess/idle cells under a max-awake
  cap, a soft RAM budget, or system-memory pressure — which delivers the original
  "full suspend of long-idle cells" follow-up via the parked-tray, park-only so it
  can't flap.
- **M16 — Proxy schemes (SOCKS5 / HTTPS). ✅ Shipped.** Optional
  `socks5://` / `socks4://` / `https://` / `http://` prefix on a proxy line →
  scheme-aware `proxyParser` (`ProxyConfig.scheme`, back-compat: absent = HTTP) →
  `proxyRulesFor()` builds the Chromium `proxyRules` for all 3 setProxy sites
  (launch, relaunch, M13 test). SOCKS5 resolves DNS remotely (no local DNS leak).
  5 new parser tests. _Follow-up:_ an explicit DNS-leak indicator.

## Phase 2 — Differentiators

- **M17 — Synchronized interaction _(the hero)_** → **promoted to its own phase,
  "Mirror / Co-pilot mode" (M17.1–M17.6, below).** The bar isn't "broadcast a
  click" — it's "**feel like I have a live cursor on every cell**, gliding,
  scrolling, and clicking in sync, smoothly." That's a real-time streaming +
  animation subsystem, not a single milestone, so it gets a dedicated phase + a
  smoothness spike first.
- **M18 — Named workspaces (one-click). ✅ Shipped.** **File → Workspaces** saves
  the current arrangement under a name and reopens it in one click (no file
  dialog). Main `buildSessionFile`/`restoreSessionFile` were extracted from
  Save/Load and reused via IPC `WORKSPACE_SNAPSHOT`/`WORKSPACE_RESTORE`; the named
  list persists in localStorage (`lib/workspaces.ts`, unit-tested). Restored cells
  come back parked, matching Load Session. _Closes core #8._
- **M19 — Auto-restore on startup. ✅ Shipped.** **Settings → General → Restore
  last session on startup** (on by default; the launch bar's URL + proxies are
  remembered too). Main snapshots the live
  arrangement to `last-session.json` on the window `close` event (synchronous, via
  the same `buildSessionFile`), and rehydrates it once on the first renderer load
  (`maybeRestoreLastSession` in `did-finish-load`) through `restoreSessionFile` —
  so cells come back **parked**, identical to Load Session. Boolean added to
  `AppSettings` + schema (unit-tested).

## Phase M — Mirror / Co-pilot mode _(flagship; "why people switch")_

Make it feel like **one cursor on every cell at once** — gliding, scrolling,
clicking, and typing in sync, smoothly, including over the per-cell chrome bar.
This is a real-time **streaming + animation** subsystem, not just event broadcast,
so it's its own phase with smoothness designed in from milestone one.

**Architecture (decided):** an injected **cell preload agent** captures the
leader's interactions and reports them by **element** (a stable locator), not by
pixel; each follower **re-resolves the element in its own layout** and acts there
— so different cell size / zoom (M14) / viewport (M12) / scroll / content all map
correctly per-cell. _(Pixel/coordinate replay was rejected: a multi-proxy tool
shows different content per cell by design, which breaks pixel-identical
assumptions.)_ Trusted input is delivered via `webContents.sendInputEvent` at the
follower-resolved point (so it passes `isTrusted` checks **and** lands exactly),
not synthetic `.click()`. No CDP, so it never fights "Open DevTools".

**Smoothness playbook (anti-jank):** sample the leader cursor at one-per-frame
(rAF) and coalesce; **interpolate (lerp) on each follower** between samples so the
ghost cursor glides instead of teleporting; render the cursor on its own GPU layer
(`translate3d`, `pointer-events:none`); **snap exactly onto the element at the
click** even if the glide drifts; suspend M15 throttling for followers in this
mode.

**It's a mode, with rules** (see "Mirror mode requirements" note below): explicit
enter/exit, one leader (highlighted), followers input-locked + badged, an entry
helper to "sync all cells to the leader's page," and clear messaging that it
mirrors **actions, not state** (each cell keeps its own session/proxy/login).

- **Spike** — folded into M17.1: the smoothness engine (`shared/mirror.ts`,
  `CursorSmoother`) was built + unit-tested first as the de-risk core, then driven
  live. The "is it glassy?" judgment is the **feel-test gate after M17.2** (below).
- **M17.1 — Mirror-mode shell + nav mirroring. ✅ Shipped.** Transient global mode:
  Mirror toggle in the toolbar (disabled < 2 live cells), one leader + followers,
  per-cell leader ring / "LEADER" pill / follower dashed ring + "Lead" promote
  button, throttle-pause (followers stay at full frame rate), and nav broadcast
  (back / forward / reload to every live cell). Main owns the leader truth and
  reconciles it as cells come/go. Pure engine: frame-rate-independent exponential
  cursor smoothing + lerp + normalize (15 unit tests).
- **M17.2 — Cell agent + live cursor streaming. ✅ Shipped (awaiting feel-test).**
  A self-contained, sandbox-safe preload agent (`preload/cellAgent.ts`) injected
  into every cell. Role pushed from main (leader vs follower; agent never needs its
  own slot). **Leader** captures the real cursor (rAF-coalesced, normalized) →
  main relays → **followers** render a gliding ghost cursor via the shared
  `CursorSmoother` + their own rAF loop (GPU layer, `translate3d`, snap-settle).
  Followers are input-locked (capture-phase `preventDefault`); a click on a
  follower promotes it to leader. Re-armed on each navigation via an agent READY
  ping + dom-ready re-push. _Element-anchoring of the cursor is deferred to
  M17.4 (click), where it actually matters; cursor glide is viewport-normalized._
- **M17.3 — Scroll mirroring. ✅ Shipped.** The leader's scroll is streamed as a
  **fraction** (0..1) of each axis's scrollable range (rAF-coalesced alongside the
  cursor); each follower eases that fraction with its own `CursorSmoother` and
  denormalizes against **its own** scroll range — so cells with different content
  height / viewport track the same relative position and glide rather than jump.
  First sample snaps; the leader re-broadcasts its position on mode-start /
  leader-switch. Followers' native wheel stays input-locked, so there's no fight.
- **M17.4 — Click mirroring. ✅ Shipped.** The leader's click is captured **by
  element** — a stable CSS-path locator (`shared/locator.ts`, jsdom-tested) + where
  inside the element's box it landed (relX/relY). Each follower **re-resolves that
  locator in its own DOM**, snaps the ghost onto the element, and asks main to
  deliver a **trusted** `sendInputEvent` (mouseDown+Up) at its own pixel point — so
  sites that ignore synthetic `.click()` still react, and different per-cell layouts
  map correctly. The follower's input-lock opens a brief window for the injected
  click (echo-safe); a missing locator degrades gracefully (skip).
- **M17.5 — Typing mirroring. ✅ Shipped.** Keystrokes into an editable element on
  the leader (input / textarea / contenteditable) are captured by the field's
  locator + key + modifiers; each follower focuses its own copy of that field and
  main replays the key as **trusted** input (`sendInputEvent` keyDown → `char` for
  printables → keyUp). Bare modifier keys are skipped; the input-lock opens for the
  injected keystroke. _IME / composition + paste deferred to M17.6._
- **M17.6 — Robustness + perf pass. ✅ Shipped (core).**
  - **Perf:** followers **idle-suspend their rAF loop** once the cursor + scroll
    have settled (`CursorSmoother.isSettled()`), and wake on the next sample — so
    N cells don't run N always-on animation loops. The leader stream is already
    rAF-coalesced. This is the main lever for 20–30 cells.
  - **Safety:** mirror mode **auto-exits** if live cells drop below two (no leader
    + follower pair to mirror between).
  - **Graceful degrade:** a click/keystroke whose locator doesn't resolve in a
    given cell is **skipped**, not errored — divergent per-proxy content just
    no-ops on the cells that differ.
  - **Known limits (documented, not yet handled):** locators don't cross
    **shadow DOM / iframes** (those interactions skip on followers); **IME /
    composition** and **paste** aren't mirrored; **subset/group targeting** (mirror
    to a chosen subset) and an explicit per-cell **"lighter snap-cursor beyond ~N
    cells"** cap are deferred as follow-ups. Feed into the Phase 2.9 QA pass.

### Mirror mode requirements (UX contract)

- **Hard-locked in the mode:** one leader (capture only on the leader); followers
  are input-locked (clicking a follower promotes it to leader, never sends stray
  input); throttling (M15) pauses for followers.
- **Communicated / assisted (not forced):** cells should be on the same page (offer
  a one-click "sync all to leader"); very different viewports can change which
  elements exist (responsive DOM), so some actions degrade gracefully; mirroring
  replicates **actions, not logins** — each cell stays its own identity.
- **Auto-handled:** per-navigation re-injection (preload), per-cell coordinate
  resolution, echo suppression, no DevTools conflict.

## Phase 2.9 — QA + feedback gate _(before Phase 3)_ — ◐ in progress

A full test pass over everything shipped in **Phase 0 / 1 / 2 / M**, then a feedback
round to fix anything that feels off before the per-cell debugger infra. Running QA
history + backlog: [`docs/qa-log.md`](docs/qa-log.md). E2E + visual-regression harness
built (`tests/e2e`, committed `-win32` baselines).

**QA Round 2 — fix phase (chained `qa-round2-fix-*` branches), largely complete:**

- **Failure-truth & fail-closed proxy (C1–C3).** Surface failed page loads via the
  top-level HTTP status; recover/relaunch UX; no DIRECT fallback on an invalid proxy
  (`FAILCLOSED_PROXY`). Typecheck gate (`tsc --noEmit` clean).
- **Workspace model (C4).** Standard Save / Save As / Export Workspace (field
  checkboxes; passwords never written) / Export Results (columns + CSV/TSV/JSON);
  **Exit IP / Location split into separate, each-filterable columns**.
- **Throttle removal (C5).** The M15 "throttle inactive cells" feature was cut — three
  runs showed no measurable CPU win. Replaced by the **memory governor** (below).
- **IA / terminology / a11y (C6–C12, C19–C21).** Settings tabs; tabs→cells wording;
  always-visible "Launch all"; dense-grid status dots; dropped non-actionable tab
  stops; **grid keyboard navigation** (roving tabindex + arrow-nav + Alt+1–9 — closes
  the on-hold "keyboard grid navigation" deferral); menu-occlusion fix; keyboard grid
  dividers.
- **Contrast & visual polish (C11, C17, C23).** AA contrast on cell strokes / status
  text / badges; preset active-marker; export "Show in folder"; mirror-toolbar no
  longer reflows; microcopy batch; token sweep.
- **Features (C13–C15, C22).** **Memory governor** (opt-in auto-park under a
  cap / RAM budget / system-% pressure — the M15 "full suspend of long-idle cells"
  follow-up); **crash auto-recovery**; parked-tray bulk actions + safer Discard.
- **Batch scope & proxy entry (C20).** Batch actions scope to the active table filter;
  **the two proxy-entry surfaces were reconciled** (shared numbered-gutter input —
  closes the Phase-4 "reconcile proxy-entry surfaces" item).
- **Perf + docs (C16, C18).** Import-freeze fix, resize re-sync skip, idle hover-poll
  suspend, cold-launch instrumentation; stale-doc corrections.
- **Dense table (C24).** Decided to **keep the proportional-width table** (not swap to
  Fluent DataGrid — it caps at ~30 rows) and add the wins directly: a **Columns
  popover** (show/hide + reorder in one place) + row-action declutter. A DataGrid +
  workarounds proof-of-concept lives on a throwaway branch for comparison.

**Remaining before the gate clears:** the current user-feedback round — proxy
enforcement clarity (render nothing on a failed proxy; optional direct-fallback
setting), top-bar responsiveness at narrow widths, column bleed at narrow widths,
responsive Back/Forward, "what's-my-IP" exit-IP for the no-proxy case, badge tooltip.

## Phase 3 — Per-cell debugger infra + consumers

- **M20 — Per-cell CDP debugger manager.** _(Infra — build once.)_ Attach/detach
  one `webContents.debugger` client per cell with ref-counting, yielding cleanly
  to "Open DevTools". Unlocks M21, M22, and M23.
- **M21 — Network throttling per cell** (slow / 3G / offline) via
  `Network.emulateNetworkConditions` (uses M20).
- **M22 — Per-cell network-speed (down/up) columns** — sum `encodedDataLength`
  over an interval (uses M20); optional sparkline.
- **M23 — Timezone override** — `Emulation.setTimezoneOverride` so `Date`/`Intl`
  report the city's zone (uses M20). Completes the "appear elsewhere" trio
  (geo + locale + timezone) on top of M8.
- **M24 — Console / network error surfacing.** Per-cell badge + drill-in list of
  JS errors / failed requests. Cheap first slice via `console-message` +
  `did-fail-load` (no debugger); richer detail later via M20. Feeds M30.
- **M25 — Fingerprint auto-match to proxy region.** After a proxy verifies, offer
  to auto-set that cell's location + locale + timezone to its exit-IP region
  (needs M14 + the M23 timezone override).

## Phase 4 — Polish & small

- **M26 — UX polish pass** _(from UX feedback; the first two items ride with
  M14)_: consolidate Mobile/Desktop/Viewport/Location into one **Emulation ▾**
  popover; **active-override indicator** chip (`🌍 Tokyo · 1440px`); Location
  **type-ahead**; **manage-pools** surface (inline rename/delete — completes M9);
  **discoverability** coach-mark for Viewport/Location; **icon-first triggers**;
  **reduced-motion splash** regression check.
- **M27 — Layout presets 2×2 / 3×3** _(small)_ — add the two square presets.
- **M28 — Geocode free text** — type a real "city, state, country" instead of the
  built-in list (extends M8).
- **M28.1 — Cell selection + bulk-cell actions** _(re-homed from On hold)_ —
  multi-select cells in the grid and act on the selection (close / relaunch / mute).
  The parked tray already has multi-select + bulk (C15) and the table batch actions
  scope to the filter (C20); this extends selection to the live grid.
- **Docs** _(no number)_ — deep settings explanations in the User Guide.
- **Reconcile the two proxy-entry surfaces. ✅ Done (QA Round 2 / C20).** The launch-bar
  Quick-proxies popover and the Advanced import now share one numbered-gutter input
  with parallel "line 1 → cell 1" copy — one canonical affordance.

## Phase 5 — Larger / lower priority

- **M29 — Profiles + scheduling + helpers** — saved launch profiles, scheduled
  runs, helper automations. Superset of the M18 quick win.
- **M30 — Observability** — richer stats, history, export; includes a
  **results-snapshot export** (RAM/CPU + IP/geo per cell). Parent of M22/M24,
  which land earlier.
- **M31 — Dock the config panel left/right** — ultrawide ergonomics; generalise
  the layout to a panel inset on any edge (not a core gap).
- **M32 — Multi-window foundation** — per-window context refactor; New/Duplicate
  Window; namespaced partitions. **Lowest priority:** the grid already delivers
  the multi-instance view, so this is a power-user extra and the riskiest rewrite.
- **M33 — Free-form cell layout** — drag the border between two specific cells;
  replaces the separable row/col weight model with a per-cell layout engine. Also
  absorbs the former on-hold **drag-to-move a cell** (reposition a cell in the grid).
- **M34 — Screenshot capture** _(re-homed from On hold)_ — single cell / whole grid
  via `capturePage()` → PNG; a natural slice of M30 observability (export the visual
  state alongside the stats/IP snapshot).
- **M35 — Visual diff across cells** _(re-homed from On hold)_ — compare cell
  renders to spot per-proxy differences; builds on M34's capture.

---

# Reference — feature-set status

## Core feature set (v1 product bar)

A product "window" = one **cell** in our grid, so most "per-window" items are
**per-cell** features (→ M14).

| #   | Feature | Status |
| --- | ------- | ------ |
| 1 | Grid multi-instance view | ✅ Have |
| 2 | Layout presets (2×2, 3×3, auto-arrange) | ✅ Mostly (literal 2×2/3×3 → M27) |
| 3 | Session isolation (per window) | ✅ Have |
| 4 | Per-window proxy/location + HTTP/HTTPS/SOCKS5 + auth | ◐ proxy+auth ✅; location global ✅; SOCKS5 → M16; per-cell loc → M14 |
| 5 | Bulk import (URLs + proxies) | ✅ Have |
| 6 | Navigate / reload all | ✅ Have |
| 7 | Synchronized interaction _(hero)_ | ✅ **Phase M shipped** (M17.1–M17.6): mode + nav + live cursor/scroll/click/typing mirror; shadow-DOM/IME/subset deferred |
| 8 | Saved workspaces (named, 1-click) | ◐ file Save/Load ✅; named → M18 |
| 9 | Per-window viewport (mobile/tablet/desktop) | ◐ global ✅ (M12); per-cell → M14 |
| 10 | Per-window labels | ◐ proxy nickname ✅; free-form → M14 |
| 11 | Screenshot capture | → M34 (Phase 5) |
| 12 | Resource management (throttle inactive) _(non-negotiable)_ | ✅ park + **memory governor** (auto-park under cap/RAM/system pressure); throttle (M15) removed — no measurable win |

## Advanced / phase-2 feature set

| Feature | Status |
| ------- | ------ |
| Sync interaction (typing + subset/group targeting) | ✅ typing (M17.5); subset/group targeting deferred |
| Mirrored navigation | ✅ live back/forward/reload broadcast (M17.1) |
| Device emulation (touch + DPR) | ◐ mobile touch ✅; DPR/touch toggle → M14 |
| Visual diff | → M35 (Phase 5, behind M34 screenshots) |
| Console / network error surfacing | M24 |
| Fingerprint (UA/timezone/locale matched to proxy) | ◐ UA+locale ✅; timezone → M23; auto-match → M25 |
| WebRTC / DNS leak protection | ✅ WebRTC; DNS → M16 |
| One-click clear (cookies/cache) | ✅ Have |
| Proxy manager + pre-launch health test | ◐ store/label ✅; pre-launch → M13 |
| Network throttling (slow/3G) | M21 |
| Templates + export/import config | ⏳ export/import backlog + M18 |
| Auto-restore on startup | ✅ M19 |
| Multi-monitor | M32 |
| Per-window zoom | ◐ global ✅; per-cell → M14 |
| Audio mute | ✅ Have |
| Resource indicators | ✅ Have |
| Persistent profiles (logins) | ✅ persistent sessions; named → M29 |
