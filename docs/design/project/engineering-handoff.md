# Panoptly — Engineering Handoff & Functional Specification

> The complete functional reference for building Panoptly from the ground up. Pair this with `readme.md` (design foundations) and the `components/` library (UI primitives). Where this document names a component (e.g. **Modal**, **CellCard**), it refers to the implementation in `components/`.

---

## 1. What Panoptly is

Panoptly is a **desktop control room for running many isolated browser sessions at once**. Each session — called a **cell** — is a real, sandboxed browser instance with its own cookies, storage, fingerprint, and (critically) its own **proxy**, giving it a distinct exit IP and geo-location. Operators use it to monitor and drive dozens of browsers simultaneously from a single grid.

**Who uses it:** automation engineers, QA/geo-testing teams, ad-verification and brand-protection analysts, and anyone who needs many concurrent, network-isolated browser identities.

**The core mental model:**
- A **workspace** is a saved set of cells + their layout + app settings (e.g. `ops-pool-3`).
- A **cell** = one browser + one proxy + one identity (geo, locale, viewport, device).
- Cells live in a **grid** (visual, N×M tiles), a **table** (dense, sortable rows), or a **split** (table over grid).
- A **proxy pool** is a named bucket of proxies you draw from when assigning cells.
- **Parking** a cell sets it aside dormant (config kept, zero memory) without deleting it.

**The central promise — fail-closed isolation:** if a cell's proxy is broken or missing, the cell does **not** silently fall back to the user's real IP. It stays dead until the proxy is fixed, or the user explicitly opts into direct fallback (a flagged DANGER setting). Everything in the UI reinforces this: warning labels, the import note "Broken proxies fail closed", and the security copy throughout.

---

## 2. Vocabulary

| Term | Meaning |
|------|---------|
| **Cell** | One isolated browser session (browser + proxy + identity). The atomic unit. |
| **Slot** | A position in the grid (1-indexed). A cell occupies a slot. |
| **Workspace** | A named, saved configuration of cells + layout + settings. |
| **Pool** | A named group of proxies (e.g. "US Residential · 240"). |
| **Park** | Set a cell aside dormant — config preserved, frees memory. Lives in the rail. |
| **Solo** | Full-screen a single cell into a real browser-chrome view. |
| **Mirror** | Drive one **leader** cell; all **follower** cells replay its navigation. |
| **Emulation** | The device/viewport/geo identity applied to a cell or all cells. |
| **Exit IP** | The public IP a cell's traffic appears to originate from (via its proxy). |
| **Governor** | The memory manager that caps how many cells are "awake" at once. |
| **Direct / leak** | A cell connecting via the real IP (no working proxy). Surfaced as a warning. |

---

## 3. Cell status system

Status is the single most important signal in the product. It drives the cell border color, the status dot, badges, table styling, and the scope-bar counts.

| Status | Color | Dot | Meaning | Recovery |
|--------|-------|-----|---------|----------|
| **Live** | `#33c46b` green | pulsing + glow | Browser running, page loaded | — |
| **Loading** | `#f3a52a` amber | glow | Navigation/resource in progress | shows progress % |
| **Idle** | `#7b8694` gray | no glow | Slot empty, no session | click to launch |
| **Dead** | `#ff5a52` red | glow | Failed to load — proxy error, timeout, refused | Reload button |
| **Crashed** | `#cf5ce8` purple | glow | Browser process died | auto-recovers w/ backoff |
| **Parked** | `#626b78` gray | — | Set aside dormant, zero memory | restore from rail |
| **⚠ Direct** | `#ff5a52` red | pulsing | Proxy invalid, real IP exposed | fail-closed: dead unless opt-in |

Two **session-persistence** sub-states annotate a cell:
- **⚷ Persistent** — cookies + storage survive closing, restored on reopen.
- **◌ Ephemeral** — everything wiped on close; each launch is fresh.

The full reference is shown to users in the **Status Legend** modal (opened from the `?` button in the scope bar).

> **Note — import-preview statuses are a separate set.** The launch sheet's preview table (§7.1) has its own STATUS values, distinct from the cell states above: parse-time `ready` / `invalid` / `duplicate` / `auth error` / `no URL` / `unchecked`, and (after **Verify proxies**) the probe results `live · Nms` / `slow · Nms` / `unreachable` / `timed out`. These describe a *proxy line*, not a running cell.

---

## 4. Security & privacy model

This is product-critical — get it right.

