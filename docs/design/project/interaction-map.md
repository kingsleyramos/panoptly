# Panoptly — Interaction Map

> Exhaustive click-by-click reference. For **every** interactive element: what triggers it, and exactly what happens (what opens, what changes, what closes, what toast fires). Read alongside `engineering-handoff.md` (which has the flows + modal contents in prose). Format per row: **Element → Result.**
>
> Conventions: "opens X" = X overlay/popover appears; "→ state" = updates app state in place; "toast: …" = a Toast fires; "closes on" = how the surface dismisses. All popovers close on outside-click or re-clicking their trigger unless noted. All modals close on ✕, backdrop click, and Esc.
>
> **Icons are Lucide.** Glyphs below (↻ ⤢ ⏸ ✕ ⊙ ◆ …) are shorthand for the app's Lucide semantic icons
> (ReloadIcon, SoloIcon, ParkIcon, CloseIcon, MirrorLeaderIcon, OverrideMarkIcon, …) — see `readme.md`
> §Iconography. The former Unicode-glyph convention is retired.
>
> **Grid sizing / cell model:** the grid-sizing dropdown, cell-state model (empty pad vs active / no-URL vs URL), compaction, append, the Cells sheet, and Reset grid follow [`grid-sizing-redesign.md`](grid-sizing-redesign.md) (esp. §15). This map reflects that model; it supersedes the old Fit/Horizontal/Vertical/Free + grid-shrink-confirm rows.

---

## 1. Title bar / toolbar

| Element | Result |
|---|---|
| Traffic lights (macOS) / min·max·close (Windows) | Window controls (OS-level). Close on Windows hovers red. |
| Workspace brand menu (green dot + name + ▾) | Opens the **workspace menu** (New session, Save, Save As…, Open…, Export Workspace…, Export Results…, Copy exit IPs, label modes, Full screen, Help, Quit). Green dot = live; name defaults to "Untitled". |
| **Launch** (split button) | The main button opens the **Cells sheet** (§7.1). Its **chevron** (`launch-menu`) opens a menu → **Activate parked (N)** / **Delete parked (N)** / **Reset grid…** (→ confirm → closes every cell, §7.16). |
| **Verify** (IconButton, VerifyIcon) | Tooltip: “Verify all cells — re-test every cell's proxy.” Re-tests every cell; cells briefly verify → refresh exit IP, geo, latency, leak checks. toast: progress then summary. |
| **Reload / Cancel** (IconButton, ReloadIcon ↔ CloseIcon) | Reloads every live cell (→ loading → live). While a batch is loading it becomes a Cancel (tooltip “Loading N — M done. Click to cancel”). |
| **Mute** (IconButton, MuteIcon/UnmuteIcon) | Mutes/unmutes every live cell (each footer shows a MUTE badge) with an Undo toast. Disabled (dim) when there are no live cells. |
| Search field — **focus** | Opens the **search dropdown** in empty state (field chips + TRY examples). |
| Search field — **type** | Live-filters; dropdown switches to results / no-match. |
| Search field — **Enter** | Applies the query as a grid filter; dropdown closes; scope bar shows `⌕ N of M` chip. |
| Search field — **Esc** | Clears the query; closes dropdown. |
| Search ✕ (clear) | Clears query, keeps focus, dropdown returns to empty/tips state. |
| Search result row | Selects that cell (inspector updates), closes dropdown, scrolls cell into view. |
| Search "TRY" example chip | Pre-fills the query with that example → results update. |
| Search "Clear search" (no-match) | Clears query. |
| **Emul** pill | Opens the **emulation popover** (§2). Label shows a summary (e.g. "Mobile · 375px · US"). |
| **Mirror** pill | Toggles mirror mode. ON → this becomes leader, live cells become followers; pill goes accent + "Mirror · N" and reveals ← / → nav arrows. OFF → all cells independent. Disabled with < 2 live cells. toast on each. |
| **Settings** (IconButton, SettingsIcon) | Opens **Settings** modal (§7.6). |
| **Fullscreen** (IconButton) | Toggles full screen (non-mac). |

### 2. Emulation popover (from Emul pill)
| Element | Result |
|---|---|
| Render mode (Auto / Mobile / Desktop) | → selected device mode for the Apply scope. |
| Viewport width (preset row or custom input) | → selected viewport width (px); active preset gets an accent border. |
| Location (Auto / city list) | → selected location + locale + timezone ("Auto" = match each proxy). |
| **Apply** | Applies the emulation to the scoped cells; closes the popover. toast: "Emulation applied to N cells…". |

