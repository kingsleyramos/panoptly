# 02-screens · 06 Table view & Split view

Evidence: [28-table-live--dark.png](../screenshots/28-table-live--dark.png), [32-table-empty--dark.png](../screenshots/32-table-empty--dark.png), [29-split-view--dark.png](../screenshots/29-split-view--dark.png).

The table is strong: 15 columns with visibility/order/width control, inline editing, filter facets, row↔tile hover sync, and a unified bottom bulk bar in select mode. Split (table over live grid with a draggable divider) works and persists. Findings:

---

### TBL-01 · Committing a proxy edit on blur relaunches the cell
- **Severity**: Major
- **Location**: [TableView.tsx](../../src/renderer/src/table/TableView.tsx) L106–135 (`EditableCell` commits on blur) + L447–456 (proxy commit → `c.launch(...)`)
- **Problem**: Clicking into the Proxy cell, changing anything, then clicking anywhere else **relaunches that cell through the new proxy** — dropping its session state — with no Enter, no confirm, no toast. Blur-commit is fine for a label; for an action that tears down a live browser it turns a stray click into data loss. (URL cells navigate on blur too — less destructive but same surprise.)
- **Recommendation**: For proxy (and URL) cells, commit on **Enter only**; on blur, revert and flash the cell border amber for 300ms so users learn the rule. Keep blur-commit for Label. `EditableCell` already takes per-instance props — add `commitOnBlur?: boolean`.
- **Effort**: S

### TBL-02 · Empty table is a bare header with a ghost row
- **Severity**: Minor
- **Location**: [TableView.tsx](../../src/renderer/src/table/TableView.tsx) L334–345, 539–545; screenshot 32
- **Problem**: With no cells, Table view is column headers + a faint "+ Add cell" row in an ocean of empty rows-area. Nothing explains that rows appear per cell or points at Launch. (A user whose persisted view was Table sees this as their opening screen.)
- **Recommendation**: Add an empty-state block under the header when `rows.length === 0 && !filterActive`: "No cells yet. **Launch** a list or **+ Add cell** to start." reusing the same copy family as the grid's lead pad (ONB-01).
- **Effort**: S

### TBL-03 · Facet filters that match nothing show… nothing
- **Severity**: Minor
- **Location**: [TableView.tsx](../../src/renderer/src/table/TableView.tsx) L529–538 — the "No cells match" row requires `filterText.trim()`, but facet filters from the Filter popover set `filter.*` without `filterText`
- **Problem**: Apply a status/location/IP facet that matches zero rows and the table just goes empty (and, since `filterText` is empty, the "+ Add cell" ghost row still shows). It looks like the cells were deleted, with no "0 matches" message and no clear-filter affordance in view.
- **Recommendation**: Change the condition to `filtered.length === 0 && (filterText.trim() || filterCount(filter) > 0)` and have "Clear filter" also reset the facet filter (today it only clears text — it calls `onClearFilter` = `setFilterText('')`). Both helpers exist in [filter.ts](../../src/renderer/src/table/filter.ts).
- **Effort**: S

### TBL-04 · Sortable columns are indistinguishable from static ones
- **Severity**: Minor
- **Location**: [TableView.tsx](../../src/renderer/src/table/TableView.tsx) L353–366 — 5 of 15 headers sort (`#`, Status, Proxy, Latency, URL); arrow renders only on the active column
- **Problem**: There's no visual difference between a sortable and a non-sortable header until you click. Users click Exit IP / Geo expecting a sort and conclude the table is broken. No `aria-sort` either (accessibility cross-ref A11Y-08).
- **Recommendation**: Add a hover affordance on `.table-view__sortable` (dim ↕ glyph on hover) + `aria-sort` on the active `th`. Consider extending sort to Exit IP and Label — both are cheap string keys in the existing `key()` switch.
- **Effort**: S

### TBL-05 · The table doesn't fit its default columns at the default window
- **Severity**: Minor
- **Location**: [tableColumns.ts](../../src/renderer/src/table/tableColumns.ts) default widths; screenshot 28 (horizontal scrollbar at 1600×1000 with default columns)
- **Problem**: Out of the box (13 visible columns), the table overflows horizontally even on a 1600px window, so the Actions column — the one with the buttons — is off-screen until you scroll. Most sessions will never see RAM/CPU (already hidden) but still start with a scrollbar.
- **Recommendation**: Trim default visible set (hide **City** — Geo already leads with the country code and the combined string is in the title tooltip; consider hiding **Type**) and/or reduce default widths of Proxy/URL so the default set fits 1440px. Column prefs already persist, so this only affects fresh profiles.
- **Effort**: S

### TBL-06 · Parked rows swap icon actions for text buttons, jolting the column
- **Severity**: Polish
- **Location**: [TableView.tsx](../../src/renderer/src/table/TableView.tsx) L501–521
- **Problem**: Live rows end in five compact icon buttons; parked rows in two text buttons ("Activate", "Delete"), a different width and rhythm. Mixed grids read as misaligned.
- **Recommendation**: Icon buttons for parked too (play-style Activate + trash Delete, both in the registry or trivially added), keeping labels as tooltips — or set a fixed Actions column width that accommodates both.
- **Effort**: S

### TBL-07 · Split view: divider is the only resize affordance visible
- **Severity**: Polish
- **Location**: [App.tsx](../../src/renderer/src/App.tsx) L1066–1088; screenshot 29
- **Problem**: The split divider is a thin line with a subtle grip; fine — but there's no snap/reset (e.g. double-click to 50%) and no indication of the keyboard resize that actually exists (arrows/PageUp/Down/Home/End — nice work, invisible feature).
- **Recommendation**: Add double-click → default ratio (0.4) on the divider, and mention keys in its `title` ("Drag, or use arrow keys when focused").
- **Effort**: S
