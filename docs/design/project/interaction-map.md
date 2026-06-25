# Panoptly — Interaction Map

> Exhaustive click-by-click reference. For **every** interactive element: what triggers it, and exactly what happens (what opens, what changes, what closes, what toast fires). Read alongside `engineering-handoff.md` (which has the flows + modal contents in prose). Format per row: **Element → Result.**
>
> Conventions: "opens X" = X overlay/popover appears; "→ state" = updates app state in place; "toast: …" = a Toast fires; "closes on" = how the surface dismisses. All popovers close on outside-click or re-clicking their trigger unless noted. All modals close on ✕, backdrop click, and Esc.
>
> **Grid sizing / cell model:** the grid-sizing dropdown, cell-state model (empty pad vs active / no-URL vs URL), compaction, append, the Cells sheet, and Reset grid follow [`grid-sizing-redesign.md`](grid-sizing-redesign.md) (esp. §15). This map reflects that model; it supersedes the old Fit/Horizontal/Vertical/Free + grid-shrink-confirm rows.

---

## 1. Title bar / toolbar

| Element | Result |
|---|---|
| Traffic lights (macOS) / ─ □ ✕ (Windows) | Window close/min/max (OS-level). ✕ on Windows hovers red. |
| Workspace name `ops-pool-3` | No-op label. The blue dot = unsaved changes indicator (visual only). |
| Workspace name area (rail card ▾) | See §3 — opens Save/Workspaces. |
| **Launch** (split button) | The main button opens the **Cells sheet** (§7.1). Its **chevron** (`launch-menu`) opens a menu → **Reset grid…** → confirm → closes every cell (§7.16). |
| **Verify all** | Tooltip: “Re-test every cell's proxy — refreshes exit IP, geo, latency, and the leak checks.” Re-tests every cell; cells briefly show verifying → refresh exit IP + verification. toast: “Verifying N cells…” (progress) then a summary toast. |
| **Reload all** | Tooltip: “Reload the current page in every live cell.” Reloads every live cell (status → loading → live). toast: “Reloading N live cells…”. |
| **Mute all** | Toggle. Tooltip: “Mute / Unmute audio in all live cells” (“No live cells to mute” when none). Click mutes every live cell (each footer shows a MUTE chip) and the button flips to **Unmute all** (amber) with an Undo toast; click again unmutes (info toast). Disabled (dim) when there are no live cells. |
| Search field — **focus** | Opens the **search dropdown** in empty state (field chips + TRY examples). |
| Search field — **type** | Live-filters; dropdown switches to results / no-match. |
| Search field — **Enter** | Applies the query as a grid filter; dropdown closes; scope bar shows `⌕ N of M` chip. |
| Search field — **Esc** | Clears the query; closes dropdown. |
| Search ✕ (clear) | Clears query, keeps focus, dropdown returns to empty/tips state. |
| Search result row | Selects that cell (inspector updates), closes dropdown, scrolls cell into view. |
| Search "TRY" example chip | Pre-fills the query with that example → results update. |
| Search "Clear search" (no-match) | Clears query. |
| **EMUL** pill | Opens the **emulation popover** (§2). |
| **Mirror** pill | Toggles mirror mode. ON → this becomes leader, live cells become followers; pill goes accent + pulsing dot + "Mirror · N followers". OFF → all cells independent. toast on each. |
| **⚙** settings | Opens **Settings** modal (§7.6). |
| Dark / Light tabs | Switches `theme` (instant re-theme). |

### 2. Emulation popover (from EMUL pill)
| Element | Result |
|---|---|
| Device type tab (Desktop/Mobile/Tablet/None) | → selected device for the Apply scope. |
| Viewport preset row | → selected viewport (active row gets accent border). |
| Custom width input | → custom viewport width (px). |
| Location/locale search | Filters the geo preset list below. |
| Geo preset row | → selected location + locale + timezone. |
| Scope toggle (All cells / Selected) | → which cells Apply targets. |
| **Apply** | Applies device+viewport+geo to the scoped cells; closes popover. toast: "Emulation applied to N cells…". |

---

## 3. Scope bar

