# QA_PLAN.md → automated coverage map

Every case in [QA_PLAN.md](../QA_PLAN.md) mapped to **Automated**, **Manual**, or
**Skip**. Manual/Skip carry a one-line reason. Automated rows name the spec under
[tests/e2e/](../tests/e2e/). Live-proxy and perceptual/OS cases are collected in
[qa/manual-smoke.md](manual-smoke.md).

Legend: 🟢 Automated · 🟡 Manual · ⚪ Skip

## Section 0 — Phase 0

| Case | Disp | Spec / reason |
|---|---|---|
| 0.1.1 Proxies ▾ menu options | 🟡 | UI menu chrome; low value to automate |
| 0.1.2 Save pool, dedupe | 🟡 | Pools are a localStorage/Proxies-▾ feature; not wired for headless drive |
| 0.1.3 Pool persists across restart | 🟡 | localStorage persistence across a real restart |
| 0.1.4 Export pool to file | ⚪ | Native save dialog — can't be driven deterministically offline |
| 0.1.5 Import pool from file | ⚪ | Native open dialog |
| 0.1.6 Load pool → Quick Launch | 🟡 | Pool-load is UI; the launch-with-proxies result is already covered by `proxy-launch`/`proxy-health` |
| 0.2.1 Cell renders at own width | 🟢 | `emulation.spec.ts` (baseline cellWidth < 1440) |
| 0.2.2 Viewport 1440 scales layout | 🟢 | `emulation.spec.ts` (innerWidth === 1440) |
| 0.2.3 Auto returns to cell width | 🟢 | `emulation.spec.ts` |
| 0.2.4 Custom width persists restart | 🟡 | localStorage + restart persistence (apply path is automated) |
| 0.2.5 Resize recomputes scale, no clipping | ⚪ | Perceptual layout judgment |
| 0.3.1 Location picker shows selection | 🟡 | UI picker chrome |
| 0.3.2 geolocation reports city | 🟢 | `location.spec.ts` |
| 0.3.3 Accept-Language reflects locale | 🟢 | `location.spec.ts` |
| 0.3.4 IP geo follows proxy region | 🟡 | Needs a live regional proxy (real exit-IP geo) |
| 0.3.5 Location persists restart | 🟡 | localStorage + restart |

## Section 1 — Phase 1

| Case | Disp | Spec / reason |
|---|---|---|
| 1.1.1 Mix good+bad → ✓/✗ reasons | 🟢 | `proxy-health.spec.ts` (ok / auth / timeout / invalid) |
| 1.1.2 Large batch, bounded waves | 🟢 | `proxy-health.spec.ts` (12-line batch returns, no hang) |
| 1.1.3 Relaunch dead proxies (only dead) | 🟡 | UI button + dead-state timing; dead categorisation itself is mocked in `proxy-health` |
| 1.1.4 Invalid line flagged, no crash | 🟢 | `proxy-health.spec.ts` |
| 1.2.1 Cell viewport preset, others unchanged | 🟢 | `emulation.spec.ts` (per-cell override) |
| 1.2.2 Cell viewport → Inherit | 🟡 | Inherit/clear-back path not isolated (override path automated) |
| 1.2.3 Cell zoom 150% | ⚪ | Zoom factor not cleanly observable via CDP |
| 1.2.4 Overrides reset on restart (expected) | 🟡 | Restart-scoped behavior |
| 1.3.1 Inactive cells ≈8fps | ⚪ | Perceptual frame-rate, not observable via CDP |
| 1.3.2 Full rate follows hovered cell | ⚪ | Perceptual frame-rate |
| 1.3.3 Solo → soloed is active | ⚪ | Perceptual frame-rate |
| 1.3.4 Throttle toggle persists restart | 🟡 | Setting persistence across restart (effect is perceptual) |
| 1.4.1 SOCKS5 connects, exit IP | 🟡 | Real SOCKS5 (remote-DNS / no-leak) — manual pass |
| 1.4.2 HTTPS proxy connects | 🟡 | Real TLS-to-proxy; the mock proxy is plain HTTP/CONNECT |
| 1.4.3 Plain host:port (HTTP back-compat) | 🟢 | `proxy-launch` / `proxy-health` use bare `host:port` |
| 1.4.4 Test honors scheme | 🟡 | Scheme *routing* needs real SOCKS5/HTTPS; bare-scheme parse is unit-tested |

## Section 2 — Phase 2

| Case | Disp | Spec / reason |
|---|---|---|
| 2.1.1 Save workspace, no dialog | 🟡 | Named-list lives in localStorage/WorkspacesMenu UI; snapshot mechanism is covered |
| 2.1.2 Reopen returns arrangement (parked) | 🟢 | `session.spec.ts` (snapshot→restore round-trips layout + per-slot proxy/URL, parked) |
| 2.1.3 Save same name overwrites | 🟡 | localStorage workspace-list semantics |
| 2.1.4 Named list persists restart | 🟡 | localStorage + restart |
| 2.2.1 Setting exists, off by default | 🟡 | Settings UI. ⚠️ **Stale plan:** README + code default is `restoreOnStartup: true`; plan says "off" (see Discrepancy 1) |
| 2.2.2 ON → restored cells come back parked / dormant | 🟢❌ | `auto-restore.spec.ts` asserts the **documented parked** behavior, marked `test.fail()` — current code relaunches **live** (probable regression, see Discrepancy 2) |
| 2.2.3 OFF → starts empty | 🟢 | `auto-restore.spec.ts` |
| 2.2.4 Toggle persists restart | 🟡 | Setting persistence across restart |

## Section M — Mirror / Co-pilot

