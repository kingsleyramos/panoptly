# 02-screens · 03 Right inspector

Evidence: [18-inspector-live--dark.png](../screenshots/18-inspector-live--dark.png), [27-inspector-proxy-down--dark.png](../screenshots/27-inspector-proxy-down--dark.png), [09-inspector-placeholder--dark.png](../screenshots/09-inspector-placeholder--dark.png), [26-inspector-parked--dark.png](../screenshots/26-inspector-parked--dark.png).

The live inspector is the app's control center and mostly earns it: identity → nav actions → live page → verification → proxy → emulation → resources is a sensible order, and the verification box (WORKING / DIRECT / REAL IP EXPOSED / DOWN) is genuinely good security UX. The issues are prominence misallocation and check-list semantics.

---

### INS-01 · A niche mode owns the most prominent control in every cell's inspector
- **Severity**: Major
- **Location**: [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L239–265 ("Start mirror from this cell", full-width primary button)
- **Problem**: For every live cell, the single most visually dominant control in the inspector — a full-width primary (blue) button directly under the cell's name — starts Mirror mode. Mirror is a specialty feature (and is already in the toolbar); meanwhile the things users touch constantly (URL field, Re-test, Edit proxy) are lower and quieter. New users read "the blue button is what you do here" and end up in a mode with input-locked cells.
- **Recommendation**: Demote it to a `bordered` sm button (icon + "Mirror from here") appended to the nav-action row, or a text action on the section header like "Re-test"/"Edit". Keep the *leading/promote* strips as-is when mirror is already on (those are contextual and correct).
- **Effort**: S

### INS-02 · "Geo matches proxy" shows a red ✕ on perfectly healthy cells
- **Severity**: Major
- **Location**: [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L82–87, 117–126
- **Problem**: The verification check list marks "Geo matches proxy" with a failure ✕ whenever no location spoof is configured — which is the default state of every cell. So a brand-new, fully working proxied cell permanently shows 1 of 4 checks failing (screenshot 27). Worse for the sizeable audience that doesn't use proxies at all: the panel keeps warning-toned content in their face permanently. Users either chase a non-problem or learn to ignore red ✕ marks in the one panel where a red ✕ can mean "your real IP is exposed".
- **Recommendation** *(restructured per PM review 2026-07-02)*: split the verification area into **two sections**:
  - **Exit IP** — IP, geo, latency, always relevant proxy-or-not, with a small source pill on the section: `VIA PROXY` (accent soft) or `DIRECT · your real IP` (amber soft). This is the section every user reads, and it never scolds.
  - **Proxy** — a single home for everything proxy: endpoint + username + Edit, the verification state box (WORKING/DOWN/REAL IP EXPOSED), the full ✓/✕ check list, and Re-test. Built on the existing collapsible `Section` accordion ([InspectorParts.tsx](../../src/renderer/src/shell/inspector/InspectorParts.tsx) L95–123) with the open/closed state **persisted** (uiState key), so no-proxy users collapse it once and never see checks again; for a cell with no proxy it defaults collapsed with the inline "No proxy on this cell. Add proxy…" row.
  Within the checks, still make "Geo matches proxy" tri-state (✓ / ✕ / "—" + tooltip "Set a Location override to align browser geo with the proxy exit") so a default *proxied* cell shows no false failure either. Data is already available (`locationCountry`, `pv.countryCode`).
- **Effort**: M

### INS-03 · Verify box and the rows below it say the same thing twice
- **Severity**: Minor
- **Location**: [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L288–306
- **Problem**: The state box prints `203.0.113.7 · San Francisco, California, United States`, and immediately below, "Exit IP 203.0.113.7" and "Geo San Francisco, California, Uni…" (truncated) repeat it. In a 300px panel, ~5 lines spent on one fact.
- **Recommendation**: Resolved by INS-02's split — the **Exit IP section** becomes the single home of IP (copy-button) / geo / latency, and the Proxy section's state box carries only the verdict word + ⓘ. No data is printed twice.
- **Effort**: folded into INS-02

### INS-04 · Parked view wastes the panel
- **Severity**: Minor
- **Location**: [ParkedView.tsx](../../src/renderer/src/shell/inspector/ParkedView.tsx)
- **Problem**: For a parked cell the inspector shows: `#1 PARKED`, the name, "Parked manually", and Activate/Delete — four lines in a 900px-tall panel (screenshot 26). It omits what you'd decide with: the last URL/host, proxy endpoint, session mode, and (for governor parks) the triggering condition, all of which the in-grid card partially shows.
- **Recommendation**: Add rows: Last page (host), Proxy (endpoint pill, when present — the component already has this optional section, ensure it gets data for parked cells), Session mode, and the `parkDetail` string. Data exists on `InspectorCell`/parked payloads.
- **Effort**: S–M

### INS-05 · Back/Forward exist only in the inspector
- **Severity**: Minor
- **Location**: [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L185–194; absent from [CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx)
- **Problem**: Navigating a specific cell back/forward requires focusing it, then moving to the right edge of the screen. For hands-on QA across many cells (the core persona) that's constant travel. The old design had ←/→ on the cell; the redesign moved them out entirely.
- **Recommendation**: Include Back/Forward in the hover-revealed chrome action row (pairs with GRID-01; 2 more icons only on hover keeps the density win), and/or in the proposed right-click menu (GRID-06). Keyboard: Alt+Left/Right on the focused tile via `useGridKeyboardNav`.
- **Effort**: M

### INS-06 · "WebRTC guard" row masquerades as a per-cell property
- **Severity**: Polish
- **Location**: [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L420
- **Problem**: In "Identity & emulation", four rows are per-cell overrides with dropdowns; the fifth ("WebRTC guard · On") is a read-only global setting styled identically minus the chevron. Users will click it expecting a per-cell toggle.
- **Recommendation**: Label it "WebRTC guard (global)" or move it into the verification check list only (it's already there as "WebRTC no leak"). If per-cell control is ever planned, leave room; today it's just misleading.
- **Effort**: S

### INS-07 · Rename affordance is invisible
- **Severity**: Polish
- **Location**: `EditableName` in [InspectorParts.tsx](../../src/renderer/src/shell/inspector/InspectorParts.tsx); also table Label cells
- **Problem**: The cell name in placeholder/parked views is click-to-edit, but renders as plain text — nothing invites the click (no hover underline/pencil). Renaming is a first-class workflow for persona-based testing.
- **Recommendation**: On hover/focus show a subtle pencil glyph (registry `EditIcon` addition or reuse `OverrideMarkIcon` style) and an underline. Same treatment for the table's editable cells (`.table-view__edit-cell:hover`).
- **Effort**: S
