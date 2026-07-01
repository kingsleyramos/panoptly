# Panoptly — Engineering Handoff & Functional Specification

> The complete functional reference for building Panoptly's UI. Pair this with `readme.md` (design
> foundations) and the `components/` library (UI primitives). Where this document names a component
> (e.g. **Modal**, **CellCard**), it refers to the entry in `components/`. This spec describes
> **what the user sees and does** — appearance, controls, copy, states, and outcomes — not internal wiring.

---

## 1. What Panoptly is

Panoptly is a **desktop control room for running many isolated browser sessions at once**. Each session —
a **cell** — is a real, sandboxed browser with its own cookies, storage, fingerprint, and (critically) its
own **proxy**, giving it a distinct exit IP and geo-location. Operators monitor and drive dozens of browsers
simultaneously from a single grid.

**Who uses it:** automation engineers, QA/geo-testing teams, ad-verification and brand-protection analysts —
anyone who needs many concurrent, network-isolated browser identities.

**The core mental model:**
- A **workspace** is a saved set of cells + their layout + app settings (e.g. `ops-pool-3`).
- A **cell** = one browser + one proxy + one identity (geo, locale, viewport, device).
- Cells live in a **grid** (visual tiles), a **table** (dense rows), or a **split** (table over grid).
- A **proxy pool** is a named bucket of proxies you draw from when assigning cells.
- **Parking** a cell sets it aside dormant (config kept, zero memory) without deleting it. Parked cells stay
  in place in the grid/table as parked tiles you can Activate or Delete.

**The central promise — fail-closed isolation:** if a cell's proxy is broken or missing, the cell does
**not** silently fall back to your real IP. It stays dead until the proxy is fixed, or you explicitly opt
into direct fallback (a DANGER-flagged setting). The UI reinforces this everywhere: the inspector's
**REAL IP EXPOSED** / **DIRECT** verify states, the status-bar **Fail-closed** indicator, and the
credential/security copy throughout.

---

## 2. Vocabulary

| Term | Meaning |
|------|---------|
| **Cell** | One isolated browser session (browser + proxy + identity). The atomic unit. |
| **Slot** | A position in the grid (1-indexed). A cell occupies a slot. |
| **Workspace** | A named, saved configuration of cells + layout + settings. |
| **Pool** | A named group of proxies. |
| **Park** | Set a cell aside dormant — config preserved, frees memory. Stays in the grid as a parked tile. |
| **Solo** | Full-screen a single cell into a real browser-chrome view. |
| **Mirror** | Drive one **leader** cell; all **follower** cells replay its navigation. |
| **Emulation** | The device/viewport/geo identity applied to a cell or all cells. |
| **Exit IP** | The public IP a cell's traffic appears to originate from (via its proxy). |
| **Governor** | The memory manager that caps how many cells are "awake" at once. |
| **Direct / leak** | A cell connecting via the real IP (no working proxy). Surfaced loudly as a warning. |

---

## 3. Cell status & proxy-verification systems

### 3.1 Cell status
Status is the most important signal in the product. It drives the cell border, the status dot, badges,
table row styling, and the View-Bar status legend.

| Status | Label | Color | Dot | Meaning | Recovery |
|--------|-------|-------|-----|---------|----------|
| **Live** | Live | `#33c46b` green | pulsing + glow | Browser running, page loaded | — |
| **Loading** | Loading | `#f3a52a` amber | pulsing + glow | Navigation / resources in progress | shows "loading · N%" |
| **Idle** | Idle | `#7b8694` gray | no glow | Slot empty, no session | click to launch |
| **Dead** | Error | `#ff5a52` red | glow | Failed to load — proxy error, timeout, refused | Reload |
| **Error** | Error | `#ff5a52` red | glow | Explicit error (renders identically to Dead) | Reload |
| **Crashed** | Crashed | `#cf5ce8` purple | glow | Browser process died | auto-recovers w/ backoff |
| **Parked** | — | gray | ⏸ ParkIcon | Set aside dormant, zero memory | Activate from the tile |

