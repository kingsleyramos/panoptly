# 03 · Components — consistency across the app

Scope: the shared kit in [src/renderer/src/ui/](../src/renderer/src/ui/) (Radix-wrapped primitives) and how consistently surfaces use it. Overall the kit is genuinely good: every icon button *requires* an aria-label at the type level, menus/dialogs/popovers are all Radix (focus handling for free), the icon registry keeps icons semantic, and SegmentedControl/Pill/Dot are reused widely. The findings are about the places where surfaces bypass the kit or where a pattern is missing entirely.

---

### COMP-01 · There is no shared confirm pattern — each destructive action improvises
- **Severity**: Major
- **Location**: [ResetGridDialog.tsx](../src/renderer/src/surfaces/ResetGridDialog.tsx) (the only confirm); unconfirmed destructive paths listed in [02-screens/09-select-and-bulk.md](02-screens/09-select-and-bulk.md) SEL-01
- **Problem**: One destructive action has a bespoke confirm dialog; five others (bulk Close, Delete parked (N), parked-card Delete, pool delete, cell ✕) have nothing. Because there's no `ConfirmDialog` component, adding protection anywhere means copy-pasting a dialog — so nobody does.
- **Recommendation**: Extract `ConfirmDialog({ open, title, body, confirmLabel, danger, onConfirm, onClose })` from ResetGridDialog (≈30 lines) and adopt it at the SEL-01 call sites. Pair with an `undoableToast(message, undoFn)` helper for the cheap cases (pool delete) — the mute-all toast already proves the pattern.
- **Effort**: M

### COMP-02 · Native `title=` tooltips and Radix Tooltips are used interchangeably
- **Severity**: Major
- **Location**: ~25 `title=` usages vs the Radix [Tooltip.tsx](../src/renderer/src/ui/Tooltip.tsx); worst cases: the **only explanation of the leak badges** is a `title` ([CellChrome.tsx](../src/renderer/src/cells/CellChrome.tsx) L98, L103), cell footer IP "Click to copy exit IP" ([CellTile.tsx](../src/renderer/src/cells/CellTile.tsx) L122), table action `title`s
- **Problem**: Two tooltip systems with different delays, styling, and accessibility: Radix tooltips are styled, keyboard-triggerable and consistent (400ms); `title` tooltips are OS-styled, slow, and never keyboard-reachable. Critical security explanations (what a leak badge means) currently live in the second-class system.
- **Recommendation**: Rule: interactive or meaning-bearing hover text → `Tooltip`; `title` only for truncation overflow (table cells). Migrate the leak badges, footer IP, and table action buttons (the `IconButton`s there already have both `aria-label` and `title` — drop `title`, wrap in `Tooltip`).
- **Effort**: M