1. **Passwords never touch disk.** Proxy passwords go to the **OS credential store** (Keychain / Credential Manager / Secret Service). They are never written to workspace files or exports. Surfaced everywhere: import footer, onboarding footer, missing-credentials modal, export warnings.
2. **Fail-closed by default.** Broken proxy ⇒ cell stays dead. Never auto-fallback to real IP.
3. **Allow direct fallback** is an explicit, DANGER-flagged toggle (Settings → Privacy). Off by default.
4. **Proxy enforcement warnings** toggle (Settings → Privacy): OFF ⇒ direct connections show a quiet gray label; ON ⇒ loud red `⚠ DIRECT`. Off by default.
5. **Exports surface secret risk.** Including the proxy column or passwords in an export shows a red warning; the export is treated as a secrets file. Excluding passwords shows a green reassurance and prompts re-entry on import.
6. **WebRTC leak guard** (Settings → Privacy) prevents the real IP leaking via WebRTC even behind a proxy.

---

## 5. Information architecture

The app is a single full-window shell (macOS or Windows chrome) with these regions, top to bottom:

```
┌─────────────────────────────────────────────────────────────┐
│ TITLE BAR / TOOLBAR (52px)                                    │  ← launch, search, emul, mirror, settings, theme
├─────────────────────────────────────────────────────────────┤
│ SCOPE BAR (37px)                                              │  ← view toggle, grid size, sort/filter/label, counts
├──────────┬───────────────────────────────────┬──────────────┤
│ LEFT     │                                   │ RIGHT        │
│ RAIL     │   CELL GRID / TABLE / SPLIT        │ INSPECTOR    │
│ (212px)  │   (flexible)                       │ (304px)      │
│          │                                   │              │
├──────────┴───────────────────────────────────┴──────────────┤
│ STATUS BAR (28px, expandable)                                 │  ← memory governor, awake count
└─────────────────────────────────────────────────────────────┘
```

Overlays render on top: modals (z-50), confirmations/onboarding (z-60), solo view (z-48), bulk-action bar (z-47), toasts (z-45).

---

## 6. Region reference — every control and what it does

### 6.1 Title bar / toolbar (52px)

| Element | Type | Action |
|---------|------|--------|
| Traffic lights / window controls | OS chrome | macOS dots (close/min/max) or Windows ─ □ ✕. Driven by `platform` prop (auto/macOS/Windows). |
| Workspace name + blue dot | label | Shows active workspace (`ops-pool-3`); blue dot = unsaved changes. |
| **Launch ▾** | primary **Button** | Opens the **Import / launch-from-list** sheet. |
| **Verify all** | secondary **Button** | Tooltip explains scope. Re-tests every cell's proxy, refreshing exit IPs + verification status; progress toast → summary. |
| **Reload all** | secondary **Button** | Tooltip: reload the current page in every live cell. |
| **Mute all** | ghost **Button** (toggle) | Mutes audio in all live cells, flips to **Unmute all** (amber) with an Undo toast; toggles back on click. Disabled (dim) when there are no live cells. Tooltip names the current action. |
| Search field | **Input** (icon ⌕) | Focus opens the live **search dropdown**. Type to filter; ↵ filters the grid; esc clears. |
| **EMUL** pill | **Pill** | Opens the **emulation popover** (device, viewport, location, scope, Apply). |
| **Mirror** pill | **Pill** | Toggles mirror mode. Dot pulses + accent when active; shows follower count. |
| **⚙** settings | **IconButton** | Opens the **Settings** modal. |
| Dark / Light | segmented tabs | Toggles `theme`. |

#### Live search dropdown (opens on search focus)
- **Empty query:** shows "SEARCH ACROSS" field chips (nickname, status, country, IP, proxy host) and a "TRY" row of example **FilterChip**s that pre-fill the query.
- **With query:** a summary bar (`N matches`), then result rows — each a status dot + highlighted nickname match + sub-line + a scope tag (which field matched). "+N more" if truncated.
- **No match:** an **EmptyState** (⌕, "No cells match", hint, "Clear search").
- **Footer:** **KeyHint**s — `↵ filter grid`, `esc clear`.

### 6.2 Scope bar (37px)

