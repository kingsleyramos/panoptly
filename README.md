# Panoptly

A professional proxy-QA tool that displays a configurable grid of fully-functional, independently-proxied browsers in a single window. Load the same or different URLs through many proxies at once and interact with each cell by hand — full browser behaviour, fully isolated cookies and sessions per cell.

Built for QA engineers, proxy testers, and marketing teams who need to verify proxy exit IPs and test websites across many different network identities simultaneously.

---

## Quick start

```bash
npm install
npm run dev
```

Requires **Node.js 20+** and **Windows Developer Mode** enabled (needed once to allow symlink creation during the first build).

---

## Build portable Windows .exe

```bash
npm run build:win
```

Output: `dist/Panoptly-<version>-portable.exe` — standalone, no installer, no admin rights required. Double-click to launch.

---

## The grid

The window is divided into a **toolbar / scope bar**, an optional **table view**, and a **cell grid**.

- Each cell is a real Chromium browser with its own proxy, cookies, cache, and session — completely isolated.
- A grid position is **empty** (a dashed pad) or **active** (a real cell). An active cell is either
  **no URL yet** (a default-labelled cell, not navigated) or **navigated** (live). Empty pads only ever
  sit at the **end** — active cells pack forward, so there is never a gap between two active cells.
- **Grid size (cols × rows) is the per-screen window, not a cap.** You can have any number of cells;
  how they lay out depends on the sizing mode. Resizing the window or grid never orphans a cell.

### Sizing & scroll (the `▦ Fit ▾` scope-bar menu)

| Mode | What it does |
|------|--------------|
| **Fit** (default) | Every cell on one screen; cells shrink to fit (rows auto-grow). No scrolling. |
| **Pages** | One whole **C×R** screen at a time, flipped with a pager (`←/→`, `PageUp/Down`, or click). Never a clipped cell. |
| **Snap-scroll** | Cells fill the section; scrolling snaps to whole rows / columns. |

Pages & Snap-scroll add a **Direction** toggle (`↓ Vertical` / `→ Horizontal`). There is no
auto-parking — a smaller grid just spreads cells across more pages / a longer scroll.

### Managing cells

- **Add** — the **+ Add cell** on the lead empty pad, `Ctrl+Enter` (one cell) / `Ctrl+Shift+Enter`
  (a row), or **Launch** to paste many at once. New cells always **append** at the end.
- **Edit** — click a cell to focus it and edit its URL / proxy in the **inspector**; or open **Launch**
  (the *Cells* sheet), which **pre-fills from the current grid** so you can mass-edit labels / proxies /
  URLs in place (extra lines append; a blank line in the middle is an active, no-URL cell with a
  default name; blank lines never close a cell). **Clear all** empties the sheet, not the grid.
- **Close** — the cell's ✕; the rest **pack forward** to fill the gap. A **parked** cell is an
  active cell too, so closing it (or a bulk **Close**) drops its session, same as the card's Delete.
- **Reset** — the Launch button's chevron → **Reset grid…** closes **every** active cell, parked
  cells included (after a confirm). The workspace name, settings, and saved-session files are untouched.

### Grid presets (scope-bar size picker)

The presets / `Custom…` set the **per-screen window** (cols × rows):

| Preset | Size | Use case |
|--------|------|----------|
| 1×1 | 1 cell | Focused single test |
| 1×2 | 2 cells | Quick A/B comparison |
| **2×2** | **4 cells** | **Default** |
| 2×3 | 6 cells | Small comparison grid |
| 3×4 | 12 cells | Standard QA spread |
| 4×5 | 20 cells | Medium bulk test |
| 5×6 | 30 cells | Large proxy batch |

---

## Proxy formats

Paste one proxy per line in the Config panel. Two formats are accepted:

```
user:pass@host:port        # @ separator (recommended)
host:port:user:pass        # colon-separated
host:port                  # unauthenticated / direct connection
```

An optional **scheme prefix** selects the proxy protocol (default is HTTP):

```
socks5://user:pass@host:1080   # SOCKS5 (resolves DNS remotely — no DNS leak)
socks4://host:1080
https://host:8443
http://host:8080               # explicit HTTP (same as no prefix)
```

