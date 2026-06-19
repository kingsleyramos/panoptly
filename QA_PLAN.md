# Panoptly QA Plan — Phase 2.9 (feedback gate)

A manual test pass covering everything shipped through **Phase 0, 1, 2, and M**,
to run before starting Phase 3. Work top-to-bottom, mark each case, and jot
anything that feels off in **Notes** — those notes are the Phase 2.9 feedback
round.

## How to run

```
npm run dev
```

- After editing any **preload** file (the mirror cell agent), restart `dev` — it's
  bundled and won't hot-reload.
- Mark each case: **P** pass · **F** fail · **N/A** · and use **Notes** freely.
- Severity for fails: 🔴 blocker · 🟠 should-fix · 🟡 polish.

## Prerequisites

- **Proxy-dependent cases** (marked 🌐) need at least 2–3 working proxies, ideally
  in different regions and at least one **SOCKS5**. Cases without 🌐 work with no
  proxies (launch cells with blank proxy + any URL).
- A couple of test URLs: a normal content page (e.g. `example.com`), something
  scrollable/long, and a page with a **text input + a button** (a search box or a
  login form works well) for click/typing mirror tests.
- For geolocation/timezone checks, a page that reports them (e.g. an IP/geo echo or
  a "what's my location" page).

## Conventions

- **Toolbar** = the top app chrome. **Action cluster** = the icon group on the
  right of row 1 (mobile/desktop/viewport/location/**mirror**/verify/reload/settings).
- **⋯ menu** = a cell's per-cell overflow menu (in its chrome strip).
- **Cell N** = the slot, 1-indexed in the UI.

---

# Section 0 — Phase 0 (pools · viewport · location)

## QA-0.1 — Saved proxy pools (M9) 🌐

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 0.1.1 | Open **Proxies ▾** | Menu shows load / **Save as…** / **Import** / **Export** | | |
| 0.1.2 | Paste several proxy lines (some duplicates), **Save as…** a name | Pool saved; duplicates collapsed to one each | | |
| 0.1.3 | Restart the app, open **Proxies ▾** | The named pool is still there (persisted) | | |
| 0.1.4 | **Export** the pool to `.txt` / `.csv` | File saved; contents match the pool | | |
| 0.1.5 | **Import** a `.txt`/`.csv` of proxies | Lines imported, de-duped | | |
| 0.1.6 | Load a pool, then Quick Launch | Cells launch with those proxies | | |

## QA-0.2 — Viewport emulation & scaling (M12)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 0.2.1 | Launch a cell on a desktop site | Renders at the cell's own width | | |
| 0.2.2 | Toolbar **Viewport** → `1440` | Cell renders the full 1440px desktop layout, scaled down to fit the tile | | |
| 0.2.3 | Viewport → `Auto` | Returns to cell-width rendering | | |
| 0.2.4 | Set a custom width, restart app | Choice persisted across restart | | |
| 0.2.5 | Resize the grid while a viewport width is set | Scale recomputes; layout stays correct, no clipping | | |

## QA-0.3 — Location override (M8) 🌐

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 0.3.1 | Toolbar **Location** (globe) → pick a city | Picker shows the selection | | |
| 0.3.2 | Open a geolocation test page in a cell | `navigator.geolocation` reports the chosen city's lat/lng | | |
| 0.3.3 | Check `Accept-Language` (a header-echo page) | Reflects the city's locale | | |
| 0.3.4 | Confirm IP-based geo still follows the proxy | IP geo = proxy exit region, **not** the spoofed city (expected — browser signal only) | | |
| 0.3.5 | Set a location, restart app | Persisted | | |

---

# Section 1 — Phase 1 (health · per-cell · throttle · schemes)