An **empty** slot (no cell) is faint and not counted. A cell added without a URL shows a distinct **no-URL**
tile (dashed "NO URL SET") — separate from idle. See the **Status legend** dialog (`?`) for the user-facing
copy.

### 3.2 Proxy-verification states (inspector + table)
Verification answers "is this cell's traffic really going through its proxy, and is the real IP hidden?" The
inspector's **Proxy verification** block shows one of five states, each with a one-line explanation behind an
**ⓘ** info button:

| State | Color | Meaning (the ⓘ copy) |
|-------|-------|----------------------|
| **WORKING** | green | "Traffic exits through the proxy and exit IP differs from real IP." |
| **DIRECT** | amber | "No proxy, connects via real network. Real IP visible to every site." |
| **REAL IP EXPOSED** | red | "Proxy configured but exit IP = real IP. Real IP is exposed." |
| **DOWN** | red | "Proxy not responding. Check proxy details below." |
| **VERIFYING…** | dim | "Checking exit IP." |

The table view condenses these to a **Proxy status** badge: `VERIFIED` / `DIRECT` / `LEAK` / `DOWN` /
`CHECKING` / `—`. A cell whose configured proxy resolves to the real IP also shows a loud **⚠ real-ip** badge
on its grid tile and a red ring.

### 3.3 Session sub-states
Two session-persistence modes annotate a cell: **Persistent** (cookies + storage survive closing, restored
on reopen) and **Ephemeral** (everything wiped on close; each launch is fresh).

> **Import-preview statuses are a separate set.** The Launch-from-list preview table has its own STATUS
> values, distinct from cell states: parse-time `ready` / `invalid` / `duplicate` / `auth error` /
> `no URL`, and (after **Verify proxies**) the probe results `live · Nms` / `slow · Nms` / `unreachable` /
> `timed out`. These describe a *proxy line*, not a running cell.

---

## 4. Security & privacy model

Product-critical — reflected throughout the UI:

1. **Passwords never travel in the clear by default.** Proxy passwords go to the OS credential store, not
   workspace files. Surfaced in: the Export Workspace **Passwords** DANGER chip + cleartext warning, the
   **Missing credentials** dialog, and the Settings credential-store status.
2. **Fail-closed by default.** Broken proxy ⇒ cell stays dead. Never auto-fallback to the real IP. The
   status bar reads **Fail-closed**; the inspector shows **REAL IP EXPOSED** / **DIRECT** rather than
   silently connecting.
3. **Allow direct fallback** is an explicit, DANGER-flagged toggle (Settings → Privacy). Off by default;
   when on, the status bar reads **Fail-open**.
4. **Proxy enforcement warnings** (Settings → Privacy): controls whether a direct connection shows a quiet
   amber label or the loud red **⚠ real-ip** treatment.
5. **Exports surface secret risk.** Including passwords in a workspace export flips the **Passwords** chip
   red and shows a cleartext warning; excluding them shows reassurance and prompts re-entry on import.
6. **WebRTC leak guard** (Settings → Privacy) prevents the real IP leaking via WebRTC even behind a proxy;
   the status bar shows **WebRTC guard on/off**.

---

## 5. Information architecture

A single full-window shell (macOS or Windows chrome) with these regions, top to bottom:

```
┌─────────────────────────────────────────────────────────────┐
│ TOOLBAR (52px)                                                │  ← brand menu, Launch▾, batch ops, search, Emul, Mirror, settings
├─────────────────────────────────────────────────────────────┤
│ VIEW BAR (36px)                                               │  ← Grid/Split/Table, Export, grid-sizing, filter, Select, status legend
├──────────┬───────────────────────────────────┬──────────────┤
│ LEFT     │                                   │ RIGHT        │
│ RAIL     │   CELL GRID / TABLE / SPLIT        │ INSPECTOR    │
│ (212px)  │   (flexible)                       │ (304px)      │
├──────────┴───────────────────────────────────┴──────────────┤
│ STATUS BAR (28px, expandable)                                 │  ← memory governor, Fail-closed, WebRTC guard, CPU/RAM
└─────────────────────────────────────────────────────────────┘
```

