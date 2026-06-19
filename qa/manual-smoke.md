# Manual smoke pass

The cases from [QA_PLAN.md](../QA_PLAN.md) that the offline mock harness can't
faithfully cover. Grouped by what they need. Keep each short; run before a release
or after touching the relevant area. Severity for fails: 🔴 blocker · 🟠 should-fix
· 🟡 polish.

## A. Real-proxy pass 🌐

Needs **2–3 working proxies**, ideally different regions and at least one
**SOCKS5**. These verify the things a mock proxy can't model: real remote-DNS / no
WebRTC leak, real TLS-to-proxy, and real exit-IP geolocation by region.

| # | Case | Steps | Expected |
|---|---|---|---|
| 1 | SOCKS5 routing (QA-1.4.1) | Launch a cell with `socks5://user:pass@host:port` | Connects; exit IP verifies; DNS resolves remotely (no leak) |
| 2 | HTTPS proxy (QA-1.4.2) | Launch with `https://host:port` | Connects via the TLS proxy |
| 3 | Scheme-aware Test (QA-1.4.4) | Run **Proxies ▾ → Test** on scheme-prefixed lines | Test honors each scheme |
| 4 | IP geo follows proxy (QA-0.3.4) | Set a Location override, open a geo/IP page | IP-based geo = proxy exit region, **not** the spoofed city |
| 5 | Relaunch dead proxies (QA-1.1.3) | Launch incl. a dead proxy → **Reload/Relaunch ▾ → Relaunch dead** | Only the unreachable cells relaunch |
| 6 | Pool → Quick Launch (QA-0.1.6) | Load a saved pool, Quick Launch | Cells launch with those proxies |

> The mock harness already covers proxy **categorisation** (ok / auth / timeout /
> invalid) and **routing of plain `host:port`** — see `proxy-health.spec.ts` and
> `proxy-launch.spec.ts`. This pass is only the genuinely-live parts.

## B. Perceptual pass (feel / smoothness / resource)

Automation verifies the *mechanism*; a human judges the *feel*.

| # | Case | Expected |
|---|---|---|
| 1 | Cursor glide (QA-M.2.2) | Smooth, not janky/laggy (`tauMs: 20`) |
| 2 | Relative cursor/scroll across sizes (QA-M.2.3, M.3.2) | Ghost / scroll tracks the same relative position per cell |
| 3 | Mirror at many cells (QA-M.7.2) | Still glides acceptably; note where it strains |
| 4 | Idle CPU in mirror (QA-M.7.1) | CPU settles when nothing moves |
| 5 | Throttle inactive cells (QA-1.3.1–1.3.3) | Non-active cells visibly slow (~8fps); active stays 60fps |
| 6 | Throttle pauses in mirror (QA-M.7.3, X.4) | Followers stay smooth with throttle ON |
| 7 | Scale 20–30 cells (X.2) | General stability, no runaway CPU/RAM |
| 8 | Viewport resize scaling (QA-0.2.5) | Scale recomputes, no clipping |

## C. OS-level / native-dialog pass

Outside the renderer DOM, so not driven headlessly.

| # | Case | Expected |
|---|---|---|
| 1 | DevTools on a cell (X.6) | Opens; mirror (no CDP) doesn't conflict |
| 2 | Window controls (X.7) | Min / max / close / fullscreen behave |
| 3 | Pool export/import file (QA-0.1.4, 0.1.5) | Native save/open dialogs round-trip a `.txt`/`.csv` pool |
| 4 | Wheel-lock on follower (QA-M.3.3) | Direct wheel on a follower is blocked; only mirrored scroll moves it |
| 5 | Click-to-promote follower (QA-M.1.4) | Pressing a follower's page promotes it to leader (doesn't interact) |

## D. Restart-persistence pass

The settings/state that should survive a real quit + relaunch. (Auto-restore of
the *grid* is automated in `auto-restore.spec.ts`; these are the remaining prefs.)

| # | Case | Expected |
|---|---|---|
| 1 | Viewport width (QA-0.2.4) | Persists |
| 2 | Location (QA-0.3.5) | Persists |
| 3 | Throttle toggle (QA-1.3.4) | Persists |
| 4 | Saved pools / named workspaces (QA-0.1.3, 2.1.4) | Persist (localStorage) |
| 5 | Auto-restore toggle (QA-2.2.4) | Remembered |

## Cross-combos (visual)

| # | Case | Expected |
|---|---|---|
| 1 | Mirror × emulation (X.3) | Mirror works with viewport/zoom/mobile active |
| 2 | Mirror nav: Reload All survives (QA-M.6.2) | All reload; mirror mode survives |
| 3 | Edit mirroring: backspace/arrows/Enter (QA-M.5.2, M.5.3) | Edits + submit mirror correctly |
| 4 | iframe / shadow-DOM click (QA-M.8.1) | Followers skip gracefully, no crash |