| Element | Type | Action |
|---------|------|--------|
| Grid / Split / Table | **SegmentedControl** | Three view modes: **Grid** (cell tiles), **Table** (dense rows), **Split** (table on top + grid below, draggable horizontal divider). |
| **⬇ Export…** | **Button** | Opens **Export cell data** (grid view) or shares the row with Columns (table view). |
| Grid presets `2×2 4×4 4×6 6×6` | segmented | Resize the grid to a preset. If shrinking would orphan cells, opens the **Grid shrink confirm**. |
| **⛶ `<mode>` ▾** (grid/split) | **Menu** | Grid sizing & scroll: Fit / Horizontal / Vertical / Free. Fixed modes expose width/height steppers and drag-to-resize-all on cell edges. |
| **Custom…** | text trigger | Opens the **Grid picker** modal. |
| **Columns ▾** (table only) | **Button** | Opens the **Column visibility** modal. |
| Sort: `<field>` ▾ | **Dropdown** + **Menu** | Pick sort field (Nickname, Status, Latency, Geo, CPU…). |
| Filter ▾ | **Dropdown** | Opens the filter panel (status chips, geo, exit IP, URL, proxy host). Badge shows active count. |
| Active-filter chip | **Badge** | `⌕ N of M` with an ✕ to clear. |
| Label: `<mode>` ▾ | **Dropdown** + **Menu** | Choose the cell footer label mode (IP + URL, nickname, proxy, latency…). |
| ▤ Select | toggle | Enters **select mode** (checkboxes + bulk-action bar). |
| Status counts | **StatCounter** ×5 | Live / Loading / Idle / Dead / Crashed tallies + "⏸ N parked". |
| **?** | **IconButton** | Opens the **Status legend** modal. |

#### Filter panel (Filter ▾)
Sections: BROWSER STATUS (6 status **FilterChip**s in a grid), GEO/LOCATION (input + chips), EXIT IP (mono input + chips), URL/DOMAIN (input + chips), PROXY HOST (mono input). Header has "✕ Clear all" when any filter is active.

### 6.3 Left rail (212px, collapsible to 26px)

- **Header:** "WORKSPACE" **SectionLabel** + collapse chevron `‹`.
- **Workspace card:** active workspace name + "Saved N min ago" + ▾ (opens **Save/Workspaces** menu).
- **PROXY POOLS:** list of pools (color square + name + count). "+ New pool…" opens the **New pool** modal.
- **PARKED · N:** dormant cells as dashed-border rows (checkbox + nick + geo + restore ↩ + discard ✕). Header has "↩ All" / "✕ All". When any are selected, "↩ Restore N" / "✕ Discard N" buttons appear.
- **CREDENTIAL STORE:** a green status banner ("System credential store available").

### 6.4 Cell grid (default view)

A CSS grid of **CellCard**s (`repeat(cols,1fr) × repeat(rows,1fr)`, 12px gap, 14px padding). Each card:
- **Header:** status dot, nick (mono, editable), role badge (LEADER/SYNC) or leak warning (⚠ real IP), session badge (⚷/◌), action icons (↻ reload, ⤢ solo, mute, ⏸ park, ✕ close).
- **Page area:** live → striped page placeholder + domain + sync-leader/follower indicators; loading → shimmer bar + spinner + "loading · N%"; dead → error overlay (icon, headline, explanation, error code, Reload); crashed → "⚡ CRASHED · auto-recovering · attempt N" + progress; idle → "idle · no session / click to launch".
- **Footer:** geo CC + city + exit IP (click to copy) + device badge, or other label modes; MUTE chip if muted.
- Clicking a card selects it (drives the inspector). A parked banner appears above the grid when cells are parked.

### 6.5 Table view

A dense, horizontally-scrollable table (min-width 900px) with a sticky header. Columns (resizable, toggleable via Columns modal): # / checkbox, Status, Request result, Nickname (inline-editable), Proxy (inline-editable), Type, Exit IP (copy), Geo, City, Latency, CPU (**ProgressMeter**), RAM (**ProgressMeter**), URL (inline-editable), Quick actions (↻ mute ⤢ ⏸ ✕). Rows accent-bar on the left by status; hover-highlight. Empty filtered state uses **EmptyState**.

### 6.5b Split view
The **Split** view mode (`view='split'`) shows the **table pane on top** and the **cell grid below**, separated by an 8px draggable horizontal divider (row-resize cursor, center grab-handle). Dragging sets `splitRatio` (clamped 0.15–0.85; default 0.5). Both panes share the left rail, right inspector, and status bar; the scope bar shows grid-sizing controls because the grid is visible.

### 6.6 Right inspector (304px, collapsible)

