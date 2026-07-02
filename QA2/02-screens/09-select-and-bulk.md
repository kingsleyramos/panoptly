# 02-screens · 09 Select mode & bulk actions

Evidence: [24-select-mode--dark.png](../screenshots/24-select-mode--dark.png).

Select mode is well conceived: one toggle in the view bar, accent rings on selected tiles, quick-pick subsets (All/Live/Dead/Crashed/Muted), a single bottom bar shared between grid and table, and Done to exit. Findings are about destructive symmetry and small semantics.

---

### SEL-01 · Bulk Close destroys N sessions with zero friction while Reset grid gets a full confirm
- **Severity**: Major
- **Location**: [BulkActionBar.tsx](../../src/renderer/src/shell/statusbar/BulkActionBar.tsx) L79–81 → `bulkClose` in [useGridSelection.ts](../../src/renderer/src/hooks/useGridSelection.ts); same asymmetry: "Delete parked (N)" in the Launch menu ([Toolbar.tsx](../../src/renderer/src/shell/topbar/Toolbar.tsx) L161–166), parked-card Delete, cell ✕
- **Problem**: The app's destructive-action protection is inconsistent: Reset grid (close everything) = danger-styled confirm dialog; bulk Close of 29 selected cells = one click, no confirm, no undo; Delete parked (N) = one menu click; a parked card's Delete = one click (and the code comment even promises "an Undo window" that doesn't exist — [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L28). Users cannot form a model of "what will ask me first". The most likely real-world loss: select-all + Close instead of Park, 30 sessions gone.
- **Recommendation**: Adopt one policy and apply it everywhere: destructive bulk actions (Close/Delete affecting >1 cell, or any parked-session delete) get either (a) the existing confirm dialog pattern with the count ("Close 12 cells?"), or (b) an Undo toast window (sessions are torn down after 5s unless undone — heavier to build in main). Given main-process teardown is immediate today, (a) is the pragmatic choice: reuse `ResetGridDialog` generalized to `ConfirmDialog(title, body, confirmLabel)`. Also delete the false "Undo window" comment.
- **Effort**: M

### SEL-02 · Bulk "Mute" is one-way and wears the wrong icon
- **Severity**: Minor
- **Location**: [BulkActionBar.tsx](../../src/renderer/src/shell/statusbar/BulkActionBar.tsx) L70–72 (label "Mute", icon `UnmuteIcon`, handler always mutes)
- **Problem**: The bar can mute a selection but never unmute it (the toolbar's global toggle is the only unmute), and the button shows the *unmuted-speaker* icon while performing "mute". Icon contradicts action; capability is asymmetric.
- **Recommendation**: Make it a smart toggle like the toolbar (`anyMuted in selection ? Unmute : Mute`, matching icon), reusing the exact logic from `onToggleMuteAll` scoped to `selectedSlots`.
- **Effort**: S

### SEL-03 · Quick-picks replace the selection when they look like filters
- **Severity**: Minor
- **Location**: [BulkActionBar.tsx](../../src/renderer/src/shell/statusbar/BulkActionBar.tsx) L52–63 ("pick: All Live Dead Crashed Muted")
- **Problem**: The chips *set* the selection (replacing manual picks), but read like filter chips; the lowercase "pick:" label is the only hint. A user who hand-selected 3 cells and clicks "Live" to *add* live cells silently loses their manual picks.
- **Recommendation**: Label it "Select:" and make chips additive on Ctrl/Cmd-click (plain click = replace, matching file-manager conventions). At minimum the label change.
- **Effort**: S

### SEL-04 · Same accent ring means "selected" here and "focused" elsewhere
- **Severity**: Polish
- **Location**: [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L233–236 (`cell-tile__inspected` reused for bulk selection and inspector focus)
- **Problem**: Outside select mode the accent ring = "this cell drives the inspector"; inside select mode the identical ring = "in the bulk set". The state machine is fine; the identical pigment for different meanings is a small confusion when toggling the mode.
- **Recommendation**: In select mode add a distinct cue on selected tiles — a small check chip in the tile corner (`.cell-tile__check`), keeping the ring. CSS + one conditional span.
- **Effort**: S

### SEL-05 · No count-scoped labels on the action buttons
- **Severity**: Polish
- **Location**: [BulkActionBar.tsx](../../src/renderer/src/shell/statusbar/BulkActionBar.tsx) L66–85
- **Problem**: Buttons say Reload/Mute/Verify/Park/Close regardless of scope; the count lives only at the far left. The table's *filter-scoped* bulk bar (uncontrolled variant) already does this better ("Verify 3 filtered" per README).
- **Recommendation**: Append the count to the destructive one at least: "Close 12". Cheap clarity at the moment of commitment (pairs with SEL-01's confirm).
- **Effort**: S