---

## 3. View Bar

| Element | Result |
|---|---|
| **Grid / Split / Table** segmented | Switches the main view (in place). **Grid** = cell grid only. **Table** = dense rows only. **Split** = table pane on top + grid below, divided by a draggable horizontal bar (see §7 split divider). Picking Grid also re-opens the inspector. |
| **⬇ Export…** | Opens **Export cell data** modal (§7.13). |
| **▦ `<mode>` ▾** (grid/split only) | Opens the **grid sizing & scroll** menu: **Fit** (one screen, no scroll) / **Pages** (flip whole C×R screens with a pager) / **Snap-scroll** (scroll, snapping to whole rows/columns). Pages & Snap-scroll add a **Direction** toggle (`↓ Vertical` / `→ Horizontal`). No size steppers; no drag-to-resize. |
| Grid preset `1×1 / 3×3 / 4×4 / 6×5` | Sets the **per-screen window** (cols × rows), not a capacity. Applies immediately and never orphans cells (no auto-park) — they just re-page / re-scroll. |
| **Custom…** | Opens the **Grid picker** modal (§7.2) — also sets the per-screen window. |
| **Columns ▾** (table view only) | Opens the **Column visibility** modal (§7.4). |
| **Sort: `<field>` ▾** | Opens the **sort Menu** (Nickname / Status / Latency / Geo / CPU…). Picking a row → re-sorts, closes. |
| **Filter ▾** | Opens the **filter panel** (§4). Badge shows active filter count. |
| Active-filter chip `⌕ N of M` ✕ | Clears all filters. |
| **Label: `<mode>` ▾** | Opens the **label Menu** (IP+URL / Nickname / Proxy / Latency…). Picking → changes every cell's footer label, closes. |
| **Select** (SelectModeIcon) | Enters **select mode**: checkboxes appear on cells, bulk-action bar slides up (§7.10). Toggles to "Done" styling. |
| Status legend (Live/Loading/Idle/Dead/Crashed counts) | Display-only tallies; each = dot + count + label. **Proxy fail** appears only when > 0; **Leak** appears (pulsing red) only when > 0; `⏸ N parked` trails after a divider. |
| **?** | Opens the **Status legend** modal (§7.9). |

### 4. Filter panel (from Filter ▾)
| Element | Result |
|---|---|
| Status chip (Live/Loading/Idle/Dead/Crashed/Direct) | Toggles that status in/out of the filter → grid updates live. |
| Geo input + chips | Filters by city/country; chips are one-tap presets. |
| Exit IP input + chips | Filters by exit IP (mono). |
| URL/domain input + chips | Filters by current URL. |
| Proxy host input | Filters by proxy host (mono). |
| **✕ Clear all** (header, when active) | Removes every filter. |

---

## 5. Left rail

| Element | Result |
|---|---|
| Collapse chevron `‹` | Collapses rail to 26px strip; chevron flips to `›` to expand. |
| Workspace name (Input) | Inline-edit the active workspace name. |
| **New session** | Starts a fresh session/workspace. |
| Proxy pool row | Selects/scopes that pool (highlights). |
| **New pool** | Adds a proxy pool (name + default type + the paste editor below). |
| Proxy editor (textarea) | Paste/edit the pool's proxy lines. |

> Parked cells are **not** in the rail — they stay in the grid/table as parked tiles (Activate / Delete), and
> the Launch chevron menu offers "Activate parked (N)" / "Delete parked (N)". Workspace management lives in the
> toolbar **workspace brand menu** (§1), not a rail card.

---

## 6. Cell card (grid) — per cell