## QA-1.1 — Pre-launch proxy health testing (M13) 🌐

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 1.1.1 | Paste a mix of good + bad proxies, **Proxies ▾ → Test** | Each line shows ✓ exit-IP · latency or ✗ reason (auth / timeout / unreachable) | | |
| 1.1.2 | Test a large batch | Runs in bounded concurrent waves; UI stays responsive | | |
| 1.1.3 | Launch cells incl. some dead proxies, then **Reload/Relaunch ▾ → Relaunch dead proxies** | Only the unreachable cells relaunch | | |
| 1.1.4 | Test with an invalid line | Flagged as invalid, doesn't crash the run | | |

## QA-1.2 — Per-cell viewport + zoom overrides (M14)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 1.2.1 | Cell **⋯ → Cell viewport…** → a preset | Just that cell re-renders at the preset; others unchanged | | |
| 1.2.2 | Cell **⋯ → Cell viewport… → Inherit** | Cell falls back to the global viewport | | |
| 1.2.3 | Cell **⋯ → Cell zoom…** → 150% | Just that cell zooms; others unchanged | | |
| 1.2.4 | Set overrides, restart app | Overrides reset (session-scoped — **expected**, note if you want persistence) | | |

## QA-1.3 — Throttle inactive cells (M15)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 1.3.1 | Launch several animated/video cells; **View → Throttle inactive cells** ON | Non-hovered cells visibly slow (≈8fps); hovered cell stays smooth (60fps) | | |
| 1.3.2 | Move the mouse between cells | Full frame rate follows the hovered cell | | |
| 1.3.3 | Solo a cell | The soloed cell is the active (full-rate) one | | |
| 1.3.4 | Toggle off; restart | Setting persisted | | |

## QA-1.4 — Proxy schemes SOCKS5 / HTTPS (M16) 🌐

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 1.4.1 | Launch a cell with `socks5://user:pass@host:port` | Connects through SOCKS5; exit IP verifies | | |
| 1.4.2 | Launch with `https://host:port` | Connects via HTTPS proxy | | |
| 1.4.3 | Plain `host:port` (no scheme) | Still works as HTTP (back-compat) | | |
| 1.4.4 | Run **Test** on scheme-prefixed lines | Test honors the scheme | | |

---

# Section 2 — Phase 2 (workspaces · auto-restore)

## QA-2.1 — Named workspaces (M18)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 2.1.1 | Arrange a grid (proxies/URLs/layout), **File → Workspaces → save** under a name | Saved with no file dialog | | |
| 2.1.2 | Change the grid, then reopen the workspace | Original arrangement returns; cells come back **parked** | | |
| 2.1.3 | Save again with the same name | Overwrites that workspace | | |
| 2.1.4 | Restart app, open **File → Workspaces** | Named list persisted (localStorage) | | |

## QA-2.2 — Auto-restore on startup (M19)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| 2.2.1 | **Settings → General** | "Restore last session on startup" exists, **off by default** | | |
| 2.2.2 | Turn it ON, arrange cells, quit, relaunch | Last arrangement returns **parked**; nothing auto-navigates | | |
| 2.2.3 | With it OFF, quit + relaunch | Starts empty (snapshot still written, just not restored) | | |
| 2.2.4 | Toggle persists across restart | Setting remembered | | |

---

# Section M — Phase M (Mirror / Co-pilot mode)

> Set up **3–4 live cells** on the **same page** for these (use "open URL in all").
> 🌐 differences between proxies are fine — content should be largely the same.

## QA-M.1 — Mode entry / leader / followers

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.1.1 | With 0–1 live cells, find the **cursor** button in the action cluster | Disabled (needs ≥ 2) | | |
| M.1.2 | With ≥ 2 live cells, click it | Mode on; one cell = **LEADER** (solid ring + pill), others dashed-ring followers | | |
| M.1.3 | Click **Lead** on a follower | That cell becomes leader; old leader becomes a follower | | |
| M.1.4 | Click into a follower's page area | Promotes it to leader (doesn't interact with the page) | | |
| M.1.5 | Click the cursor button again | Mode exits; rings/pills clear | | |

