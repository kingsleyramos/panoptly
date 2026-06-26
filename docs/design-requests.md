# Panoptly — Design Requests (designer to-do)

A **running queue of specific design work the app needs but doesn't have yet** —
surfaces, controls, or states that come up during the build and need the designer
to draw them before (or as) engineering builds them. When an engineer hits a
"this has no design" moment, they add an entry here; the designer picks items up.

This is the lightweight **intake queue for new asks**. It is intentionally NOT
the big one-time brief — for that, and for the full feature inventory / open
product decisions, see the related docs below.

**Related docs (context):**
- [`design-gap-review.md`](design-gap-review.md) — the comprehensive **Designer Brief**:
  full feature inventory, coverage gaps, missing screens, and open product
  decisions. The large standing backlog lives there; *this* doc is for new,
  specific requests that surface afterward.
- [`design-fidelity-audit.md`](design-fidelity-audit.md) — engineering's
  prototype-vs-implementation audit + the owner's resolved capability decisions.
- [`design/`](design/) — the delivered design bundle (tokens, components,
  `ui_kits/workspace/*.html`, `engineering-handoff.md`, `interaction-map.md`).

**Status key:** `Requested` (needs design) · `In design` · `Designed` (ready to
build) · `Deferred` · `Built`.

**How to use:** append new requests at the bottom with the next `DR-N` id. When a
request is designed, flip its status and link the design file under `design/`.

---

## Requests

### DR-1 · Verify proxies before launch (Import sheet)
- **Status:** `Requested` — build deferred by owner (2026-06-23)
- **Surface:** the "Launch from list" Import sheet (`ImportSheet.tsx`).
- **What's needed:** a design for a **"Verify / Test proxies"** control in the
  Import sheet — the button itself, plus how per-row results render (pass/fail,
  real GEO, exit IP, latency, failure reason) in the preview table, and the
  loading / all-clear / some-dead states.
- **Why it matters:** lets the operator catch dead or misconfigured proxies
  **before** committing to launch, and fills the preview's **GEO** column with
  the real location (today GEO shows "—" until after a cell launches).
- **Notes for the designer:** the capability already exists end-to-end — no
  engineering blocker. `window.panoptly.testProxies(lines)` returns per line
  `{ ok, ip, geo, latencyMs, error }` (geo = city/region/country fetched through
  the proxy; bounded 5-concurrent). The Inspector's existing verification
  treatment ("trust checklist" + Re-test + exit IP/geo/latency) is a good
  reference for result styling. Decide: button placement (footer vs the grid-mode
  controls row), how a dead row reads, and whether "Launch N cells" should
  skip/park dead rows after a verify.
- **Context:** owner requested then deferred; `design-fidelity-audit.md`
  capability decision #7.

### DR-2 · "Same URL across all cells" broadcast — where does it live?
- **Status:** `Requested` (open decision)
- **Surface:** toolbar / launch entry points.
- **What's needed:** a home for the **"broadcast one URL to every cell at once"**
  action for a *returning* user. After the launch restructure, the toolbar
  `Launch ▾` opens the Import sheet (one line per cell) and the only
  "Same URL · all cells" entry point is the first-run onboarding card — so a
  returning user has no quick broadcast.
- **Options to consider:** a small affordance inside the Import sheet; the
  toolbar search/URL bar; a Launch-menu item; or drop it (per-cell only).
- **Context:** flagged during `design-refresh/07c-launch-import-restructure`;
  `design-fidelity-audit.md` capability decision #6.

### DR-3 · Refresh the F1 user-guide content for the redesigned UI
- **Status:** `Done` — guide rewritten to match the redesigned UI (flat toolbar +
  Launch→Import sheet, left WORKSPACE rail, Grid/Split/Table views, right inspector,
  current cell chrome, manual parking, verified keyboard shortcuts). The stale Menu
  Bar / Quick Launch / Config Panel sections are gone; inline icons now come from the
  central registry so they match the real chrome.