| Element | Result |
|---|---|
| Card body (click) | Selects the cell → inspector shows it; card gets accent border + glow. |
| Nick (click) | Inline-edit the nickname (Enter/blur commits). toast on rename. |
| Status dot | Display-only (color = status). |
| ↻ reload | Reloads the cell (→ loading → live/dead). |
| ⤢ solo | Opens **Solo view** for this cell (§7.8). |
| 🔊 / 🔇 mute | Toggles mute; footer MUTE chip appears/clears. |
| ⏸ park | Parks the cell → moves to rail PARKED, slot frees. toast with Undo. |
| ✕ close | Closes the cell; the remaining cells **pack forward** to fill the gap (empties only ever trail). toast with Undo. |
| Exit IP (footer, click) | Copies exit IP to clipboard. toast: "Copied 198.51.100.x". |
| Dead state **Reload** button | Retries the cell. |
| Crashed state | Auto-recovers (shows attempt N / backoff); no click needed. |
| Empty **pad** — lead (first after the last cell) | Shows **+ Add cell** → appends an active no-URL cell (default name) and focuses it. Other pads are non-interactive. (`Ctrl+Enter` does the same; `Ctrl+Shift+Enter` adds a row.) |
| Select-mode checkbox | Toggles cell into the bulk selection. |

---

## 7. Table view — per row

| Element | Result |
|---|---|
| Row (click) | Selects the cell (inspector updates); row highlights. |
| Column header resize handle (drag) | Resizes the column; persists locally. |
| Nickname cell (click) | Inline-edit nickname. |
| Proxy cell (click) | Inline-edit proxy (host:port:user:pass auto-parses); shows pending dot until applied. |
| URL cell (click) | Inline-edit URL; pending dot until navigated. |
| Exit IP cell (click) | Copies exit IP. |
| Row ↻ / mute / ⤢ / ⏸ / ✕ | Same as the cell-card actions above. |
| Split divider (drag) | Resizes the table/grid split. |

---

## 8. Right inspector

| Element | Result |
|---|---|
| Collapse chevron `›` | Collapses inspector to 26px strip; `‹` to expand. |
| **← Back / → Fwd** | Browser history nav for the selected cell. |
| **↻ Reload ▾** | Opens the **reload-escalation Menu**: Normal reload / Hard reload (bypass cache) / Clear cookies + reload / Clear all storage + reload (danger). Picking runs it, closes menu. |
| **⤢ Solo** | Opens Solo view (§7.8). |
| **mute** | Toggles mute on the cell. |
| **⏸ Park** | Parks the cell. |
| **⊙ Start mirror from this cell** (when mirror off) | Turns on mirror with this cell as leader. toast. |
| **⟰ Promote to leader** (when cell is follower) | Makes this the leader; old leader becomes follower. toast. |
| Leader status box **Exit** | Ends mirror mode. toast. |
| Section header (LIVE PAGE / PROXY VERIFICATION / PROXY / IDENTITY & EMULATION / SESSION & RESOURCES) | Toggles that accordion section open/closed (chevron rotates). |
| PROXY VERIFICATION status block | Display-only; shows one of **WORKING** (green) / **DIRECT** (amber) / **REAL IP EXPOSED** (red) / **DOWN** (red) / **VERIFYING…** (dim), plus exit IP, geo, latency, and the checks list. |
| PROXY VERIFICATION **ⓘ** (InfoIcon) | Tooltip explains the current verify state (e.g. WORKING = "Traffic exits through the proxy and exit IP differs from real IP"). |
| PROXY VERIFICATION **Re-test** | Re-runs proxy verification for this cell; status block + checks refresh. |
| Verification exit IP (click) | Copies exit IP. |
| PROXY **Edit** | Reveals/enables the host/user/password inputs. |
| Proxy password **Show/Hide** | Toggles password visibility. |
| Proxy copy ⎘ | Copies the proxy string. |
| IDENTITY geolocation **Change** | Opens an inline **geo picker** (search + preset list). |
| Geo picker preset row | Sets this cell's geolocation. |
| Geo picker **Apply to all live** | Applies the geo to all live cells. |
| Geo picker **Cancel** | Closes the picker. |
| ◆ override marker | Display-only (value differs from global default). |

---

## 9. Status bar

| Element | Result |
|---|---|
| Governor button ("Memory N live running" / "N/M", click) | Expands the memory-governor detail panel (status bar grows); chevron flips. Click again to collapse. |
| **Relaunch N failed** (when any failed) | Relaunches the failed cells. |
| **Fail-closed** / **Fail-open** | Display-only; tooltip explains proxy fallback behavior (Fail-open only when direct fallback is enabled). |
| **WebRTC guard on** / **off** | Display-only; tooltip explains the WebRTC leak guard. |
| CPU / RAM | Display-only live totals; RAM shows a small budget bar. |

---

## 10. Overlays — open triggers, internal actions, and what closes them