Shows the selected cell. Header: SLOT N + status **Badge** + role badge, nick (mono), and a control cluster — ← Back / ↻ Reload ▾ / → Fwd, ⤢ Solo / mute / ⏸ Park, mirror controls (Start mirror / Promote to leader / leader status). The reload ▾ opens an escalation **Menu** (normal / hard / clear cookies / clear all storage). Then collapsible accordion sections (each a SectionLabel header + chevron):

1. **LIVE PAGE** — current URL + page title.
2. **PROXY VERIFICATION** — status block (icon + status + sub), exit IP (copy), geo/latency, and a checklist (**Re-test** action).
3. **PROXY** — type badge + host:port / username / password (show/hide) inputs + pool. **Edit** action.
4. **IDENTITY & EMULATION** — device, viewport/zoom, geolocation (Change → geo picker), WebRTC guard, block images. ◆ marks per-cell overrides of the global default.
5. **SESSION & RESOURCES** — mode, uptime, CPU + RAM **ProgressMeter**s.

### 6.7 Status bar (28px, expandable)

Memory **Governor**: a dot + "Gov · 16/19 awake" + chevron to expand details. The governor caps awake cells (Settings → Memory Governor: max awake, RAM budget); excess cells are auto-parked.

---

## 7. Modal & overlay reference

Every dialog uses the **Modal** shell (overlay + blur + panel + header + scroll body + footer). Triggers, contents, and outcomes:

### 7.1 Import / launch-from-list sheet
**Trigger:** "Launch ▾" (toolbar), or onboarding "Import list" / "Same URL".
**Purpose:** turn pasted lines (proxy + URL + optional label) into one cell each.
**Layout (top→bottom):**
1. **Toolbar** — GRID mode (**Auto fit** / **R × C** with manual cols×rows inputs) + live `→ N×M` chip; **GROW TO FIT** toggle; **IF OVER CAPACITY** policy (**⏸ Park overflow** / **↗ Expand grid**).
2. **Three paste columns** — **Labels** (optional) · **Proxies** · **URLs**, each a mono **Textarea** with a synced line-number gutter. Proxies & URLs headers carry a **?** help tooltip. Columns are width-resizable (drag handles between them); a row-resize handle below sets the paste-box vs preview-table split.
3. **Warnings** — amber ⚠ overflow banner (cells > capacity) and red ⛔ pairing-error banner (a proxy row has no URL → Launch disabled).
4. **Preview table** — `# · LABEL · PROXY · URL · TYPE · GEO · STATUS`, one row per parsed cell, index-aligned to the paste lines (blank lines kept as positional gaps).
5. **Footer** — mono summary (`N URLs · N proxies · N labels · N cells` + status tallies) → **Verify proxies** / Cancel / **Launch N cells**.

**Pairing is automatic** (no control): a single URL broadcasts to every cell; multiple URLs pair line-by-line by row index. **Verify proxies** runs a per-proxy probe that resolves the GEO + STATUS columns to live results (`live · Nms` / `slow · Nms` / `unreachable` / `timed out`); before verifying, STATUS shows only parse-time states (`ready` / `invalid` / `duplicate` / `auth error` / `no URL` / `unchecked`).

### 7.2 Grid picker
**Trigger:** "Custom…" (scope bar).
**Purpose:** set grid size precisely.
**Contents:** Auto mode (target cell count → computes best cols×rows) or Manual mode (explicit cols×rows), live capacity readout, saved presets (add/delete). → Cancel / Apply.

### 7.3 Grid shrink confirm (z-60)
**Trigger:** any grid resize that reduces capacity below the live cell count.
**Purpose:** prevent accidental data loss.
**Contents:** "This will park N cells" — shows active count vs new capacity. → Cancel / Confirm (parks overflow).

### 7.4 Column visibility
**Trigger:** "Columns ▾" (table view).
**Purpose:** show/hide table columns.
**Contents:** a list/grid of column **Checkbox**es. → done.

### 7.5 Save / Workspaces
**Trigger:** workspace card ▾ (rail) or workspace name.
**Purpose:** manage named workspaces.
**Contents:** New workspace / New window / Onboarding entry, then a NAMED WORKSPACES list (load/rename/delete).