Overlays render on top: modals, the Solo view (full-screen), the bulk-action bar (select mode, above the
status bar), and toasts (bottom-right).

---

## 6. Region reference — every control and what it does

### 6.1 Toolbar (52px)

| Element | Type | Action |
|---------|------|--------|
| Window controls | OS chrome | macOS traffic lights or Windows minimize/maximize/close. |
| Workspace brand menu | menu button | Green live dot + workspace name (default "Untitled") + chevron → workspace menu (New session, Save, Save As…, Open…, Export Workspace…, Export Results…, Copy exit IPs, label modes, Full screen, Help, Quit). |
| **Launch** | primary **split Button** | Main button opens the **Launch-from-list** sheet. Its chevron opens a menu: **Activate parked (N)**, **Delete parked (N)**, **Reset grid…**. |
| Verify | **IconButton** (VerifyIcon) | Tooltip "Verify all cells". Re-tests every cell's proxy; refreshes exit IP, geo, latency, and the leak checks. |
| Reload / Cancel | **IconButton** (ReloadIcon ↔ CloseIcon) | Reloads every live cell; while a batch is loading it becomes a Cancel (tooltip "Loading N — M done. Click to cancel"). |
| Mute | **IconButton** (MuteIcon/UnmuteIcon) | Mutes/unmutes all live cells. Disabled (dim) when there are no live cells. |
| Search field | **Input** (SearchIcon) | Placeholder "Search cells…". Focus opens the live search dropdown; type to filter; Enter applies a grid filter; Esc clears. Clear (CloseIcon) appears when text is present. |
| **Emul** | **Pill** | Opens the emulation popover; label shows a summary (e.g. "Mobile · 375px · US"). |
| **Mirror** | **Pill** | Toggles mirror mode; when active shows "Mirror · N" (accent) + back/forward nav arrows. Disabled with < 2 live cells. |
| Settings | **IconButton** (SettingsIcon) | Opens the **Settings** modal. |
| Fullscreen | **IconButton** | Toggles full screen (non-mac). |

**Search dropdown:** empty state shows "Search across" field chips (Label, Status, Country/city, Exit IP,
Proxy host, URL, Page title) and a "Try" row of examples (live, US, gateway.io, 198.51). With a query: a
"N of M cells" summary and result rows (status dot + highlighted nickname + meta + a match badge). No match:
"No cells match". Footer **KeyHint**s: `↵ filter grid`, `esc clear`.

### 6.2 View Bar (36px)

| Element | Type | Action |
|---------|------|--------|
| Grid / Split / Table | **SegmentedControl** | Switches the main view. Grid = tiles; Table = dense rows; Split = table pane over grid with a draggable divider. |
| **Export…** | **Button** (DownloadIcon) | Opens **Export Results** (context: results in Table; workspace flow in Grid/Split). |
| Grid-sizing pill | **Button** + **Menu** | Shows the mode icon + label (Fit / Pages / Snap-scroll) + chevron → the grid-sizing & scroll dropdown (steppers + mode + direction). Hidden in Table. |
| Grid presets `1×1 / 3×3 / 4×4 / 6×5` | segmented | Set the per-screen window (cols × rows). Never orphans cells — they re-page / re-scroll. |
| **Custom…** | text trigger | Opens the **Grid picker** modal. |
| Filter control | **Dropdown** | Status chips + geo/IP/URL/proxy fields; badge shows active count. |
| Active-filter chip | **Badge** | `⌕ N of M` with a CloseIcon to clear (shown when a search/filter is committed). |
| **Columns** | **Button** + dropdown | (Split/Table) Column show/hide + reorder. |
| **Select** | toggle (SelectModeIcon) | Enters select mode (checkboxes + bulk-action bar). |
| Status legend | inline **StatCounter**s | Live / Loading / Idle / Dead / Crashed counts (dot + count + label); **Proxy fail** (if > 0); **Leak** (pulsing, if > 0); `⏸ N parked` after a divider. |

### 6.3 Left rail (212px, collapsible to 26px)