> All modals also close on backdrop click + Esc. Listed below: each modal's **buttons** and what they do.

### 7.1 Cells sheet — *opened by: Launch (main button), onboarding cards*
> **Pre-filled from the current grid** — one line per cell, in grid order — so it is both the roster
> view and the bulk editor. Layout: **toolbar** → **three paste columns** (Labels · URLs · Proxies) →
> **preview table** → **footer**.

**Toolbar**
| Element | Result |
|---|---|
| GRID **Keep current / R × C** | Keep current = leave the per-screen window unchanged. R × C reveals manual cols × rows inputs (sets the window). |

**Paste columns (Labels · URLs · Proxies — line-numbered, pre-filled from the grid)**
| Element | Result |
|---|---|
| Any textarea (typing) | Re-parses live → preview table + footer summary update. |
| Line ↔ cell | Line *i* maps to cell *i*. An **interior** blank line is an **active no-URL cell with a default name**; **trailing** blank lines are ignored (they are the trailing empty pads). No shifting up. |
| Editing a line | Changes that cell (see Apply). Add lines at the bottom to append new cells. |
| Proxies / URLs **?** tooltips | Proxy: HTTP/HTTPS/SOCKS4/SOCKS5, credentials optional. URL: a single URL applies to every row; otherwise URLs pair line-by-line. |

**Apply behavior (line *i* → cell *i*)**
| Behavior | Result |
|---|---|
| Edited line (maps to an existing cell) | Updates only the **changed** fields: proxy change **relaunches**; URL-only change **navigates**; label change **renames**. An untouched (redacted) proxy keeps its credentials. |
| Extra line (beyond the current cells) | **Appends** a new cell at the end. |
| Blank / removed line | **Never** closes a cell (close from the grid). |

**Preview table** — columns `# · LABEL · URL · PROXY · TYPE · GEO · STATUS`
| Element | Result |
|---|---|
| Rows | One per line — **row N ↔ line N** (interior blanks shown as default-named, no-URL rows). |
| STATUS (before verify) | Parse-time: `ready`, `invalid`, `duplicate`, or `no URL`. |
| STATUS (after Verify proxies) | Live probe per proxy: `live · Nms`, `slow · Nms`, `unreachable`, or `timed out`. |

**Footer**
| Element | Result |
|---|---|
| Summary line (mono) | `N URLs · N proxies · N labels · N cells` plus status tallies. |
| **Verify proxies** | Runs the per-proxy probe; GEO + STATUS resolve to live results. |
| **Clear all** | Empties the sheet's three columns ONLY — does **not** touch the grid. |
| **Cancel** | Closes, no changes. |
| **Apply** | Applies the in-place edits + appends, closes the sheet. |

### 7.2 Grid picker — *opened by: Custom…*
| Element | Result |
|---|---|
| Cols / rows inputs | → the **per-screen window** readout (not a capacity). |
| Save preset | Adds the current size to scope-bar presets. |
| Preset delete | Removes a saved preset. |
| **Cancel** | Closes unchanged. |
| **Apply** | Sets the per-screen window. Applies immediately — never orphans cells (they re-page / re-scroll). |

### 7.3 Grid shrink confirm — *REMOVED*
C×R is the per-screen window, not a capacity, so shrinking the grid never orphans cells — they just
re-page / re-scroll. There is no shrink confirm (and no auto-parking). See **§7.16** for the new
**Reset grid** confirm (the only destructive grid dialog).

### 7.4 Column visibility — *opened by: Columns ▾ (table)*
| Element | Result |
|---|---|
| Column checkbox | Shows/hides that table column live. |

### 7.5 Workspace menu — *opened by: the toolbar workspace brand menu (§1)*
| Element | Result |
|---|---|
| New session | Starts a fresh workspace. |
| Save / Save As… | Saves the workspace (Save As… → Export Workspace, §7.14). |
| Open Workspace… | Loads a workspace from a file. |
| Export Workspace… / Export Results… | Opens §7.14 / §7.13. |
| Copy exit IPs / label modes / Full screen / Help / Quit | Utility actions. |