- **Surface:** the F1 user guide (`HelpDialog.tsx`).
- **What's needed:** the guide's *copy* predates the design refresh and still
  describes UI that no longer exists — a **Menu Bar** (File/Cells/Layout), a
  **"Quick Launch" field**, **Rows/Cols** toolbar spinners, and the **Config
  panel**. It needs a rewrite to match the current app: the **Launch ▾ → Import
  sheet** flow, the **flat toolbar** (no menu bar), **grid presets + Custom…**,
  the **Table view + Columns ▾**, the **right inspector**, the **left rail**
  (workspace/pools/parked/credential-store), and **Mirror**. The keyboard
  shortcuts also need re-verifying against what actually survived the redesign.
- **Why:** the F1 overlay's skin was migrated off Fluent (`07f`) but the content
  is now misleading. Several still-accurate sections (Mirror, Proxy Formats,
  Verification, Parked) can stay; ~3 (Quick Start, Menu Bar, Config Panel) are
  stale.
- **Context:** flagged during the `design-refresh/07f-help-overlay` skin
  migration. Needs owner input on which shortcuts/flows are current.

### DR-4 · SegmentedControl active-segment treatment (design self-contradiction)
- **Status:** `Requested` (open decision) — surfaced during Stage 8.5 fidelity audit.
- **Surface:** the `SegmentedControl` primitive (Grid/Table, theme Dark/Light,
  density, session, retries).
- **What's needed:** the canonical active-segment style. The design bundle
  contradicts itself: `readme.md` (Interaction States) says active/selected =
  **accent-soft fill + accent border + accent text**, but
  `components/core/SegmentedControl.jsx` uses a **solid accent fill with white
  text**. The app currently renders the solid fill (`--accent-strong` + white).
- **Why it matters:** the segmented control is everywhere in the chrome; the two
  treatments read very differently (loud solid pill vs quiet tinted pill).
- **Decision needed:** which is canonical for the segmented control specifically?
  Until resolved, the app keeps its current solid fill.

### DR-5 · Modal / dialog backdrop — blur or no blur (design self-contradiction)
- **Status:** `Requested` (open decision) — Stage 8.5 audit.
- **Surface:** every `Dialog`/`Modal`.
- **What's needed:** confirm the backdrop treatment. `readme.md` (Transparency /
  Blur) states **"No backdrop-filter blur anywhere,"** but
  `components/overlays/Modal.prompt.md` specifies a **3px blur**. The app
  currently applies a 2px blur.
- **Decision needed:** blur (and at what radius) or a plain dim scrim? Until
  resolved the app keeps a light blur.

### DR-6 · Cell status signal — status-tinted border vs the kept 3px left bar
- **Status:** `Requested` (open decision) — Stage 8.5 audit.
- **Surface:** grid `CellCard` / cell chrome.
- **What's needed:** how to carry per-cell status visually. The design carries
  status on the **cell's 1.5px border** (the border tints to the status colour;
  accent when selected). The app instead renders a **neutral 1px border + a 3px
  left-edge status bar** — the left bar was an explicitly *kept* complementary
  signal from the redesign plan, and is **not** in the reference design.
- **Decision needed:** keep the left bar only, adopt the design's status-tinted
  border too (bar + tinted border), or move fully to the tinted border and drop
  the bar? (Engineering can do any of these; this is a visual-language call.)

### DR-7 · App capabilities not represented in the reference design
- **Status:** `Requested` (needs design) — Stage 8.5 audit. These are real,
  shipping app features the redesign bundle never drew, so they currently use
  ad-hoc styling. The designer should decide whether to formalize, relocate, or
  restyle each (or confirm the current treatment is fine).