### 7.6 Settings (720px)
**Trigger:** ⚙ (toolbar).
**Sections & controls:**
- **DEFAULTS:** default URL, cell density (segmented), default session ⚷/◌ (segmented), default grid size (cols×rows), restore-last-session **Toggle**.
- **LAUNCH:** concurrency slider (1–16), inter-launch delay slider (0–2000ms).
- **PRIVACY:** WebRTC leak guard, clear cookies on launch, block images & media, proxy enforcement warnings (off by default), allow direct fallback (DANGER, off) — all **Toggle**s.
- **CRASH RECOVERY:** auto-recovery **Toggle**, max retries (segmented).
- **MEMORY GOVERNOR:** max awake cells slider, RAM budget slider (GB).
- **VERIFICATION ENDPOINT:** the IP-echo service URL used to verify proxies.
→ Cancel / Save settings.

### 7.7 Onboarding (first run, z-60)
**Trigger:** first launch.
**Purpose:** pick a starting path.
**Contents:** 4 cards — "Same URL · all cells" (primary), "Import list", "Set up proxies first" (RECOMMENDED), "Skip for now". Footer reiterates the credential-store guarantee.

### 7.8 Solo view (z-48)
**Trigger:** ⤢ on any cell or in the inspector.
**Purpose:** full-screen one cell as a real browser.
**Contents:** a browser chrome bar (editable nick, proxy type badge, editable proxy, ← → ↻ nav, URL bar with 🔒, mute, live status + exit IP + geo, **⤡ Exit**) over a full page area.

### 7.9 Status legend
**Trigger:** ? (scope bar).
**Purpose:** explain all cell states. Lists all 7 states + persistent/ephemeral.

### 7.10 Bulk-action bar (select mode, z-47)
**Trigger:** ▤ Select (scope bar) or selecting cells.
**Purpose:** act on many cells at once.
**Contents:** selected count, quick-pick chips (all / live / dead / …), bulk action **Button**s (reload, mute, park, close, verify, emulate), **Done** to exit.

### 7.11 Toasts (z-45)
**Trigger:** any consequential action.
**Purpose:** confirm + offer undo. **Toast** with type color + optional undo action. Stacked bottom-right.

### 7.12 New pool
**Trigger:** "+ New pool…" (rail).
**Purpose:** create a named proxy pool.

### 7.13 Export cell data
**Trigger:** ⬇ Export… (scope bar).
**Purpose:** export the results table. Format (CSV/TSV/JSON), scope, column **Checkbox**es, row×col preview. Red ⚠ warning if the proxy column (with embedded creds) is included.

### 7.14 Export workspace
**Trigger:** workspace export flow.
**Purpose:** share a workspace. Format, cells & layout fields, app-settings fields, "limit to current filter", preview. Red warning if passwords included; green reassurance if excluded.

### 7.15 Missing credentials
**Trigger:** opening a shared workspace whose proxies have no stored passwords.
**Purpose:** collect passwords into the credential store. Per-proxy password inputs (type badge + host:port + show/hide). → "Keep cells parked" / "Save to credential store → restore cells".

---

## 8. Key flows (step by step)

**A. First launch → cells running**
Onboarding → "Import list" → Import sheet → paste proxies (+ optional labels) and a URL (one URL broadcasts to all; many pair line-by-line) → optionally **Verify proxies** (per-proxy probe resolves geo + live/slow/unreachable status) → choose grid (auto/manual) + grow/overflow policy → "Launch N cells" (disabled if any proxy row lacks a URL) → cells appear (loading → live/dead) → toast confirms.

**B. Broadcast one URL to all cells**
Onboarding → "Same URL · all cells" → enter URL → all cells navigate together.

**C. Mirror-drive many cells**
Select a cell → inspector "Start mirror from this cell" (or Mirror pill) → that cell = LEADER, others = SYNC followers → navigate the leader (solo or inspector) → followers replay → "Promote to leader" reassigns → exit mirror.

**D. Resize the grid safely**
Scope bar preset / Custom… → Grid picker → Apply → if shrinking below live count → Grid shrink confirm → Confirm → overflow cells parked → toast with Undo.

**E. Triage a dead cell**
Dead cell border = red → click → inspector → PROXY VERIFICATION "Re-test"; or edit PROXY host/creds → relaunch → live. Fail-closed means it never silently used the real IP.

**F. Bulk operate**
▤ Select → check cells (or quick-pick "all dead") → bulk-action bar → Reload / Verify / Park / Close → Done.

**G. Export safely**
⬇ Export… → choose format + columns → heed the red secrets warning if proxy/passwords included → export. Workspace export defaults to excluding passwords (green reassurance).

**H. Park & restore**
Cell ⏸ → moves to rail PARKED (zero memory) → restore individually, by selection, or "↩ All".