| Element | Result |
|---|---|
| **⊞ Grid / ◫ Split / ☰ Table** segmented | Switches the main view (in place). **Grid** = cell grid only. **Table** = dense rows only. **Split** = table pane on top + grid below, divided by a draggable horizontal bar (see §7 split divider). Picking Grid also re-opens the inspector. |
| **⬇ Export…** | Opens **Export cell data** modal (§7.13). |
| **▦ `<mode>` ▾** (grid/split only) | Opens the **grid sizing & scroll** menu: **Fit** (one screen, no scroll) / **Pages** (flip whole C×R screens with a pager) / **Snap-scroll** (scroll, snapping to whole rows/columns). Pages & Snap-scroll add a **Direction** toggle (`↓ Vertical` / `→ Horizontal`). No size steppers; no drag-to-resize. |
| Grid preset `1×1 / 3×3 / 4×4 / 6×5` | Sets the **per-screen window** (cols × rows), not a capacity. Applies immediately and never orphans cells (no auto-park) — they just re-page / re-scroll. |
| **Custom…** | Opens the **Grid picker** modal (§7.2) — also sets the per-screen window. |
| **Columns ▾** (table view only) | Opens the **Column visibility** modal (§7.4). |
| **Sort: `<field>` ▾** | Opens the **sort Menu** (Nickname / Status / Latency / Geo / CPU…). Picking a row → re-sorts, closes. |
| **Filter ▾** | Opens the **filter panel** (§4). Badge shows active filter count. |
| Active-filter chip `⌕ N of M` ✕ | Clears all filters. |
| **Label: `<mode>` ▾** | Opens the **label Menu** (IP+URL / Nickname / Proxy / Latency…). Picking → changes every cell's footer label, closes. |
| **▤ Select** | Enters **select mode**: checkboxes appear on cells, bulk-action bar slides up (§7.10). Toggles to "Done" styling. |
| Status counters (Live/Loading/…) | Display-only tallies. |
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
| Workspace card ▾ | Opens **Save/Workspaces** modal (§7.5). |
| Proxy pool row | Selects/scopes that pool (highlights). |
| **+ New pool…** | Opens the **New pool** modal (§7.12). |
| Parked row checkbox | Selects that parked cell → reveals "↩ Restore N / ✕ Discard N" buttons. |
| Parked row ↩ | Restores that cell to the grid (status → loading). toast: "Restored …". |
| Parked row ✕ | Discards that parked cell. toast with Undo. |
| PARKED "↩ All" | Restores all parked cells. |
| PARKED "✕ All" | Discards all parked. toast with Undo. |
| "↩ Restore N" (selection) | Restores selected parked cells. |
| "✕ Discard N" (selection) | Discards selected parked cells. |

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
| PROXY VERIFICATION **Re-test** | Re-runs proxy verification for this cell; status block + checklist refresh. |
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
| **Gov · 16/19 awake** (click) | Expands the memory-governor detail panel (status bar grows); chevron flips. Click again to collapse. |

---

## 10. Overlays — open triggers, internal actions, and what closes them

> All modals also close on backdrop click + Esc. Listed below: each modal's **buttons** and what they do.

### 7.1 Cells sheet — *opened by: Launch (main button), onboarding cards*
> **Pre-filled from the current grid** — one line per cell, in grid order — so it is both the roster
> view and the bulk editor. Layout: **toolbar** → **three paste columns** (Labels · Proxies · URLs) →
> **preview table** → **footer**.

**Toolbar**
| Element | Result |
|---|---|
| GRID **Keep current / R × C** | Keep current = leave the per-screen window unchanged. R × C reveals manual cols × rows inputs (sets the window). |

**Paste columns (Labels · Proxies · URLs — line-numbered, pre-filled from the grid)**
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

**Preview table** — columns `# · LABEL · PROXY · URL · TYPE · GEO · STATUS`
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

### 7.5 Save / Workspaces — *opened by: workspace card ▾*
| Element | Result |
|---|---|
| New workspace | Starts a fresh workspace. |
| New window | Opens another workspace window. |
| Onboarding entry | Re-opens onboarding. |
| Named workspace row | Loads that workspace. |
| Rename / delete | Edits the workspace list. |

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
| Import list | Opens Import sheet. |
| Set up proxies first (RECOMMENDED) | Opens Settings; closes onboarding. |
| Skip for now | Closes to empty workspace. |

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

### 7.12 New pool — *opened by: + New pool…* | name + proxy fields → **Create** adds the pool to the rail; **Cancel** closes.

### 7.13 Export cell data — *opened by: ⬇ Export…*
| Element | Result |
|---|---|
| Format CSV/TSV/JSON | → output format. |
| Scope | → which cells. |
| Column checkboxes | → which columns; preview updates. |
| (proxy column included) | Red ⚠ Banner: treat file as secrets. |
| **Cancel** / **Export …** | Closes / writes the file. |

### 7.14 Export workspace
| Element | Result |
|---|---|
| Format | → output format. |
| Cells & layout / app-settings field checkboxes | → what's included. |
| "Limit to current filter" checkbox | → restrict to filtered cells. |
| (include passwords) | Red ⚠ Banner; excluded → green ⚷ reassurance. |
| **Cancel** / **Export …** | Closes / writes the file. |

### 7.15 Missing credentials — *opened by: opening a shared workspace w/o stored passwords*
| Element | Result |
|---|---|
| Per-proxy password input + Show/Hide | Enters the password. |
| **Keep cells parked** | Closes; cells stay parked (no creds). |
| **Save to credential store → restore cells** | Saves to OS credential store; restores cells. |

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