| Case | Disp | Spec / reason |
|---|---|---|
| M.1.1 <2 cells → toggle disabled | 🟢 | `mirror.spec.ts` (entry guard) |
| M.1.2 ≥2 → mode on, leader/followers | 🟢 | `mirror.spec.ts` (mode entry; ring/pill visuals are manual) |
| M.1.3 Lead button promotes a follower | 🟡 | "Lead" button is UI; leader selection via IPC is exercised in setup |
| M.1.4 Click follower page → promote | 🟡 | Promote-on-press through the input-lock — manual |
| M.1.5 Toggle again → exit | 🟢 | Mode-off mechanism covered (auto-exit); the toolbar toggle itself is manual |
| M.2.1 Ghost glides in followers | 🟢 | `mirror.spec.ts` (ghost appears on leader move) |
| M.2.2 Judge the feel | ⚪ | Perceptual |
| M.2.3 Relative position across sizes | 🟡 | Perceptual relative tracking |
| M.2.4 Cursor out → ghosts fade | 🟢 | `mirror.spec.ts` (ghost fades on leave) |
| M.3.1 Followers scroll in sync | 🟢 | `mirror.spec.ts` (scroll follows) |
| M.3.2 Relative scroll across content | 🟡 | Perceptual relative tracking |
| M.3.3 Wheel on follower blocked | 🟡 | Input-lock; wheel-block hard to assert reliably |
| M.3.4 Switch leader mid-scroll | 🟡 | Re-sync timing — manual |
| M.4.1 Same element clicked in followers | 🟢 | `mirror.spec.ts` (follower handler fires) |
| M.4.2 Trusted click on synthetic-ignoring site | 🟢 | `mirror.spec.ts` proves trusted `sendInputEvent` fires the real handler |
| M.4.3 Element only on some cells skips | 🟢 | `mirror.spec.ts` (missing element no-ops) |
| M.4.4 Click a link navigates, re-arms | 🟡 | Navigation + agent re-arm — manual (nav broadcast is automated separately) |
| M.5.1 Typing mirrors into follower field | 🟢 | `mirror.spec.ts` |
| M.5.2 Backspace / arrows mirror | 🟡 | Edit-key mirroring not isolated |
| M.5.3 Enter submits form in all cells | 🟡 | Form submit — manual |
| M.5.4 Paste / IME (known limit) | 🟡 | Known non-mirrored path — manual confirm it doesn't break leader |
| M.6.1 Back/forward to every cell | 🟢 | `mirror.spec.ts` (nav broadcast: back) |
| M.6.2 Reload All survives mirror | 🟡 | Reload + mode survival — manual |
| M.7.1 Idle CPU settles | ⚪ | Resource/perceptual |
| M.7.2 Many cells still glide | ⚪ | Perceptual |
| M.7.3 Throttling pauses in mirror | 🟡 | State pauses throttle; the effect is perceptual |
| M.7.4 Close to 1 cell → auto-exit | 🟢 | `mirror.spec.ts` |
| M.8.1 iframe / shadow-DOM skip, no crash | 🟡 | Needs an iframe/shadow page; the no-crash no-op is partially covered by M.4.3 |
| M.8.2 Wildly different content no-ops | 🟢 | `mirror.spec.ts` (missing element no-op) |

## Cross-cutting / regression

| Case | Disp | Spec / reason |
|---|---|---|
| X.1 Settings persistence across restart | 🟡 | Restart persistence (auto-restore proves snapshot persistence) |
| X.2 Scale 20–30 cells, no runaway CPU/RAM | ⚪ | Resource/perceptual |
| X.3 Mirror × emulation | 🟡 | Combinatorial visual — manual |
| X.4 Mirror × throttle (entering pauses) | 🟡 | State pauses; effect is perceptual |
| X.5 Parked tray shrink → park → remount | 🟢 | `parked.spec.ts` |
| X.6 DevTools opens on a cell | 🟡 | OS-level detached window |
| X.7 Window min/max/close/fullscreen | 🟡 | OS-level window controls |

## Already-covered Track-A specs (not from QA_PLAN, kept)

| Behavior | Spec |
|---|---|
| Both proxy formats parse; malformed skips; Apply All count | `proxy-launch.spec.ts` |
| Per-cell assigned URL + exit IP **through the proxy** | `proxy-launch.spec.ts` |
| Edit proxy + Enter relaunches only that cell | `cell-edit.spec.ts` |
| Edit URL + Enter navigates the live cell | `cell-edit.spec.ts` |
| Advanced-table URL column populates after batch launch | `url-column.spec.ts` |

## Discrepancies surfaced — flagged, app not changed

1. **2.2.1 — stale plan (no action).** QA_PLAN says auto-restore is "off by
   default", but both the README ("**On by default** so an accidental close is
   recoverable", README §"Restore last session on startup") and the code
   (`DEFAULT_APP_SETTINGS.restoreOnStartup = true`, `src/shared/constants.ts`)
   say **on**. README and code agree → the QA plan text is stale.

2. **2.2.2 — probable regression (needs product decision).** The README is
   explicit and reasoned: with the setting on, restored cells come back
   **"parked / dormant — nothing auto-navigates or spends proxy bandwidth until
   you relaunch them"** (README §"Restore last session on startup", lines
   384–385), and QA-2.2.2 agrees ("returns **parked**; nothing auto-navigates").
   The current M19 implementation relaunches the last grid **live** (renderer-
   driven; commit "auto-restore relaunches the last grid LIVE"), which contradicts
   both docs and defeats the stated no-auto-bandwidth rationale — so this reads as
   a **regression**, not stale docs. `auto-restore.spec.ts` now asserts the
   **documented parked** behavior and is marked `test.fail()`: the suite stays
   green, the assertion stays correct, and it auto-flags (as an unexpected pass) if
   the behavior is ever restored. App code untouched pending a product decision on
   live-vs-parked.
