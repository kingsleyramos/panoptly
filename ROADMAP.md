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
- **M15 — Resource throttling of inactive cells. ✅ Shipped.** **View → Throttle
  inactive cells** (off by default, persisted) caps the frame rate (`setFrameRate`
  8 fps) and `setBackgroundThrottling(true)` on every cell except the active
  (hovered/soloed) one, which stays 60 fps — re-applied on hover/solo/launch.
  _Follow-up:_ full suspend (park-and-restore) of long-idle cells.
- **M16 — Proxy schemes (SOCKS5 / HTTPS). ✅ Shipped.** Optional
  `socks5://` / `socks4://` / `https://` / `http://` prefix on a proxy line →
  scheme-aware `proxyParser` (`ProxyConfig.scheme`, back-compat: absent = HTTP) →
  `proxyRulesFor()` builds the Chromium `proxyRules` for all 3 setProxy sites
  (launch, relaunch, M13 test). SOCKS5 resolves DNS remotely (no local DNS leak).
  5 new parser tests. _Follow-up:_ an explicit DNS-leak indicator.

## Phase 2 — Differentiators

- **M17 — Synchronized interaction _(the hero)_.** Broadcast one "leader" cell's
  scroll/click/focus/typing to the others (`sendInputEvent` / DOM mirroring), with
  a clear on/off + leader model; off by default. **Advanced layer:** typing sync,
  **subset/group targeting**, and **mirrored navigation** (type a URL once, all
  follow). _"Why people switch."_
- **M18 — Named workspaces (one-click). ✅ Shipped.** **File → Workspaces** saves
  the current arrangement under a name and reopens it in one click (no file
  dialog). Main `buildSessionFile`/`restoreSessionFile` were extracted from
  Save/Load and reused via IPC `WORKSPACE_SNAPSHOT`/`WORKSPACE_RESTORE`; the named
  list persists in localStorage (`lib/workspaces.ts`, unit-tested). Restored cells
  come back parked, matching Load Session. _Closes core #8._
- **M19 — Auto-restore on startup.** Reopen the last workspace on launch — build
  right after M18, same machinery.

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
- **Docs** _(no number)_ — deep settings explanations in the User Guide.
- **Reconcile the two proxy-entry surfaces** _(no number)_ — Row-2 popover vs the
  Config import; pick one canonical path.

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
  replaces the separable row/col weight model with a per-cell layout engine.

## On hold _(parked by request)_

- **M6 cell deferrals** — selection + bulk actions, keyboard grid navigation,
  drag-to-move a cell.
- **Screenshot capture** (single cell / whole grid) — `capturePage()` → PNG.
- **Visual diff across cells** — depends on screenshot capture above.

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
| 7 | Synchronized interaction _(hero)_ | ⏳ M17 |
| 8 | Saved workspaces (named, 1-click) | ◐ file Save/Load ✅; named → M18 |
| 9 | Per-window viewport (mobile/tablet/desktop) | ◐ global ✅ (M12); per-cell → M14 |
| 10 | Per-window labels | ◐ proxy nickname ✅; free-form → M14 |
| 11 | Screenshot capture | ⏸ On hold |
| 12 | Resource management (throttle inactive) _(non-negotiable)_ | ◐ park ✅; throttle → M15 |

## Advanced / phase-2 feature set

| Feature | Status |
| ------- | ------ |
| Sync interaction (typing + subset/group targeting) | M17 |
| Mirrored navigation | ◐ "open in all" ✅; live mirror → M17 |
| Device emulation (touch + DPR) | ◐ mobile touch ✅; DPR/touch toggle → M14 |
| Visual diff | ⏸ On hold (behind screenshots) |
| Console / network error surfacing | M24 |
| Fingerprint (UA/timezone/locale matched to proxy) | ◐ UA+locale ✅; timezone → M23; auto-match → M25 |
| WebRTC / DNS leak protection | ✅ WebRTC; DNS → M16 |
| One-click clear (cookies/cache) | ✅ Have |
| Proxy manager + pre-launch health test | ◐ store/label ✅; pre-launch → M13 |
| Network throttling (slow/3G) | M21 |
| Templates + export/import config | ⏳ export/import backlog + M18 |
| Auto-restore on startup | M19 |
| Multi-monitor | M32 |
| Per-window zoom | ◐ global ✅; per-cell → M14 |
| Audio mute | ✅ Have |
| Resource indicators | ✅ Have |
| Persistent profiles (logins) | ✅ persistent sessions; named → M29 |