### 7.6 Settings — *opened by: ⚙*
| Element | Result |
|---|---|
| Default URL / cell density / default session / default grid size | → defaults state. |
| Restore-last-session Toggle | → setting. |
| Concurrency / inter-launch delay Sliders | → launch tuning. |
| WebRTC guard / clear cookies / block images / proxy-enforcement / **allow direct fallback (DANGER)** Toggles | → privacy settings. |
| Auto-recovery Toggle + max-retries segmented | → crash-recovery policy. |
| Max-awake / RAM-budget Sliders | → memory governor. |
| Verification endpoint input | → the IP-echo service URL. |
| **Cancel** / **Save settings** | Discards / persists, closes. |

### 7.7 Onboarding — *opened by: first run, or from Save menu*
| Element | Result |
|---|---|
| Same URL · all cells | Broadcast-launch flow. |
| Import list | Opens the Cells sheet. |
| Set up proxies first (RECOMMENDED) | Focuses the rail proxy-pools setup; closes onboarding. |
| Start blank | Closes to an empty workspace. |

### 7.8 Solo view — *opened by: ⤢ on any cell/inspector*
| Element | Result |
|---|---|
| Nick (click) | Inline rename. |
| Proxy (click) | Inline edit proxy; relaunches to apply. toast. |
| ← / → / ↻ | Nav back/forward/reload. |
| Mute | Toggles mute. |
| **⤡ Exit** | Returns to grid/table. |

### 7.9 Status legend — *opened by: ?*  → read-only reference; closes on ✕/backdrop/Esc.

### 7.10 Bulk-action bar (select mode) — *opened by: ▤ Select*
| Element | Result |
|---|---|
| Quick-pick chips (all / live / dead / …) | Selects that subset. |
| Bulk action buttons (reload / mute / park / close / verify / emulate) | Runs on every selected cell. toast. |
| **Done** | Exits select mode; bar slides away. |

### 7.11 Toasts | Element | Result | |---|---| | Action link (e.g. Undo) | Reverses the action. | | ✕ | Dismisses the toast. | (auto-dismiss after a few seconds.)

### 7.12 New pool — *added from the rail "New pool"* | name + default type + the paste editor → adds the pool to the rail.

### 7.13 Export Results — *opened by: Export… (View Bar / workspace menu)*
| Element | Result |
|---|---|
| Column checkboxes (Status/Label/Proxy/Exit IP/Geo/Latency/URL/Page title) | → which columns; the summary line updates. |
| "Only live cells" checkbox | → skip empty slots. |
| Format RadioGroup CSV/TSV/JSON | → output format. |
| (proxy column included) | Red Banner: cleartext credentials, treat file as secrets. |
| **Cancel** / **Save to file…** | Closes / writes the file. |

### 7.14 Export Workspace — *opened by: Export Workspace… / Save As… (workspace menu)*
| Element | Result |
|---|---|
| Grouped chip toggles (Cells & layout / App settings) | → what's included; the "Preview: N cell(s) × M field(s)" line updates. |
| **Passwords** chip (DANGER) | Ticking it turns the chip red and shows a cleartext-password warning Banner; unticked = passwords stay in the credential store. |
| **Cancel** / **Export…** (or **Save As…**) | Closes / writes the file. |

### 7.15 Missing credentials — *opened by: opening a shared workspace w/o stored passwords*
| Element | Result |
|---|---|
| Per-proxy password input | Enters the password for that `username@host:port`. |
| **Skip** | Closes; cells stay parked until credentials are added. |
| **Save passwords** | Saves to the OS credential store and uses the cells. |

### 7.16 Reset grid confirm — *opened by: Launch chevron → Reset grid…*
| Element | Result |
|---|---|
| Body | "Reset grid?" — states how many cells will close and that it can't be undone. |
| **Cancel** | Closes, nothing changes. |
| **Reset grid** (danger) | Closes **every cell** (active + no-URL). Nothing else changes — workspace name, settings, parked cells, and saved sessions are untouched. |

---

## 11. Global close/dismiss rules

- **Modals (z-50/60):** ✕ button, backdrop click, Esc.
- **Popovers / dropdowns (z-35/36):** outside-click, re-click trigger, or selecting an item.
- **Search dropdown:** blur (outside-click), Esc, or picking a result.
- **Solo view / bulk bar / select mode:** their explicit Exit/Done control.
- **Toasts:** auto-timeout or ✕.
- Only one modal-class overlay is open at a time, except confirmations (z-60) which stack over an open modal.
- Any modal / dropdown / popover hides the native cell views while open (built into the overlay primitives), so it is never occluded; they restore on close.