- **Header:** "WORKSPACE" **SectionLabel** + collapse chevron.
- **Workspace:** editable workspace-name **Input** + "New session".
- **Proxy pools:** a list of pools + "New pool" + a multi-line proxy editor.

(Parked cells are no longer listed here — they stay in the grid/table as parked tiles.)

### 6.4 Cell grid (default view)

A CSS grid of **CellCard**s. Each card:
- **Header (28px):** status dot (glow; live/loading pulse; parked shows ParkIcon), nick (mono, editable),
  role badge (**LEADER** solid / **SYNC** outline) or leak badge (**⚠ real-ip**), and — on live cells — a
  bare Lucide action row: **ReloadIcon, SoloIcon, MuteIcon/UnmuteIcon, ParkIcon, CloseIcon**.
- **Body (by tile kind, not a per-status design):** a **live** cell's body is the **native Chrome viewport**
  — its own rendered page, and on a failed load **Chrome's own native error page** (404, redirect loop,
  timeout, …). Panoptly draws nothing in the viewport; the browser status is carried only by the header dot
  (and, in the table, the Browser-status label + Request-result code — see §Statuses & errors). The **only**
  Panoptly-drawn cell body is the **crashed underlay** ("This cell crashed" + Relaunch): the DOM tile sits
  *behind* the native view, and when the dead renderer's view is hidden the DOM shows through — it's revealed,
  not painted on top.
  Non-live kinds render their own body: **no-URL** → dashed "NO URL SET / click URL to add one"; **parked** →
  host + reason + Activate/Delete; **empty** → a launch hint. (There is no "loading · N%", "dead overlay", or
  "idle · no session" body — those were never in the app.)
- **Footer (22px, mono):** country code (bold) + city + exit IP (click to copy) + device (DSK/MOB); amber
  **MUTE** badge if muted; a faint red tint on a leak.
- Clicking a card selects it (drives the inspector). Hover = accent border; selected = accent ring; mirror
  leader = solid accent ring; follower = dashed ring; leak = red ring.

### 6.5 Table view

A dense, horizontally-scrollable table with a sticky header. Columns (reorderable/toggleable): # / checkbox,
Browser (status dot + label), URL (inline edit), **Proxy status** badge (VERIFIED/DIRECT/LEAK/DOWN/CHECKING),
Latency, Geo, Exit IP (copy), Device, Page title, and a Quick-actions cluster (Reload/Mute/Solo/Park/Close/
Verify). Sort headers show ArrowUp/ArrowDown; rows carry a left status accent bar and hover-highlight; parked
rows show Activate/Delete; the empty filtered state uses **EmptyState**.

### 6.5b Split view
The table pane sits on top and the cell grid below, separated by an ~8px draggable horizontal divider
(row-resize cursor, center grab-handle). Both panes share the rail, inspector, and status bar; the grid-
sizing controls are visible because the grid is shown.

### 6.6 Right inspector (304px, collapsible)