### COMP-03 · Tooltips on disabled controls silently don't appear
- **Severity**: Minor
- **Location**: Mirror pill ([Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L244–262), inspector back/forward/reload and Load URL buttons ([LiveView.tsx](../src/renderer/src/shell/inspector/LiveView.tsx) L185–199, InspectorParts `LivePage`); the fix pattern exists once: mute-all's span wrapper (Toolbar L206–218, with an in-code comment explaining why)
- **Problem**: Radix tooltips don't fire on `disabled` elements. The Mirror pill's most useful message — "Mirror mode needs at least 2 live cells" — is exactly the one that never shows, because the button is disabled in that state. One call site knows the workaround; the others don't.
- **Recommendation**: Bake the fix into the kit: `Tooltip` (or a `TooltipButton`) wraps its child in `<span className="tooltip-hit">` automatically when `child.props.disabled`. Removes the trap for every future call site.
- **Effort**: S

### COMP-04 · Three different numeric-entry patterns for the same value (grid size)
- **Severity**: Minor
- **Location**: stepper w/ −/+ ([GridSizingControl.tsx](../src/renderer/src/shell/viewbar/GridSizingControl.tsx) `DimStepper`) · raw number inputs ([ImportSheet.tsx](../src/renderer/src/surfaces/ImportSheet.tsx) L310–317) · raw number inputs with different order ([SettingsDialog.tsx](../src/renderer/src/surfaces/SettingsDialog.tsx) L226–235)
- **Problem**: The same cols×rows value is edited via a stepper in one place and free-text spinners in two others, with rows/cols order flipping between them (LAUNCH-05). Different affordances teach different mental models for one concept.
- **Recommendation**: Promote `DimStepper` into `ui/` and use it in all three places, standardized on columns × rows.
- **Effort**: S

### COMP-05 · Two checkbox visual languages in sibling dialogs
- **Severity**: Minor
- **Location**: hand-rolled `role="checkbox"` chips in [ExportWorkspaceDialog.tsx](../src/renderer/src/surfaces/ExportWorkspaceDialog.tsx) L79–102 vs kit `Checkbox` rows in [ExportResultsDialog.tsx](../src/renderer/src/surfaces/ExportResultsDialog.tsx) L84–96
- **Problem**: Export Workspace uses pill-chips with a tiny painted check square; Export Results uses the Radix checkbox with label rows. Same job ("choose what goes in the file"), two adjacent dialogs, two systems.
- **Recommendation**: Pick one (the chip style is more scannable for many fields — fine) and restyle Export Results columns as the same chips; or both as checkbox rows. Either way, extract `FieldChip` into `ui/`.
- **Effort**: S–M

### COMP-06 · Status pills are re-implemented outside the Pill primitive
- **Severity**: Minor
- **Location**: table proxy-status pill (bespoke span + inline `color-mix`, [TableView.tsx](../src/renderer/src/table/TableView.tsx) L475–478) · import-sheet status chips (bespoke `.import-sheet__stat`, [ImportSheet.tsx](../src/renderer/src/surfaces/ImportSheet.tsx) L374) · kit [Pill.tsx](../src/renderer/src/ui/Pill.tsx) used in inspector/settings
- **Problem**: Three implementations of "small colored status chip" with slightly different paddings, radii, and tint math. This is exactly the drift a kit exists to prevent.
- **Recommendation**: Extend `Pill` with the soft-tint variant used by the table (`background: color-mix(in srgb, var(--pill-color) 16%, transparent)`) and swap the two bespoke chips for it.
- **Effort**: S

### COMP-07 · Bulk-bar quick-picks duplicate FilterChip
- **Severity**: Polish
- **Location**: `.bulk-bar__pick` buttons ([BulkActionBar.tsx](../src/renderer/src/shell/statusbar/BulkActionBar.tsx) L52–63, [bulkbar.css](../src/renderer/src/shell/statusbar/bulkbar.css)) vs [FilterChip.tsx](../src/renderer/src/ui/FilterChip.tsx) (used by search tips + filter popover)
- **Problem**: Visually the same chip, separately implemented and styled.
- **Recommendation**: Use `FilterChip` (`active` prop exists) in the bulk bar.
- **Effort**: S

### COMP-08 · `EditableCell` behavior is one-size-fits-all for very different stakes
- **Severity**: Major (behavioral instance documented as TBL-01)
- **Location**: [TableView.tsx](../src/renderer/src/table/TableView.tsx) L88–152
- **Problem**: The same commit-on-blur inline editor serves Label (harmless), URL (navigates), and Proxy (tears down and relaunches the cell). Component API offers no way to vary commit semantics.
- **Recommendation**: Add `commitOn: 'blur' | 'enter'` prop; proxy/URL cells use `'enter'`. See TBL-01 for the UX rationale.
- **Effort**: S

### COMP-09 · The kit ships primitives the app never uses — and surfaces hand-roll instead
- **Severity**: Polish
- **Location**: unused: `Tabs`, `Textarea`, `MenuSub`, `MenuRadioGroup/Item`, icons `ClearFilterIcon`/`ResetIcon` ([ui/index.ts](../src/renderer/src/ui/index.ts)); meanwhile ImportSheet uses a raw `<textarea>` (L119–129) instead of `Textarea`
- **Problem**: Dead exports are noise, and the one place a Textarea is needed bypasses the primitive (missing its `invalid`/mono styling contract).
- **Recommendation**: Swap ImportSheet's textareas to the `Textarea` primitive (keeps the gutter wrapper); delete or comment the rest as intentionally-reserved.
- **Effort**: S

### COMP-10 · Toasts: custom implementation is fine, but under-signals
- **Severity**: Minor (a11y part is A11Y-03)
- **Location**: [Toaster.tsx](../src/renderer/src/toast/Toaster.tsx), [toaster.css](../src/renderer/src/toast/toaster.css) L30–44
- **Problem**: Toast kind (success/error/warning/info) is communicated by border color alone — no icon, no announcement (`aria-live` absent). At a glance, "Saved pool" and "Add proxies to the launch box…" look like the same event.
- **Recommendation**: Add a kind icon (registry already has Check/Warning/Info/Blocked) in the toast leading slot + `role="status"`/`aria-live="polite"` on the container (assertive for `error`). Keep the custom store.
- **Effort**: S

### COMP-11 · Primary-button hierarchy is respected — one exception worth fixing
- **Severity**: Polish
- **Location**: dialog footers consistently `subtle Cancel · primary Confirm` (good); the exception: **two primary buttons visible at once** when the inspector's "Start mirror from this cell" (primary, full-width) sits above dialogs-free UI while the toolbar Launch (primary) is also on screen
- **Problem**: "Primary = the one thing to do here" loses meaning when two unrelated primaries are always visible (three during select mode: Done is primary too).
- **Recommendation**: Resolved by INS-01 (demote mirror button). Rule of thumb for the kit docs: one primary per surface region.
- **Effort**: S (with INS-01)

### COMP-12 · Menu-open hides all cells — unavoidable, but currently un-smoothed
- **Severity**: Polish
- **Location**: [Menu.tsx](../src/renderer/src/ui/Menu.tsx) L11–13, [useCellOverlay.ts](../src/renderer/src/hooks/useCellOverlay.ts); architecture constraint (native views composite above DOM)
- **Problem**: Opening any menu/popover blanks every live cell for the duration (they're native views that must hide so the menu can render above). It's the right trade-off, but the cells vanish with a hard cut and reappear with one — reads as flicker/glitch on every menu interaction.
- **Recommendation**: Can't be fixed structurally without the planned overlay rework (Stage 10 OSR spike). Cheap mitigation: fade the DOM tile background to a dimmed "screenshot placeholder" tint while hidden (`.cell-tile--veiled` class toggled by the same hook) so the area reads as intentionally dimmed rather than dead. Document the constraint in the kit README.
- **Effort**: S (mitigation)