Each row can also have an optional **label / nickname** (e.g. `US West - Residential`) shown on the grid cell and in the table for easy identification.

Malformed lines are flagged per-row and skipped — they never fail the whole batch.

---

## Launch presets

A **launch preset** is a named snapshot of the three Launch-sheet columns
(**labels · URLs · proxies**) — the whole recipe for a batch of cells, not just a
proxy list. Save one from the Launch sheet's **Save as preset…**; it then appears
in the **workspace rail** (left sidebar) under *Launch presets*.

| Where | Action |
|-------|--------|
| **Launch sheet → Save as preset…** | Name the current three columns and store them as a preset (re-using a name overwrites it) |
| **Launch sheet → Load preset ▾** | Drop a saved preset's columns into the sheet mid-edit |
| **Rail → click a preset** | Open the Launch sheet pre-filled from that preset |
| **Rail → ✕** | Delete the preset (with an Undo toast) |

Before launching, the sheet's **Verify proxies** probe spins a throwaway session
per proxy and reports ✓ exit-IP · latency or ✗ reason (auth / timeout /
unreachable). When cells are already running, **Reload / Relaunch ▾ → Relaunch
cells with failed proxies** re-launches only the cells whose proxy currently
failed.

Presets are **per-workspace**: they ride inside the workspace file, so a "Save as
preset" survives a restart (auto-saved with the session) and travels when you save
or open a named workspace. A preset stores the full proxy line, **passwords
included** (like the workspace file — DLG-08), so treat the file as
credential-bearing. **Exports redact them**: a *Share-safe* export (or unticking
**Proxies**) blanks every preset's proxy column, so no endpoint or password
leaves; a *full* export keeps the endpoints but still never the password.

> Earlier builds had a global *proxy-pool* store (`proxy-pools.json`). Presets
> replace it — any existing pools are migrated to proxy-only presets on first launch.

---

## Config panel (☰ / Ctrl+`)

