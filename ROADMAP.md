# Panoptly Roadmap

Living plan, **ordered by recommended build sequence**. Milestones ship one branch
at a time, branch-chained off the previous. This file is the source of truth for
what's done, what's next, and what's parked. (Pre-release, so back-compat breaks
are fine.) Status tables for the v1 + phase-2 feature sets are at the bottom for
reference; the body below is the order I'd build in.

**Sequencing rationale:** land what's already built → quick wins + the per-cell
foundation → the two critical-flagged builds (sync interaction, resource
throttling) → the shared-debugger infra and its consumers → polish → the
large/low-value items (multi-window, free-form layout) last. A "window" in the
product list = one **cell** here, so the grid already _is_ the multi-instance
view — which is why true multi-OS-window (M13) sits near the bottom.

## Shipped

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
- **QA pass 1.** Launch crash fix (device-emulation on fresh WebContents),
  launch-affordance hardening, tabs-spinner down-step, field sizing, tooltips.
- **QA pass 2.** "Open URL in all cells", larger table text, per-row actions menu,
  full-width grid-style adjacent-border column resize (measured-px), pinned "#".
- **Startup splash.** No white flash — window deferred to `ready-to-show` over a
  dark bg, themed inline splash removed once React mounts.
- **Table mini-milestone.** Drag-to-reorder columns + optional per-cell **RAM/CPU**
  columns (off by default). Show/hide in **View ▸ Table columns** + reset.
- **M9 — Saved proxy pool + file import.** Named proxy sets in **Proxies ▾**
  (load / Save as… / Import / Export `.txt`·`.csv`), de-duped, persisted. Pure
  helpers unit-tested.
- **M12 — Viewport emulation & scaling.** Toolbar **Viewport** picker renders a
  cell at a target width, scaled to fit; one bounds-aware `syncCellEmulation`.
  Global default, persisted. _(Per-cell → M15; quick visual spot-check owed.)_
- **M8 (part 1) — Location override.** Toolbar **Location** picker spoofs browser
  geolocation (`navigator.geolocation`, per-load inject) + locale
  (`Accept-Language`) to a city. Global, persisted. _(Timezone/per-cell/geocode
  remain — see below.)_

---

# Build order

## Phase 0 — Land what's built _(housekeeping, do first)_

- **Merge the open chain.** M9 → M12 → M8-part-1 (+ roadmap commits) are on
  `feat-m8-geolocation`, **8 commits unmerged**. Push + open PRs to `main`.
- **Live-verify** M12 scale-to-fit and M8 geo spoof (CDP or a 2-min manual pass).
- **Tidy:** fix the stale "Staggered batch launch" README line (concurrency/delay
  _are_ configurable now); prune dead local branches.

## Phase 1 — Foundation & quick wins

- **M21 — Pre-launch proxy health testing + proxy-health view.** _(Start here:
  quick, no debugger, immediate QA value.)_ Throwaway `session.fromPartition` per
  proxy → `setProxy` → `session.fetch` the echo URL → ✓/✗/latency, so the
  **Proxies ▾** manager vets a list before launching. Plus a **dead-proxy filter +
  "relaunch only the dead ones"** action on the live grid. Builds on M9.
- **M15 — Per-cell overrides.** _(The foundation — closes the most gaps.)_ A
  per-cell layer over the global defaults for **location, viewport, label, zoom,
  touch/DPR** (per-cell proxy already exists), set from each cell's overflow menu /
  table row. Closes core #4 (per-cell location), #9 (per-cell viewport + tablet
  preset), #10 (free-form label). The emulation/geo resolvers already read per-cell
  bounds, so this extends them to per-cell config. Per-slot state + persisted.
  **Land the M28 toolbar consolidation with this** (see Phase 4) — the per-cell
  controls crowd the action cluster.
- **M17 — Resource throttling of inactive cells.** _(Non-negotiable at scale.)_
  Beyond park-on-shrink: opt-in throttle of unfocused/offscreen cells —
  `setBackgroundThrottling(true)`, pause media, lower frame rate, or
  park-and-restore on demand. Surface the RAM/CPU pressure we already sample +
  a "suspend inactive" toggle.
- **M18 — Proxy schemes (SOCKS5 / HTTPS) + DNS-leak hardening.** Support
  `socks5://` / `https://` / `http://` prefixes → `setProxy({ proxyRules })` with
  auth; scheme-aware `proxyParser` + tests. Verify DNS rides the proxy (esp.
  SOCKS5) with a leak guard/indicator (extends M4).

## Phase 2 — Differentiators

- **M16 — Synchronized interaction _(the hero)_.** Broadcast one "leader" cell's
  scroll/click/focus/typing to the others (`sendInputEvent` / DOM mirroring), with
  a clear on/off + leader model; off by default. **Advanced layer:** typing sync,
  **subset/group targeting**, and **mirrored navigation** (type a URL once, all
  follow). _"Why people switch."_
- **M19 — Named workspaces (one-click).** Save the whole arrangement (grid,
  per-cell proxy/URL/overrides, layout) under a name; reopen in one click. The
  lightweight, in-app sibling of file Save/Load (M2) and full profiles (M10).
- **M27 — Auto-restore on startup.** Reopen the last workspace on launch — build
  right after M19, it's the same machinery.

## Phase 3 — Per-cell debugger infra + consumers

- **M22 — Per-cell CDP debugger manager.** _(Infra — build once.)_ Attach/detach
  one `webContents.debugger` client per cell with ref-counting, yielding cleanly
  to "Open DevTools". Unlocks the next three + the M8 timezone override.