---

## 9. State model (orientation for the engineer)

The reference DC keeps everything in one component's state. Production should decompose, but the shape is informative:

- **Cells:** `id, nick, status, host, port, user, pass(→credStore), proxyType, pool, exitIp, geoCC, city, locale, tz, device, viewport, zoom, url, pageTitle, cpu, ram, latency, muted, session(persistent|ephemeral), uptime, retries, leader, follower, parked, selected, overrides{device,viewport,geo}`.
- **Layout:** `gridCols, gridRows, savedPresets, activePreset, view(grid|table|split), tableColWidths, visibleColumns, sortBy, labelMode`.
- **Filters:** `filterText, filterStatus[], filterGeo, filterExitIp, filterUrl, filterProxyHost`.
- **Selection/modes:** `mode(inspect|select), selectedId, selectedIds[], mirrorActive, soloId`.
- **Overlays:** one boolean per modal (`importOpen, gridPickerOpen, settingsOpen, …`), plus `toasts[]`.
- **Settings:** defaults, launch (concurrency, delay), privacy toggles, crash recovery, governor (maxAwake, ramBudget), verifyEndpoint.
- **App:** `theme(dark|light), accent, platform(auto|macOS|Windows), firstRun`.

---

## 10. Component → usage map

| Component | Used in |
|-----------|---------|
| **Button** | toolbar actions, every modal footer, bulk bar, inspector |
| **IconButton** | cell-header actions (bare), table row actions, window/settings controls |
| **Badge** | cell status/role, table status, inspector header, type/device chips |
| **StatusDot** | cell headers, table rows, search results, scope counts, legend |
| **Input** | search, all filter/proxy/URL/IP fields, inline table edits |
| **Textarea** | import paste area |
| **Checkbox** | select mode, parked rows, column visibility, export fields |
| **Toggle** | every Settings boolean |
| **Slider** | Settings: concurrency, launch delay, max-awake, RAM budget |
| **Pill** | EMUL + Mirror toolbar controls |
| **SegmentedControl** | Grid/Split/Table, scopes, density, session, retries, theme |
| **SectionLabel** | every rail group, modal subsection, inspector section |
| **WindowControls** | title-bar OS chrome (macOS dots / Windows buttons) |
| **Toast** | all transient action feedback |
| **Banner** | import/export warnings, credential notes, DANGER callouts, rail status |
| **ProgressMeter** | inspector CPU/RAM, table CPU/RAM cells |
| **Spinner** | cell loading state |
| **EmptyState** | search no-match, filtered-table empty |
| **Modal** | all 15 dialogs |
| **Dropdown** | search, sort, filter, label, emulation, reload, geo popovers |
| **Menu** | sort, label, reload-escalation lists |
| **CellCard** | the grid |
| **DataTable** | the table view (composes StatusDot/Badge/ProgressMeter/Input/IconButton in cells) |
| **StatCounter** | scope-bar tallies |
| **FilterChip** | filter panel, search examples |
| **KeyHint** | search footer, help strips |
| **KeyValueRow** | every inspector detail row (Network, Proxy, Identity, Session) |
| **CollapsibleSection** | the inspector's five accordion sections |

---

## 11. Build notes & gaps

- **Not all interactions are wired in the reference** — the cell page area renders a placeholder, not a real browser. Production needs an embedded browser engine (CEF/Electron `<webview>`/Playwright-driven Chromium) per cell, with the proxy + fingerprint applied at the engine level.
- **The reference table view, drag-resize, and split divider** are visually complete but their persistence is local-only. The **DataTable** primitive provides the structure; column resize/visibility/sort are wired at the app level (drive its `columns` from state).
- **Accent theming:** the DC exposes an `accent` prop (Cyan `#3b9bff` / Violet `#8b80ff` / Green `#2fbf6b` / Amber `#f0a52a`), default Cyan. All four hues are tokenized in `tokens/colors.css` (`--color-accent-{cyan,violet,green,amber}`); `--color-accent` is the active hue and the soft/line/border alpha fills derive from it. Switching accent re-points `--color-accent` and recomputes the alphas.
- **Light mode** is fully tokenized in `tokens/colors-light.css` — set `data-theme="light"` on a root element to activate. Components reference surface/text/border tokens via `var(--color-*)`, so they re-theme automatically; status colors are shared by design. Component hex literals that are *not* behind a token (e.g. the cell page-preview stripe, status-badge fills) stay constant across themes intentionally.