Open with the grid icon button in the toolbar. The panel is **resizable** — drag the handle at its bottom edge, or focus it and use the **arrow keys** (PageUp/Down for larger steps, Home/End for min/max). Column widths resize the same way — focus a column-border handle and press ←/→ (the column's width percentage is announced to screen readers as you adjust it).

| Control | Action |
|---------|--------|
| **Proxies ▾** | Import a numbered list of proxies (one per line; line 1 → cell 1) |
| **URLs ▾** | Import a numbered list of URLs |
| **Verify All** `Ctrl+Shift+E` | Re-run IP echo verification on every live cell |
| **Reload All ▾** `Ctrl+Shift+R` | Reload all cells — choose from 4 modes |
| **Mute All / Unmute All** | Toggle audio for every live cell at once |
| **Close All** | Two-click confirmation; destroys all sessions |
| **Export Results…** (File menu) | Opens a dialog — pick which columns + which format (CSV/TSV/JSON), then save the results table to a file |
| **Launch all** | Launch / navigate all cells with the current proxy + URL configuration (a secondary duplicate of the always-visible toolbar **Launch all**) |

The table always shows **every grid slot** with inline-editable proxy and URL fields. Press **Enter** on a proxy to relaunch that cell with the new proxy; press **Enter** on a URL to navigate the live cell immediately.

### Table columns

| Column | Notes |
|--------|-------|
| # | Slot index. Matches the `#N` label on each cell. Sortable. |
| Proxy | Editable — nickname (amber, italic) on top; proxy line below |
| Exit IP | Verified exit IP. Click to copy. |
| Location | Geolocated city / country of the exit IP. |
| Proxy Status | ● Verified · ● Timed out · ● Auth failed · ● Unreachable |
| URL | Editable. Blue when live. |
| Browser | ● live · ● loading · ● error · empty |
| Actions | ← → ⟳ 🔊/🔇 ✕ for live cells; **+ Launch** for empty |

Hover a table row to highlight the matching cell with an amber glow, and vice versa.

---

## Per-cell chrome

Each live cell has a 32 px strip at the top:

| Element | Action |
|---------|--------|
| ← → | Back / Forward |
| ⟳ ▾ | Reload — dropdown for Hard / Hard+clear cookies / Clear all |
| URL bar | Current page — edit and press Enter to navigate |
| IP badge | Verified exit IP · location. Click to copy. Hover for actionable error detail on failure. |
| 🔊 / 🔇 | Mute / Unmute audio for this cell |
| ✓ | Re-verify this cell's proxy |
| ↺ ▾ | Relaunch — **Fresh session** (clean) or **Reuse session** (keeps cookies) |
| ✕ | Close cell (destroys session) |

The cell header shows a **glowing status dot** for the browser nav state, plus real-IP **leak
badges** (red = a configured proxy is leaking your real IP; amber = no proxy) and a session badge:

| Dot colour | Meaning |
|--------|---------|
| Green | Live (page loaded) |
| Amber (pulsing) | Loading |
| Red | Browser error or crashed |
| Neutral | Idle (open, nothing loaded yet) |

Proxy health (verified / down / latency) lives in the right **inspector**, not on the dot.

---

## Proxy verification

On launch, each cell automatically fetches the **Proxy verification URL** (default: `https://ipapi.co/json/`) through its own session to confirm the proxy works and reveal the real exit IP. The fetch uses an API-client User-Agent, not a browser one (ipapi.co is behind Cloudflare, which blocks browser UAs on the echo endpoint). **No-proxy (direct) cells fetch it too** — so you always see your real exit IP and that traffic is leaving on it. Verification re-runs whenever a cell's proxy changes (table/inspector edit relaunches it), and direct cells keep re-pinging to stay fresh / self-heal a failed ping.

If verification fails, the error is categorised:

| Error type | What it means |
|-----------|---------------|
| **Timed out** | Proxy is slow, overloaded, or blocking the endpoint |
| **Auth failed** | HTTP 407/403 — check username / password |
| **HTTP error** | Proxy connected but returned a non-OK status |
| **Unreachable** | Connection refused or DNS failure — check host:port |

Re-verify a single cell — without relaunching it — with the **shield ✓** button in that cell's chrome bar (or **Re-verify proxy** in the cell's ⋯ overflow menu), or **Verify All** `Ctrl+Shift+E` for every live cell at once. Change the Proxy verification URL in the **⚙ Settings** popover.

> **Fail-closed.** If a proxy line is set but can't be parsed, the cell **fails closed** — it never browses on your real IP. The session is routed so every request fails until you fix the proxy, rather than silently falling back to a direct connection. (Launching a cell with *no* proxy is a separate, deliberate choice and browses directly.)

---

## Proxy labels

Each proxy slot can have a **nickname** (e.g. `US West - Residential`, `Client A Datacenter`). Labels are:

- Typed in the italic amber field above the proxy line in the Config table
- Shown on the grid cell below the slot number
- Included in CSV/JSON exports
- Saved and restored in workspace files

---

## Batch operations

| Action | Keyboard | Description |
|--------|----------|-------------|
| Quick Launch | — | Apply toolbar proxy + URL to every slot |
| Verify All | `Ctrl+Shift+E` | Re-verify proxies on all live cells simultaneously |
| Reload All | `Ctrl+Shift+R` | Normal reload all live cells |
| Hard Reload All | `Ctrl+Shift+F5` | Reload ignoring cache |
| Mute all / Unmute all | — | Toolbar toggle (next to CPU · RAM) — also on the **Cells** menu |
| Export Results | — | File ▸ **Export Results…** — pick columns + format, save to file |

When a **table filter** is active, the Advanced table's batch actions scope to the
**shown** cells and say so (e.g. **Verify 3 filtered**, **Close 3 filtered**); with
no filter they target every live cell (**Verify All**). They're disabled when the
filter shows nothing.

### Keyboard: moving around the grid