- **M23 — Network throttling per cell** (slow / 3G / offline) via
  `Network.emulateNetworkConditions` (uses M22).
- **M24 — Per-cell network-speed (down/up) columns** — sum `encodedDataLength`
  over an interval (uses M22); optional sparkline.
- **M8 timezone override** — `Emulation.setTimezoneOverride` so `Date`/`Intl`
  report the city's zone (uses M22). Completes the "appear elsewhere" trio
  (geo + locale + timezone).
- **M25 — Console / network error surfacing.** Per-cell badge + drill-in list of
  JS errors / failed requests. Cheap first slice via `console-message` +
  `did-fail-load` (no debugger); richer detail later via M22. Feeds M11.
- **M26 — Fingerprint auto-match to proxy region.** After a proxy verifies, offer
  to auto-set that cell's location + locale + timezone to its exit-IP region
  (needs M15 + the M8 timezone override).

## Phase 4 — Polish & small

- **M28 — UX polish pass** _(from UX feedback; the first two items ride with
  M15)_: consolidate Mobile/Desktop/Viewport/Location into one **Emulation ▾**
  popover; **active-override indicator** chip (`🌍 Tokyo · 1440px`); Location
  **type-ahead**; **manage-pools** surface (inline rename/delete — completes M9);
  **discoverability** coach-mark for Viewport/Location; **icon-first triggers**;
  **reduced-motion splash** regression check.
- **M20 — Layout presets 2×2 / 3×3** _(small)_ — add the two square presets.
- **M8 — Geocode free text** — type a real "city, state, country" instead of the
  built-in list.
- **Docs** — deep settings explanations in the User Guide / HelpDialog.
- **Reconcile the two proxy-entry surfaces** — the Row-2 popover vs the Config
  import; pick one canonical path.

## Phase 5 — Larger / lower priority

- **M10 — Profiles + scheduling + helpers** — saved launch profiles, scheduled
  runs, helper automations. Superset of the M19 quick win.
- **M11 — Observability** — richer stats, history, export; includes a
  **results-snapshot export** (RAM/CPU + IP/geo per cell). Parent of M24/M25,
  much of which lands earlier.
- **M3.x — Dock the config panel left/right** — ultrawide ergonomics; generalise
  the layout to a panel inset on any edge (not a core gap).
- **M13 — Multi-window foundation** — per-window context refactor; New/Duplicate
  Window; namespaced partitions. **Lowest priority:** the grid already delivers
  the multi-instance view, so this is a power-user extra and the riskiest rewrite.
- **M14 — Free-form cell layout** — drag the border between two specific cells;
  replaces the separable row/col weight model with a per-cell layout engine.
  Power-user ergonomics.

## On hold _(parked by request)_

- **M6 cell deferrals** — selection + bulk actions, keyboard grid navigation,
  drag-to-move a cell.
- **Screenshot capture** (single cell / whole grid) — `capturePage()` → PNG.
- **Visual diff across cells** — depends on screenshot capture above.

---

# Reference — feature-set status

## Core feature set (v1 product bar)

A product "window" = one **cell** in our grid (the grid _is_ the multi-instance
view), so most "per-window" items are **per-cell** features (→ M15).

| #   | Feature | Status |
| --- | ------- | ------ |
| 1 | Grid multi-instance view | ✅ Have |
| 2 | Layout presets (2×2, 3×3, auto-arrange) | ✅ Mostly (literal 2×2/3×3 → M20) |
| 3 | Session isolation (per window) | ✅ Have |
| 4 | Per-window proxy/location + HTTP/HTTPS/SOCKS5 + auth | ◐ proxy+auth ✅; location global ✅; SOCKS5 → M18; per-cell loc → M15 |
| 5 | Bulk import (URLs + proxies) | ✅ Have |
| 6 | Navigate / reload all | ✅ Have |
| 7 | Synchronized interaction _(hero)_ | ⏳ M16 |
| 8 | Saved workspaces (named, 1-click) | ◐ file Save/Load ✅; named → M19 |
| 9 | Per-window viewport (mobile/tablet/desktop) | ◐ global ✅ (M12); per-cell → M15 |
| 10 | Per-window labels | ◐ proxy nickname ✅; free-form → M15 |
| 11 | Screenshot capture | ⏸ On hold |
| 12 | Resource management (throttle inactive) _(non-negotiable)_ | ◐ park ✅; throttle → M17 |

## Advanced / phase-2 feature set

| Feature | Status |
| ------- | ------ |
| Sync interaction (typing + subset/group targeting) | M16 |
| Mirrored navigation | ◐ "open in all" ✅; live mirror → M16 |
| Device emulation (touch + DPR) | ◐ mobile touch ✅; DPR/touch toggle → M15 |
| Visual diff | ⏸ On hold (behind screenshots) |
| Console / network error surfacing | M25 |
| Fingerprint (UA/timezone/locale matched to proxy) | ◐ UA+locale ✅; timezone → M22; auto-match → M26 |
| WebRTC / DNS leak protection | ✅ WebRTC; DNS → M18 |
| One-click clear (cookies/cache) | ✅ Have |
| Proxy manager + pre-launch health test | ◐ store/label ✅; pre-launch → M21 |
| Network throttling (slow/3G) | M23 |
| Templates + export/import config | ⏳ export/import backlog + M19 |
| Auto-restore on startup | M27 |
| Multi-monitor | M13 |
| Per-window zoom | ◐ global ✅; per-cell → M15 |
| Audio mute | ✅ Have |
| Resource indicators | ✅ Have |
| Persistent profiles (logins) | ✅ persistent sessions; named → M10 |