## QA-M.2 — Cursor mirroring (the headline)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.2.1 | Move the mouse over the leader's page | A ghost cursor **glides** in every follower, in sync | | |
| M.2.2 | Judge the feel | Smooth, not janky or laggy (tuned `tauMs: 20`) — note if it feels off | | |
| M.2.3 | Resize the grid so cells differ in size | Ghost tracks the same **relative** position per cell | | |
| M.2.4 | Move the cursor out of the leader window | Ghosts fade out in followers | | |

## QA-M.3 — Scroll mirroring

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.3.1 | Scroll the leader (wheel) on a long page | Every follower scrolls in sync, eased (glides) | | |
| M.3.2 | Cells with slightly different content length | Each tracks the same **relative** scroll position | | |
| M.3.3 | Try to wheel-scroll a follower directly | Blocked (input-locked) — only mirrored scroll moves it | | |
| M.3.4 | Switch leader mid-scroll | Followers re-sync to the new leader's position | | |

## QA-M.4 — Click mirroring

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.4.1 | Click a button/link on the leader | The **same element** is clicked in every follower (ghost snaps onto it) | | |
| M.4.2 | A site that ignores synthetic clicks | Still responds (trusted `sendInputEvent`) | | |
| M.4.3 | Click an element that exists only on some cells (divergent content) | Cells missing it just **skip** — no error, others act | | |
| M.4.4 | Click a link that navigates | All cells navigate; mirroring keeps working after (agent re-arms) | | |

## QA-M.5 — Typing mirroring

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.5.1 | Click a text field on the leader (mirrors focus), type | Same text appears in the matching field of every follower | | |
| M.5.2 | Use Backspace / arrows | Edits mirror correctly | | |
| M.5.3 | Press Enter in a search/login form | Submits in all cells | | |
| M.5.4 | (Known limit) Paste / IME composition | Not mirrored yet — confirm it just doesn't break the leader | | |

## QA-M.6 — Nav broadcast

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.6.1 | Toolbar **◀ / ▶** while mirroring | Back/forward applies to every live cell | | |
| M.6.2 | **Reload All** | All cells reload; mirror mode survives | | |

## QA-M.7 — Performance & resource behavior

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.7.1 | Enter mirror mode, then sit idle (no mouse move) | CPU settles — followers suspend their animation loop when nothing moves | | |
| M.7.2 | Mirror with **many** cells (try 12–20+) | Cursor still glides acceptably; note where it starts to strain | | |
| M.7.3 | Confirm throttling pauses in mirror mode | Followers stay smooth even with "Throttle inactive cells" ON | | |
| M.7.4 | Close cells until only 1 remains while mirroring | Mode **auto-exits** | | |

## QA-M.8 — Known limits (confirm they degrade, not crash)

| # | Step | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| M.8.1 | Click something inside an **iframe / shadow-DOM** widget on the leader | Followers skip it gracefully (locator can't cross the boundary) — no crash | | |
| M.8.2 | Mirror over wildly different per-proxy content | No errors; unmatched actions just no-op on differing cells | | |

---

# Cross-cutting / regression

| # | Area | Expected | P/F | Notes |
|---|------|----------|-----|-------|
| X.1 | Settings persistence | All toggles (viewport, location, throttle, restore-on-startup, pools, workspaces) survive restart | | |
| X.2 | Scale | Launch ~20–30 cells; general stability, no runaway CPU/RAM | | |
| X.3 | Mirror × emulation | Mirror mode works with viewport/zoom/mobile emulation active | | |
| X.4 | Mirror × throttle | Entering mirror pauses throttle; exiting restores it | | |
| X.5 | Parked tray | Shrink grid → cells park; remount restores them | | |
| X.6 | DevTools | "Open DevTools" on a cell still works (mirror uses no CDP, shouldn't conflict) | | |
| X.7 | Window controls | Min/max/close/fullscreen all behave | | |

---

# Feedback capture

For each issue, note: **case # · severity (🔴/🟠/🟡) · what happened · expected**.
Anything tagged here feeds the Phase 2.9 changes before Phase 3 (per-cell debugger
infra) begins.

| # | Case | Sev | Observation | Desired |
|---|------|-----|-------------|---------|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