- **Surfaces & items:**
  - **Bottom status bar:** the design's status bar shows only the memory
    Governor, but the app also surfaces a **"Relaunch N failed"** action, a
    **Fail-closed / Fail-open** indicator, a **WebRTC-guard** label, and a live
    **CPU · RAM** stat. No design for these.
  - **Scope / view bar:** the app shows a live **CPU · RAM** stat here too (not in
    the design's scope bar).
  - **Left rail workspace card:** the app has an inline **"Save current as…"**
    workspace-save flow; the design card shows only name + "Saved N min ago" + ▾.
  - **Inspector header:** the app has a **Close** action where the design shows
    **⏸ Park** (the app currently lacks a Park button in the inspector header).
  - **Empty grid slot:** the app shows a **"＋ Launch"** affordance; the design
    shows an **"idle · no session / click to launch"** idle treatment instead.
  - **Session badge:** the app uses **PERSIST / FRESH** text labels; the design
    uses the **⚷ (persistent) / ◌ (ephemeral)** glyphs. (Confirm whether the
    text override is the intended, more-legible choice.)
- **Note:** the app's broad use of **lucide-react icons** in place of the design's
  Unicode glyphs (↻ ⤢ ⏸ ✕ …) is treated as an intentional, sanctioned production
  choice and is *not* listed as a request.

### DR-8 · Cell loading state — production treatment (real browser, no % data)
- **Status:** `Requested` (open decision) — Stage 8.5d audit.
- **Surface:** grid `CellCard` while a cell is navigating/loading.
- **What's needed:** the production loading treatment. The reference shows a
  **full-cover loading panel** (centered spinner + shimmer bar + "loading · N%")
  because the prototype has no real browser. In the app, each cell IS a real
  Chromium view that **renders the page progressively** underneath, and a
  full-cover overlay would hide that. Also there is **no load-progress percentage
  available** (the nav state is a boolean `isLoading`, not a number), so "N%"
  can't be shown truthfully.
- **Options:** (a) a thin, non-covering **top progress/shimmer bar** across the
  cell's top edge (browser-style, lets the page show through) — recommended;
  (b) the full-cover overlay only for the brief pre-first-paint window; (c) rely
  on the pulsing amber status dot alone (current behaviour). The status dot
  already pulses amber while loading.
- **Context:** today the cell shows no body-level loading affordance beyond the
  dot. Engineering can build (a) quickly once confirmed.

### DR-9 · Live search dropdown — native-view constraints (results overlay + live grid)
- **Status:** `Implemented (partial) + open decision` — Stage 8.6.
- **Surface:** toolbar "Filter cells…" → live search dropdown.
- **Built:** focus opens the dropdown; empty query shows **SEARCH ACROSS** field
  chips (nickname / status / country / exit IP / proxy host) + a **TRY** row of
  one-tap example chips that pre-fill the query; footer **KeyHint**s (`↵ filter
  grid`, `esc clear`); Esc clears + closes, Enter applies + closes.
- **Two architecture divergences from the reference (both from native cell views
  painting *over* the DOM):**
  1. **Dropdown hides the grid while open.** The reference overlays the dropdown
     on a live, still-visible grid. Our grid cells are native `WebContentsView`s
     that render on top of any DOM, so — like every other toolbar popover — we
     **detach the cells while the panel is open** and reveal the filtered grid
     when it closes (so "↵ filters the grid" reads as apply-then-view). Confirm
     this is acceptable, or we explore a non-covering panel that clears the grid
     region.
  2. **"With query" result rows are deferred.** The reference's in-dropdown
     result list (status dot + highlighted nickname + scope tag + "+N more") and
     the no-match **EmptyState** need per-cell data threaded into the toolbar
     (it currently only has aggregate counts). Deferred as a clean follow-up;
     today the with-query state shows a one-line "filtering live, press ↵" note.

### DR-10 · Inspector IDENTITY — per-cell overrides (scope split)
- **Status:** `Implemented (partial)` — Stage 8.7.
- **Surface:** Inspector › IDENTITY & EMULATION.
- **Built:** **Device**, **Viewport**, and **Zoom** are now interactive per-cell
  controls (dropdowns) with a **◆ marker** when the cell overrides the global default,
  on the `SET_CELL_OVERRIDE` backend (`cellOverrides` map, extended with `device`).
  Device offers Inherit / Desktop / Mobile (per-cell UA + device metrics; the cell
  footer DSK/MOB badge follows it); Viewport offers Inherit / Auto / presets; Zoom
  offers 50–150% (100% resets).
- **Deferred (needs new backend):** per-cell **Location** (geo) and **Block images**
  overrides. These live in **session-scoped `webRequest` handlers reading globals**, so
  making them per-cell means threading a session→slot override lookup into those
  handlers — and they touch the privacy/hardening path, so they want a deliberate
  pass. Until then those two rows stay read-only (showing the global value, no ◆).

### DR-11 · Launch / Import sheet (v2) — decisions + deferrals
- **Status:** `Implemented` with a few engineering decisions to confirm — Stage 8.9.
- **Built to spec:** three line-numbered paste columns (Labels · Proxies · URLs) with
  synced gutters + line counts; grid toolbar (Auto-fit / R×C + `→N×M` chip, Grow-to-fit
  toggle, Park-overflow / Expand-grid policy); automatic pairing (one URL broadcasts,
  many pair by row index); **Verify proxies** per-proxy probe (wired to `testProxies`,
  resolving the GEO country-code + a `live·Nms` / `slow·Nms` / `unreachable` / `timed out`
  / `auth error` status); preview table `# · LABEL · PROXY · URL · TYPE · GEO · STATUS`;
  red pairing-error banner (a proxy row with no URL) **disables Launch**; footer summary
  with status tallies.
- **Engineering decisions (confirm):**
  1. **Slow threshold = 500ms** (`SLOW_PROXY_MS`) — the design shows `live·203ms` and
     `slow·980ms` but no cutoff. Confirm the value.
  2. **Invalid-proxy rows DO launch, as dead cells** (owner decision, 2026-06-24). The
     button counts them (matching the mock's "Launch 8 cells"); main routes a specified-
     but-unparseable proxy through the B1 dead-loopback, so the cell shows as **dead** for
     the user to fix. This is fail-closed **by default** — the opt-in DANGER "Allow direct
     fallback" setting only lets a *valid proxy that fails at connection time* redirect to
     direct; an *unparseable* proxy fails closed via B1 regardless of that setting. Only
     `no-url` rows are excluded (they hard-block Launch via the pairing-error banner).
  3. **`duplicate` rows still launch** (same proxy+URL twice) — flagged in STATUS only.
- **Deferred (polish / backend):** column- and row-**resize drag** (handles render but
  aren't draggable yet); **per-row inline edit**; and **Label → cell nickname**
  propagation (no per-cell nickname IPC yet — labels show in the preview but the launched
  cell still nicks from the proxy label / hostname).

### DR-12 · Split view — decisions + deferrals
- **Status:** `Implemented` to spec (§6.5b + split-view.html) — Stage 8.9.
- **Built to spec:** the view-bar is now a 3-way **Grid / Split / Table** segmented
  control; **Split** renders the table pane over the live cell grid, divided by an 8px
  draggable horizontal divider (row-resize cursor, centered grab-handle). Dragging (or the
  divider's arrow/Page/Home/End keys) sets `splitRatio`, **clamped 0.15–0.85, default 0.5**,
  persisted. Both panes share the rail, inspector, and status bar; the scope bar keeps its
  grid-oriented controls (presets, sort, filter, label) since the grid is visible; picking
  **Grid** re-opens the inspector. Reuses the existing `panelHeight` inset machinery — the
  table-pane height becomes the inset, so the native grid auto-confines below it with **no
  new main-process channel** and **cells are never hidden** (unlike Table).
- **Engineering decisions (confirm):**
  1. **Plain segment labels** `Grid` / `Split` / `Table` — the mock prefixes glyphs
     (`⊞` / `◫` / `☰`), but the shipped view-bar dropped those glyphs in the earlier
     stages (the 2-way control was already plain text), so Split follows that established
     pattern. Say the word and I add the glyphs (one-line change; regenerates baselines).
  2. **Select mode + Columns control stay single-view:** Select is **grid-only**, the
     Columns popover is **table-only** — neither appears in Split, matching the split-view
     mock's grid-focused scope bar. (Entering Split exits Select.)
  3. **Divider grab-band = 10px** (`GRID_DRAG_HANDLE_HEIGHT`), the existing reserved
     grid-top band, vs the mock's 8px bar — kept at 10 so the clickable band exactly
     matches the layout offset (no shared-constant change). The visible grip is 38×3px.
- **Deferred:** the **⛶ grid-sizing & scroll menu** (Fit / Horizontal / Vertical / Free)
  shown in grid+split — still Tier 4 per the agreed risk order. The Split **visual baseline**
  is captured on an *empty* grid for determinism (no live CPU/RAM in the table columns); a
  live-data split baseline would need those columns frozen.

### DR-13 · Selectable accent — picker UI (deferred)
- **Status:** `Deferred` (owner decision, 2026-06-24) — ship **Cyan** only for now.
- **Context:** `accent` is in the app-state model (engineering-handoff §App state) and all
  four hues (Cyan `#3b9bff` / Violet `#8b80ff` / Green `#2fbf6b` / Amber `#f0a52a`) are
  tokenized (`--color-accent-{cyan,violet,green,amber}`, added in the v2 token refresh). The
  switching mechanism is specified (re-point `--color-accent`, recompute the soft/line/border
  alpha fills from the active hue).
- **Why deferred:** no workspace mockup shows a **picker control** — only Dark/Light has one
  (toolbar). Placement (Settings vs toolbar vs menu) is an unspecified design decision, so per
  "don't invent design" we ship the default Cyan and leave the hues tokenized for a later pass.
- **When revisited:** decide picker placement, then wire active-hue switch + persistence
  (`accent` setting) + alpha recompute. Tokens are already in place.

### DR-14 · Table view — column updates (v2)
- **Status:** `Implemented` (Geo/City split + Request-result) with one open question — Stage 8.9.
- **Built to spec (§6.5 + split-view table mock):**
  - **Geo / City split** — the single "Location" column became two: **Geo** (2-letter
    country code, mono) and **City**, from the proxy-verified `countryCode` / `city`.
  - **Request-result** — new column after Status showing the live page's main-frame HTTP
    status (green 2xx / amber otherwise), plumbed from `did-navigate`'s `httpResponseCode`
    through `CellNavStatePayload.httpStatus`. "—" while loading / not live.
- **Open question (didn't guess):** §6.5's column order is Status · Result · Nickname · Proxy ·
  Type · Exit IP · Geo · City · Latency · **CPU · RAM · URL** · Actions, and lists **no
  "Proxy status" column**. The live table currently keeps a **Proxy status** column (proxy
  verification: VERIFIED / DOWN / CHECKING / DIRECT) after Latency, and orders **URL before
  RAM/CPU**. Two small calls for you: (a) keep the Proxy-status column (useful, design just
  omits it) or fold it into Status? (b) reorder to CPU·RAM·URL per the mock? Both are quick
  renderer-only follow-ups once decided — deferred to avoid inventing the column set.

### DR-15 · Resizable rail + inspector (owner request, not in the design)
- **Status:** `Implemented` (owner request, 2026-06-24) — Stage 8.9 QA.
- **Context:** the design fixes the side panels (`readme.md`: "left rail 212px, right
  inspector 304px") and documents only the **split divider** as draggable — interaction-map
  §5/§8 describe rail/inspector *collapse* (to a 26px strip), not *resize*. The owner asked
  for both panels to be drag-resizable, so this is an owner product call layered on top.
- **Engineering choices (need designer sign-off):**
  1. **Clamp band:** rail `168–340px` (default 212), inspector `248–440px` (default 304).
  2. **Handle:** a 7px hit strip at each panel's inner edge, **transparent at rest** with an
     `--accent-line` hairline on hover/focus (so it never alters the chrome at rest and keeps
     the visual baselines unchanged). Grab area stays within the panel, clear of the native
     cell views. Keyboard: `role="separator"`, arrows ±8px, Home/End to the clamp ends.
  3. **Persistence:** `panoptly.railWidth` / `panoptly.inspectorWidth` in localStorage; the
     native-view side insets follow the live width.
- **Open question:** the designer may want a specific handle treatment (visible groove? wider
  band? a different clamp range). Easy to retune — it's all in `uiState` + `app.module.css`.

### DR-16 · Settings modal — restructure + control gaps
- **Status:** `Implemented (with deviations)` — Stage 8.9 QA.
- **Built to settings.html:** the 4-tab dialog became a **single scrollable column**
  of six labelled sections (DEFAULTS / LAUNCH / PRIVACY / CRASH RECOVERY / MEMORY GOVERNOR /
  VERIFICATION ENDPOINT) at **720px**; session mode and max-retries are **segmented**
  controls; concurrency, inter-launch delay, and the memory governor are **sliders** with a
  value readout; "Allow direct fallback" carries a red **DANGER** pill.
- **Now built (owner greenlit, 2026-06-24):**
  1. **Cell density (Compact / Cozy / Roomy)** — a real setting (`cellDensity`) that scales the
     cell chrome (header/footer heights + fonts) AND the Table view (row height + fonts) via
     `shared/density.ts`. `cozy` == the previous look, so the default is unchanged; main reads
     it for the native-view bounds. Settings → Defaults segmented.
  2. **Proxy enforcement warnings** — a real setting (`proxyEnforcementWarn`, off by default).
     When ON, a configured-but-direct (leaking) cell goes loud red (⚠ DIRECT + red cell ring +
     header/footer tint); when OFF it's a quiet amber label (matches the mock — softens the
     previous always-red leak warning, per the owner's call).
- **Deviations to preserve function (the mock omits these, the app needs them):** the dialog
  keeps **Retry delay** (under Crash recovery) and **System memory cap %** + **RAM warning**
  (under Memory governor) as sub-options — they're wired to real governor behaviour; removing
  them would silently drop functionality. Trim later if the owner wants the mock's exact set.
- **Wording:** now uses the design's **"Ephemeral"** (was "Fresh") in the Settings modal AND the
  cell header badge (`EPHEMERAL`), inspector Mode, relaunch menu, and parked tray — app-wide
  consistency, per the owner.
- **Slider ranges:** concurrency 1–16, delay 0–2000ms, max-awake 1–64, RAM budget 0–32 GB —
  bounded for the slider; a previously-saved value above a slider's max is preserved unless the
  user drags it (the readout shows the true value).

### DR-17 · Grid-sizing & scroll menu (⛶) — implemented, with notes
- **Status:** `Implemented` — Stage 8.9 QA (owner greenlit doing it in-sweep).
- **Built to interaction-map §52 / engineering-handoff §133:** a ⛶ control in the scope bar
  (grid + split only) offering **Fit / Horizontal / Vertical / Free**, with **cell width/height
  steppers** that appear in the fixed modes. Fit is the unchanged weight-distributed layout;
  the fixed modes lock a cell dimension and scroll. `computeGridLayout` is the single source of
  truth shared by the renderer (DOM tiles) and main (native bounds); mode + cell size + scroll
  offset persist / sync over IPC.
- **Native-view clipping decision (the hard part):** Electron `WebContentsView`s have **no clip
  rectangle**, so a cell scrolled partly off-screen can't be cropped — it would spill over the
  toolbar/rail. The implementation therefore **hides any cell that isn't fully inside the
  viewport** (renderer tile + native body in lock-step). Trade-off: edge cells pop in/out at
  whole-cell granularity while scrolling rather than clipping smoothly. This is the pragmatic
  choice given the platform constraint; a true partial-clip would need a different view model.
- **Scroll input:** wheel / Shift-wheel (no OS scrollbar, since a native view would paint over
  it); thin position indicators live in the grid's outer padding. Open question for the
  designer: is a draggable scrollbar wanted, or are wheel + indicators enough?
- **Deviation from the spec:** §52 also mentions "drag any cell edge to resize all columns/rows
  together" in fixed modes. That drag affordance is **not** implemented — the cell-size
  **steppers** cover the same goal (set a uniform cell size). Per-gutter `GridResizers` are
  hidden in the fixed modes (they only make sense for the fit layout). Easy follow-up if the
  drag-to-resize-all gesture is specifically wanted.

---

*Next id: DR-18.*