The grid is keyboard-navigable. **Tab** into it once, then use the **arrow keys**
(and **Home** / **End**) to move the focus ring between cells (in display order);
**Alt + 1–9** jumps straight to that cell. The focused cell is the one your
cell-level shortcuts act on. **Ctrl + Enter** adds a cell; **Ctrl + Shift + Enter**
adds a row. In **Pages** mode the arrow / **PageUp/Down** keys flip pages; in
**Snap-scroll** they step one whole row / column.

---

## Mirror / Co-pilot mode

Toggle the **cursor button** in the toolbar (needs ≥ 2 live cells) to enter Mirror
mode — drive one cell and watch the rest follow. It's a *mode*, with rules:

- **One leader, the rest follow.** The leader cell gets a solid ring + **LEADER**
  pill; followers get a dashed ring. Click **Lead** on any follower (or click into
  it) to hand it the wheel.
- **Live cursor mirroring.** Move your mouse over the leader and a **ghost cursor
  glides** across every follower in real time — smoothed per-cell so it never
  stutters, mapped to each cell's own size so different viewports still line up.
- **Live scroll mirroring.** Scroll the leader and every follower scrolls in sync —
  streamed as a fraction of the scrollable range and eased per-cell, so different
  content heights still track the same relative position smoothly.
- **Click mirroring.** Click on the leader and every follower clicks the **same
  element** — captured by a CSS-path locator (not pixels), re-resolved in each
  cell's own layout, and delivered as a *trusted* input event so even sites that
  ignore synthetic clicks respond.
- **Typing mirroring.** Type into a field on the leader and the same text is typed
  into the matching field in every follower, replayed as trusted keystrokes.
- **Nav broadcast.** Back / Forward (toolbar) and Reload All apply to every cell at
  once.
- **Followers are input-locked.** While mirroring, clicks/scroll/keys on a follower
  don't touch its page — a click just promotes it to leader.

It mirrors **actions, not logins** — each cell keeps its own session, proxy, and
identity, so the same gesture runs through every proxy at once. Followers pause
their animation loop when idle, so it stays light even across many cells, and
mirror mode exits automatically if fewer than two cells remain.

**Current limits:** interactions inside **shadow DOM / iframes** and **IME /
paste** aren't mirrored yet, and there's no subset targeting (all followers
mirror). A click/keystroke that doesn't map to an element in a given cell is
simply skipped there.

---

## Exporting results

**File → Export Results…** opens a dialog where you choose exactly what to write,
then saves the per-cell results table to a file:

- **Columns** — a checkbox per column (Slot, Label, Proxy, Exit IP, Location, URL,
  Browser status, Proxy status), each with a tooltip explaining it.
- **Only live cells** — skip empty slots.
- **Format** — **CSV**, **TSV** (paste straight into Google Sheets / Excel), or
  **JSON** (a machine-readable array).

Click **Save to file…** and pick a destination (default filename
`panoptly-YYYY-MM-DD.{ext}`). Results are written to a file — there's no
copy-to-clipboard, since a full table can be large.

---

## Cell lifecycle

Every grid slot is **empty** (a dashed pad) or **active**. An **active** cell is one
of three sub-states: **parked**, **with a URL** (navigated/live), or **with no URL**
(launched but blank). Anything that acts on "all cells" — **Close**, bulk **Close**,
**Reset grid** — acts on every active cell, **parked ones included**.

```
empty ──launch──▶ live ◀──activate──▶ parked
  ▲                 │                    │
  └──close──────────┴────────close───────┘
```

- **Close (✕)** — destroys the cell and session completely (on a parked cell, drops its saved session)
- **Relaunch → Fresh** — clean in-memory session (no cookies, no cache)
- **Relaunch → Reuse** — recreates the browser on the existing `persist:` session
- **Park** — session preserved, browser suspended (~0 memory); the cell **keeps its
  slot** and shows an in-grid parked card. **A cell is only ever parked for one of two
  reasons:** you parked it manually, or the **memory governor** parked it under a
  specific condition (awake-cell cap reached, or a RAM / system-memory threshold
  breached). **Closing and reopening the app never parks** — live cells reopen live.
- **Activate** — remount the parked cell back into its slot (loads its last URL)
- **Delete** — drop the parked cell's saved session immediately