Shows the selected cell. **Header:** "INSPECTOR" + collapse chevron. For a **live** cell:
- **Identity / nav:** `# N` + status **Badge** + optional mirror badge; cell name (mono); a control cluster —
  ArrowLeftIcon (back) / ArrowRightIcon (fwd) / ReloadIcon + reload-escalation **Menu** (Hard / +clear
  cookies / +clear storage / Relaunch) / divider / SoloIcon / MuteIcon / ParkIcon / CloseIcon; and a mirror
  action line ("Start mirror from this cell" / "Leading — live cells follow this one" + Stop / "Promote to
  leader").
- **Live page** (collapsible) — URL **Input** (Enter to load) + "Load URL" + page title.
- **Proxy verification** (collapsible + "Re-test") — the colored verify block (WORKING / DIRECT / REAL IP
  EXPOSED / DOWN / VERIFYING…) with an **ⓘ** explainer, exit IP (copy), geo, latency, and a checks list
  (Traffic proxied / WebRTC no leak / Geo matches proxy / Real IP hidden).
- **Proxy** (collapsible + "Edit") — scheme pill + host:port / username / label, or "No proxy on this cell".
- **Identity & emulation** (collapsible) — Device / Viewport / Zoom / Location **Select**s + WebRTC guard;
  a ◆ **OverrideMark** flags a per-cell override of the global default.
- **Session & resources** (collapsible) — mode + CPU + RAM **ProgressMeter**s.

Placeholder (no-URL) shows an editable name + "+ Set URL"; parked shows reason/detail + Activate/Delete;
with nothing selected: "Click a live cell to inspect its page, proxy, and identity."

### 6.7 Status bar (28px, expandable)

Left: the memory **Governor** — a dot + "Memory N live running" (or "N/M" when the governor caps) + a chevron
to expand details; a "Relaunch N failed" appears when cells failed. Center: **Fail-closed** / **Fail-open**
and **WebRTC guard on** / **off** (each with an explanatory tooltip). Right: "CPU N.N%" and "RAM N MB" with a
small budget bar.

---

## 7. Modal & overlay reference

Every dialog uses the **Modal** shell (dimmed + blurred overlay, centered panel, header with title +
CloseIcon, scrollable body, footer). Triggers → contents → outcomes:

### 7.1 Launch from list (ImportSheet)
**Trigger:** Launch (toolbar) or the Starter "Import list" card. **Purpose:** turn pasted lines into cells.
**Contents:** a GRID toolbar (**Keep current** / **R × C** segmented + a "rows×cols per screen" chip); three
line-numbered mono paste columns **Labels · URLs · Proxies** (URLs & Proxies headers carry a help tooltip),
pre-filled from the current cells; a preview table (# · LABEL · URL · PROXY · TYPE · GEO · STATUS, sortable)
whose STATUS shows parse-time states, then live/slow/unreachable/timed-out after **Verify proxies**.
**Footer:** a mono summary (`N URL(s) · N prox(ies) · N label(s) · N cell(s)` + tallies) → **Verify proxies** /
**Clear all** / **Cancel** / **Apply**.

### 7.2 Grid picker
**Trigger:** "Custom…" (View Bar). **Purpose:** set the per-screen window precisely. **Contents:** **Auto fit**
(target cell count → best cols×rows) or **R × C** (manual), saved presets (add/delete), live capacity readout
→ **Apply**.

### 7.3 Grid sizing & scroll (dropdown)
**Trigger:** the grid-sizing pill (View Bar). **Contents:** Columns / Rows steppers; three mode buttons —
**Fit** ("Everything on one screen — cells shrink to fit. No scrolling."), **Pages** ("Whole cells only —
flip a full screen at a time."), **Snap-scroll** ("Whole cells only — scroll, snapping to complete rows or
columns."); Pages/Snap-scroll add a **Direction** toggle (Vertical / Horizontal).

### 7.4 Column visibility
**Trigger:** "Columns" (Table/Split). **Contents:** a list of column **Checkbox**es + drag handles to
reorder + "Reset to default" → Done.

### 7.5 Settings
**Trigger:** SettingsIcon (toolbar) or Ctrl+,. **Sections:** **Appearance** (Theme Dark/Light);
**Defaults** (default URL, density Compact/Cozy/Roomy, session Persistent/Ephemeral, default grid cols×rows,
New-cell label Number/Dash, Active-cell name Hostname/Page title, restore-last-session **Toggle**);
**Launch** (concurrency 1–16, inter-launch delay 0–2000ms **Slider**s); **Privacy** (WebRTC leak guard,
clear cookies on launch, block images & media, proxy enforcement warnings, **Allow direct fallback**
[DANGER] — **Toggle**s); **Crash recovery** (auto-recovery **Toggle** → max retries 3/5/10/∞, retry delay);
**Memory governor** (auto-park **Toggle** → max awake, RAM budget, system cap %, RAM warning **Slider**s);
**Verification endpoint** (mono URL **Input** + "Reset to default"); **Credential store** status; a link to
the user guide. → **Cancel** / **Save settings**.

### 7.6 Help (user guide)
**Trigger:** F1 / the Settings link / the brand menu. **Contents:** a scrollable guide (Quick Start, Toolbar,
Workspaces & Rail, Views, Inspector, Per-cell chrome, Rendering & viewport, Mirror mode, Proxy formats,
Proxy verification, Credential store, Parked cells, Keyboard shortcuts). → **Close**.

### 7.7 Onboarding (Starter, first run)
**Trigger:** first launch / "New session". **Contents:** "Welcome to Panoptly" + four cards — **Same URL ·
all cells** (primary), **Import list**, **Set up proxies first** (RECOMMENDED), **Start blank**. Footer
reiterates the credential-store guarantee.

### 7.8 Solo view
**Trigger:** SoloIcon on any cell or in the inspector. **Contents:** a browser-chrome bar (editable nick,
proxy scheme pill, editable proxy, back/forward/reload, URL bar with lock, mute, live status + exit IP + geo,
exit) over a full page area.

### 7.9 Status legend
**Trigger:** the `?` in the View Bar. **Contents:** all cell states (Live / Loading / Idle / Dead / Crashed /
Parked / Direct-leak) with descriptions, plus Persistent / Ephemeral session types.

### 7.10 Bulk-action bar (select mode)
**Trigger:** Select (View Bar). **Contents:** "N selected" + quick-pick (All / Live / Dead / Crashed / Muted)
+ bulk actions (Reload / Mute / Verify / Park / Close) + **Done**.

### 7.11 Toasts
**Trigger:** any consequential action. **Contents:** a card with a colored left border by kind (info /
success / error / warning / loading), title + optional description + optional action link, auto-dismissing
(loading persists). Stacked bottom-right.

### 7.12 Export Results
**Trigger:** Export… (Table). **Contents:** a two-column **Columns** checkbox grid (Status/Label/Proxy/Exit
IP/Geo/Latency/URL/Page title), an "Only live cells" checkbox, and a **Format** RadioGroup (CSV / TSV /
JSON). A cleartext warning appears if the Proxy column is included. → **Cancel** / **Save to file…**.

### 7.13 Export Workspace
**Trigger:** Export Workspace / Save As… (brand menu). **Contents:** grouped chip toggles (Cells & layout,
App settings) with a red **Passwords** DANGER chip; a cleartext-password warning when Passwords is ticked; a
"Preview: N cell(s) × M field(s)" line; a note that machine-resource settings are never saved. → **Cancel** /
**Export…** (or **Save As…**).

### 7.14 Missing credentials
**Trigger:** opening a shared workspace whose authenticated proxies lack stored passwords. **Contents:** a
lede, an optional cred-store-unavailable note, and per-proxy rows (mono `username@host:port` + password
**Input**). → **Skip** / **Save passwords**.

### 7.15 Proxy edit
**Trigger:** editing a cell's proxy (e.g. from a failed cell or the inspector Proxy "Edit"). **Contents:** a
"Proxy" field (mono **Input**, placeholder `user:pass@host:port`, hint "Saving relaunches this cell through
the new proxy.", error "Expected user:pass@host:port or host:port"). → **Cancel** / **Save & relaunch**.

### 7.16 Reset grid
**Trigger:** Launch chevron → "Reset grid…". **Contents:** "Reset grid?" — "This closes all N cells and
empties the grid. This can't be undone. Nothing else changes — your workspace name, settings, parked cells,
and saved sessions are untouched." → **Cancel** / **Reset grid** (danger).

---

## 8. Key flows (step by step)

**A. First launch → cells running.** Starter → "Import list" → Launch-from-list sheet → paste proxies (+
labels) and a URL (one URL broadcasts; many pair line-by-line) → optionally **Verify proxies** → set the
per-screen window → **Apply** → cells appear (loading → live/dead) → toast confirms.

**B. Broadcast one URL to all cells.** Starter → "Same URL · all cells" → enter URL → all cells navigate.

**C. Mirror-drive many cells.** Select a cell → inspector "Start mirror from this cell" (or the Mirror pill)
→ that cell = LEADER, others = SYNC → navigate the leader → followers replay → "Promote to leader" reassigns.

**D. Resize the grid.** View-Bar preset / Custom… → the grid re-pages or re-scrolls to the new per-screen
window. Cells are never orphaned or auto-parked.

**E. Triage a dead cell.** Red border → click → inspector → **Proxy verification** "Re-test", or Proxy
"Edit" → relaunch. **REAL IP EXPOSED** / **DIRECT** make it explicit the real IP was never silently used.

**F. Bulk operate.** Select → check cells (or quick-pick "Dead") → bulk bar → Reload / Verify / Park / Close
→ Done.

**G. Export safely.** Export Results → pick columns + format → heed the cleartext warning if the Proxy column
is included. Export Workspace defaults to excluding passwords (reassurance) and flags them red if included.

**H. Park & restore.** Cell ParkIcon → the tile becomes a parked tile (zero memory) → Activate to bring it
back, or Delete; the Launch menu offers "Activate parked (N)" / "Delete parked (N)".

---

## 9. What a cell surfaces (orientation)

Each cell tile/inspector surfaces: nickname, status, proxy (scheme, host:port, username, label, pool), exit
IP, geo (country, city), locale/timezone, device + viewport + zoom, URL + page title, CPU/RAM, latency,
muted, session mode (persistent/ephemeral), uptime, mirror role (leader/follower), parked, and any per-cell
emulation overrides (◆). Layout state the UI remembers: view mode (grid/table/split), the per-screen grid
window + sizing mode + direction, table column order/visibility/sort, label mode, split ratio, and the
active workspace + theme + accent.

---

## 10. Component → usage map

| Component | Used in |
|-----------|---------|
| **Button** | Launch (split), Export, every modal footer, bulk bar, inspector actions |
| **IconButton** | toolbar batch ops, cell-header actions, table row actions, window/settings controls |
| **Pill** | EMUL + Mirror toolbar controls, status/role/type/proxy-scheme chips (Badge pattern) |
| **StatusDot** _(Dot)_ | cell headers, table rows, search results, View-Bar legend, status legend |
| **Input** | search, workspace name, all filter/proxy/URL/IP fields, inline table edits |
| **Textarea** | Launch-from-list paste columns, rail proxy editor |
| **Checkbox** | select mode, column visibility, export fields |
| **Toggle** _(Switch)_ | every Settings boolean |
| **Slider** | Settings: concurrency, launch delay, max-awake, RAM budget, caps |
| **SegmentedControl** | Grid/Split/Table, density, session, retries, theme, import GRID mode |
| **RadioGroup** | Export Results format (CSV/TSV/JSON) |
| **Select** | inspector emulation (device/viewport/zoom/location), settings pickers |
| **SectionLabel** | every rail group, modal subsection, inspector section |
| **WindowControls** | title-bar OS chrome |
| **Toast** | all transient action feedback |
| **Banner** | import/export warnings, credential notes, DANGER callouts |
| **ProgressMeter** | inspector CPU/RAM, table CPU/RAM cells |
| **Spinner** | cell loading, Verify-proxies in progress |
| **EmptyState** | search no-match, filtered-table empty |
| **Modal** _(Dialog)_ | all dialogs |
| **Menu** | workspace brand menu, Launch menu, sort/label/reload-escalation lists |
| **Popover** | search, emulation, grid-sizing, filter dropdowns |
| **Select / Dropdown** | inspector emulation, settings, sort/label |
| **CellCard** | the grid |
| **DataTable** | the table view |
| **StatCounter** | View-Bar status legend |
| **FilterChip** | filter panel, search examples |
| **KeyHint** | search footer, help strips |
| **KeyValueRow** | every inspector detail row |
| **CollapsibleSection** | the inspector's accordion sections |

---

## 11. Build notes

- The mockups are a **visual reference**: live cell bodies render as a striped placeholder rather than a real
  browser. In the app each cell is a real native browser view with its proxy + fingerprint applied.
- **Accent theming:** four hues (Cyan `#3b9bff` default / Violet `#8b80ff` / Green `#2fbf6b` / Amber
  `#f0a52a`), all tokenized in `tokens/colors.css`. `--accent-strong #1f6feb` backs solid white-text controls.
- **Light mode** is fully tokenized in `tokens/colors-light.css` (`data-theme="light"`); status colors are
  shared across themes by design.