If a cell's browser process **crashes**, Panoptly auto-recovers it: it reloads the
renderer automatically with a growing delay between tries (default up to 2 retries,
starting at 3 s and doubling), so a one-off crash heals itself instead of leaving a
dead tile. A hard crash loop stops retrying after the limit, leaving the cell crashed
for a manual relaunch. Configure or disable this in **Settings → Performance →
Auto-recover crashed cells**.

---

## Parked cells (keep-in-place)

A parked cell **stays in the grid** — it holds its slot and renders an in-grid card
with its name, host, **why it was parked**, and **Activate** / **Delete** buttons. A
parked card spells out the exact reason:

- **Parked manually** — you used the per-cell or bulk Park control.
- **Memory governor · awake-cell cap reached** — names the cap and how many cells were
  running (e.g. *"Awake-cell cap of 8 reached (12 running)"*).
- **Memory governor · memory pressure** — names the breached threshold (e.g. *"RAM
  budget 4096 MB exceeded (4503 MB)"* or *"system memory over 85% (88%)"*).

**Activate** remounts the cell into its slot (loading its last URL); **Delete** drops
the saved session immediately. Both are also available in bulk from the Launch
split-button's dropdown menu (**Activate parked (N)** / **Delete parked (N)**).

---

## Audio

Each browser cell plays audio by default — Electron WebContentsViews are full Chromium renderers with standard Web Audio support.

With many cells running simultaneously this can get loud. Per-cell and global mute controls are available everywhere:

| Where | Control |
|-------|---------|
| Cell chrome | 🔊/🔇 button mutes/unmutes that cell |
| Grid overlay | `VolumeX` badge appears next to the `#N` slot number when muted |
| Config panel — Quick Actions | 🔊/🔇 button per table row |
| Config panel — batch ops | **Mute All** / **Unmute All** smart toggle |

Muted cells continue playing internally — the audio is suppressed at the Chromium level using `setAudioMuted()`. Unmuting restores audio instantly without reloading the page.

---

## Resource management

Running 20–30 live cells at once is heavy. The toolbar always shows live
**CPU · RAM**, and the optional per-cell **RAM/CPU** table columns break it down
per slot. For the big-grid workflow, **Mute all** is surfaced as a compact,
always-visible control next to **CPU · RAM** whenever cells are live — no need to
open the Advanced table or the View menu.

### Memory governor (optional)

**Settings → Performance → Memory governor** is an opt-in safety valve for large
grids (off by default). The governor is the **only** thing besides your own manual
Park control that ever parks a cell. Turn it on and set **Max awake cells**: once a
launch would push past that cap, the extra cells are **automatically parked**
(suspended, ~0 memory — Activate them from their in-grid card anytime). It only ever
parks, never silently re-launches, so it can't thrash. Separately, **RAM-usage
warning** shows a toast when total app memory crosses a megabyte threshold you set
(0 = off) — app memory is an approximate sum across processes, so treat it as "keep
memory *around* this," not a hard ceiling.

It also has two **pressure triggers** (both 0 = off): **Keep memory around (MB)**
parks one cell at a time when total app RAM stays over the budget, and **Park above
system memory %** does the same when the whole machine passes a threshold. Both are
deliberately conservative — they act only after a sustained (~10 s) breach, park a
single oldest cell, then wait out a cooldown before considering another, and they
**never auto-restore** (you Activate cells from their parked card when ready), so they
can't flap. Whenever the governor parks a cell, the cell's parked card **names the
exact condition that triggered it** (the cap value, or the breached RAM / system-%
threshold) — never just "the governor parked it."

---

## Rendering emulation

The toolbar action cluster has three rendering controls that apply to every live
cell (and to new cells launched while active):

| Control | Effect |
|---------|--------|
| **📱 Mobile** | iPhone user-agent + 390 × 844 device metrics (`enableDeviceEmulation`) |
| **🖥 Desktop** | Desktop user-agent (overrides a site's mobile redirect) |
| **Viewport** (`Auto` / `1280` / `1440` / …) | Render the page at a target width and **scale it to fit** the cell |

### Viewport emulation & scaling

The **Viewport** picker decouples the *rendered viewport width* from the cell's
pixel size — like the DevTools device toolbar:

- **Auto** — the page uses the cell's own width (default).
- **Preset / custom width** — the page lays out at, say, 1440 px and is scaled
  down (`scale = cellWidth ÷ targetWidth`, capped at 1) so a full desktop layout
  fits inside a small tile. Great for eyeballing how a site renders at desktop
  widths across many proxies at once.

The scale is recomputed automatically as cells resize. The chosen width is a
global default and persists across restarts.

**Per-cell override:** each cell's **⋯ overflow menu** has **Cell viewport…**
(Inherit / Auto / preset width) and **Cell zoom…** (50–200%), so one cell can run
a different viewport or zoom from the rest. (Per-cell location is planned.)

---

## Location override

The **Location** picker (globe button) makes every cell *appear* to be somewhere
else by overriding two browser signals:

- **Geolocation** — `navigator.geolocation` is spoofed to the chosen city's
  latitude / longitude (re-applied on every page load).
- **Locale** — the `Accept-Language` header is set to a matching language tag
  (e.g. `fr-FR` for Paris), taking effect on each cell's next request / reload.

Pick from a built-in list of major cities, or **Off** for the real location.
The choice is a global default and persists across restarts.

> **Important:** this overrides the *browser* location signal only. **IP-based
> geolocation still follows each cell's proxy exit IP.** For a fully consistent
> "I'm in Tokyo" story, align the proxy, the location override, and (coming soon)
> the timezone. Timezone overrides need a per-cell debugger that conflicts with
> the cell's DevTools, so they're tracked as a follow-up.

---

## Workspaces (save · open · export)

A **Workspace** is the one saved-arrangement concept — it replaces the old
separate "Session", "Proxy pool", and "Workspace" ideas. Save it to a file with
standard document commands, reopen it, or export a tailored copy to share.

**Standard document commands** (File menu):

| Command | Shortcut | Action |
|---------|----------|--------|
| **Save** | `Ctrl+S` | Re-save the whole workspace to the bound file — full and lossless, silent (like any editor). The **first** save (no bound file) opens the Save As dialog |
| **Save As…** | `Ctrl+Shift+S` | Opens the **field-selection dialog** (see below) — pick what to include, then choose a path; the workspace binds to it |
| **Open Workspace…** | `Ctrl+O` | Open a workspace file — cells that were **live** reopen **live** (relaunched immediately); only cells you had **parked** come back parked. The view/table layout + Tier-1 settings are applied too |

A saved workspace is a **complete, portable snapshot** (schema **v2**) — open it on
another machine and you resume exactly where you left off. It contains:

- **Per cell:** proxy **endpoint** (`host:port`, optional `user@`) + label, URL,
  session partition, **display name** (your rename + the frozen default `#`),
  **mute**, and **per-cell emulation overrides** (viewport / zoom / device).
- **View & table layout** (the "where you left off" chrome): which view
  (Grid/Split/Table), the split size, **sidebar widths + collapse state**, cell-chrome
  and proxy-label toggles, grid sizing + size, and your **table columns**
  (which are shown, their order and widths).
- **Behavioral settings** (Tier-1): launch, privacy, density, label modes, etc.
  **Machine-resource settings stay local** and never travel — the memory-governor
  RAM limits, window size, "restore on startup", and onboarding flag. (This is the
  VS Code / JetBrains two-tier model: a workspace from a 64 GB box can't force its
  memory caps onto your 16 GB laptop.)

Old **v1** files still open (the new fields just take their defaults).

**Save As…** and **File → Export Workspace…** share one **field-selection dialog**
(grouped *Cells & layout* / *App settings* chips, with a live "N cells × M fields"
preview). Save As writes a workspace file and binds it; Export writes a *tailored*
shareable copy. Tick exactly which fields travel (each has a tooltip). **All are on by
default, and your choice is remembered:**

| Field | Default |
|-------|---------|
| **Nicknames** (cell display names) | on |
| **Cell URLs** | on |
| **Proxy endpoints** (`host:port:user`) | on |
| **Proxy passwords** ⚠ *cleartext* | on |
| **Emulation & viewport** | on |
| **Session mode** | on |
| **App settings** (Tier-1) | on |

The grid layout, cells, and view/table layout always travel (so the file reopens);
untick a field to leave it out. Export… then writes a `*.panoptly-workspace.json` file.

> **By default, proxy passwords are NOT written** — they stay in the OS credential
> store (Electron `safeStorage`) and re-attach by `host:port:user` when a cell
> relaunches. On the same machine they re-hydrate automatically; on another machine
> you're prompted to re-enter them.
>
> ⚠ **Opt-in: "Proxy passwords"** embeds the secrets **in cleartext** in the export so
> it opens elsewhere with no re-entry. The dialog warns while it's ticked — anyone with
> the file can then read them, so use it only for files you trust.

If parked cells exist, a confirmation dialog appears before saving (non-lossy).

**Default location:** `%APPDATA%\Panoptly\sessions\`

If a save fails (disk full, read-only path) or a workspace file is corrupt or
invalid, Panoptly shows an error dialog instead of failing silently — and a
malformed file is rejected **before** the current grid is touched, so opening a
bad file never wipes your working session.

### Named workspaces (one-click)

**File → Workspaces** saves the current arrangement under a name and reopens it in
one click — no file dialog. It captures the same data as a saved Workspace (grid,
per-cell proxy endpoints/URLs, layout) in a main-owned store
(`%APPDATA%\Panoptly\workspaces.json`); cells that were live reopen **live**, just
like Open Workspace (only cells you had parked come back parked). Re-using a name
overwrites that workspace. (Named workspaces from an older build are migrated into
this store on first run.)

### Restore last session on startup

**Settings → General → Restore last session on startup** brings your last
arrangement back automatically the next time Panoptly launches. On every exit the
app snapshots the current grid (the same data as a saved workspace) to
`%APPDATA%\Panoptly\last-session.json`; with the setting on, that snapshot is
restored at startup. **Closing and reopening the app never parks a cell:** cells
that were live reopen **live** (relaunched immediately), and only cells you had
manually parked (or the memory governor parked) come back parked. **On by default**
so an accidental close is recoverable; turn it off in Settings. The launch bar's
current URL + proxies are also remembered and restored.

---

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Enter` | Add a cell (default name, no URL/proxy) |
| `Ctrl+Shift+Enter` | Add a row of cells |
| `Ctrl+S` | Save workspace (current file) |
| `Ctrl+Shift+S` | Save workspace as… |
| `Ctrl+O` | Open workspace |
| `Ctrl+Shift+E` | Verify all proxies |
| `Ctrl+Shift+R` | Reload all cells |
| `Ctrl+Shift+F5` | Hard reload all cells |
| `Ctrl+1` | Switch to 1×1 grid |
| `Ctrl+2` | Switch to 2×2 grid (default) |
| `Ctrl+3` | Switch to 3×4 grid |
| `Ctrl+6` | Switch to 5×6 grid (bulk) |
| `F1` | Open user guide |

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Shell | Electron 36 |
| Renderer | React 18 + TypeScript (strict) |
| Build | electron-vite + Vite 6 |
| UI components | Custom design system — CSS Modules over design-token CSS vars, on Radix UI headless primitives |
| Icons | `lucide-react` |
| Toasts | Custom toast store + renderer (`toast/Toaster.tsx`) |
| Packaging | electron-builder — portable Windows `.exe` |

Architecture constraints (enforced throughout):

- Main process owns every `WebContentsView` and `Session` — renderer sends intents over IPC only
- One isolated `session.fromPartition()` per cell — cookies and cache never leak between cells
- Proxy credentials supplied via `app.on('login')` only — never embedded in `proxyRules` strings
- Proxy passwords never cross IPC to the renderer (it sees `host:port` + label only); main keeps them in memory for the session. **At rest they live in the workspace file** — so a workspace is fully portable (open it on any machine and every cell reconnects), and a workspace file is **credential-bearing**: treat it like a password file. To hand one to someone else, use **Export…** and untick **Passwords** for a share-safe copy
- All IPC through `contextBridge` with `contextIsolation: true`, `nodeIntegration: false`
- A restrictive **Content-Security-Policy** on the packaged renderer (`default-src 'self'`; no remote/inline/eval scripts — the inline bootstrap is allowed by hash) as defense-in-depth

---

## Staggered batch launch

When **Launch all** fires with many cells, Panoptly uses a staggered batch strategy instead of launching all sessions simultaneously:

```
concurrency = 5 cells per wave
delay       = 300ms between waves

t = 0ms:    launch slots 0-4  (5 sessions in parallel)
t = 300ms:  launch slots 5-9
t = 600ms:  launch slots 10-14  …and so on
```

**Why this matters:** launching 30 proxy sessions at t=0 can:
- Trigger rate-limiting on shared proxy endpoints
- Cause the IP echo verification to exhaust free API quotas
- Spike memory as Chromium creates 30 new processes simultaneously

Navigate-only operations (no proxy/session change) fire immediately — they don't create new sessions so staggering isn't needed.

The concurrency and delay values are configurable in **Settings** (Launch) and persist with the settings store.

---

## Testing

The project uses **Vitest** for unit tests and **React Testing Library** for component tests. No Electron runtime is required to run the suite.

```bash
npm run test          # watch mode (re-runs on file save)
npm run test:run      # single pass (use in CI)
npm run test:ui       # Vitest browser UI at localhost:51204
npm run test:coverage # generate HTML coverage report in coverage/
```

### What is tested

| File | Cases | Covers |
|------|-------|--------|
| `shared/proxyParser` | 25 | Both proxy formats, boundary ports, invalid input, whitespace trimming |
| `shared/layout` | 17 | Even/uneven grids, gap math, custom weights, zero-dimension guards |
| `renderer/lib/cellStatus` | 5 | Browser-status color map (distinct colors, transparent empty, red error) and error background tint |
| `renderer/lib/exportData` | 21 | CSV RFC 4180 escaping, TSV tab replacement, JSON round-trip, liveOnly filter |
| `renderer/lib/proxyErrorMessages` | 14 | Per-error-type labels and actionable messages |
| `renderer/lib/gridPresets` | 8 | Structure integrity, ordering, no duplicates, one 'default' tag |
| `renderer/components/CellChrome` | 20 | Render, URL bar, nav buttons, IP copy, mute toggle, close |
| `renderer/components/ParkedTray` | 9 | Null on empty, count badge, expand/collapse, remount/destroy calls |

### Test structure

Unit/component tests are co-located in `__tests__/` folders next to the code they
cover (the React Testing Library convention), discovered via `src/**/__tests__/**`:

```
src/
  test-setup.ts                        # @testing-library/jest-dom + window.panoptly mock
  shared/__tests__/
    proxyParser.test.ts
    layout.test.ts
  main/__tests__/
    settingsSchema.test.ts
  renderer/src/
    __tests__/CellChrome.test.tsx
    lib/__tests__/
      cellStatus.test.ts
      exportData.test.ts
      proxyErrorMessages.test.ts
      gridPresets.test.ts
```

### Performance tests

`src/shared/__tests__/layout.perf.test.ts` contains timing regression tests — `computeLayout` must complete a 300-cell (10×30) grid in under 5ms averaged over 100 runs. These run as part of the standard test suite.

### What is not tested (yet)

- **Electron main process IPC handlers** — require a live Electron runtime; suited for Playwright E2E tests in a future pass
- **App.tsx / ConfigPanel** — large stateful components; planned once the component API stabilises
- **Session save/load** — requires `fs` and `dialog` mocks; planned for integration tests

---

## Development notes

**Developer Mode (Windows):** required once to allow symlink creation during `npm run build:win`. Enable in Settings → System → For Developers → Developer Mode.

**`node_modules/electron/`** may be missing `package.json` if the install was interrupted. The build scripts regenerate it automatically; if you see `Cannot find module 'electron/package.json'`, run `node scripts/generate-icon.js` to trigger the fix.
