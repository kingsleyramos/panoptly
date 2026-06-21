# Panoptly — Information-Architecture & Microcopy pass (Round 2)

Scope: menu/label IA and wording only (separate from the general UX pass). Judged by **human
intuition** — would a real person look *here* for this, and does each menu hold what its name
promises. Grounded in `qa/round2/ux-screens/` and the label source. Leads with the worst problems.

Sources read: [AppShell.tsx](../../../src/renderer/src/shell/AppShell.tsx) (the File/Edit/Grid/View/Help
menu bar), [WorkspacesMenu.tsx](../../../src/renderer/src/shell/WorkspacesMenu.tsx),
[ProxyPoolBar.tsx](../../../src/renderer/src/config/ProxyPoolBar.tsx),
[ConfigToolbar.tsx](../../../src/renderer/src/config/ConfigToolbar.tsx),
[CellActionItems.tsx](../../../src/renderer/src/cells/CellActionItems.tsx),
[CellChrome.tsx](../../../src/renderer/src/CellChrome.tsx),
[ParkedTray.tsx](../../../src/renderer/src/ParkedTray.tsx),
[SettingsDialog.tsx](../../../src/renderer/src/surfaces/SettingsDialog.tsx),
[workspaceExport.ts](../../../src/shared/workspaceExport.ts),
[tableColumns.ts](../../../src/renderer/src/config/tableColumns.ts),
[index.ts](../../../src/main/index.ts) (dialog titles). Screens: `happy-07-file-menu.png`,
`happy-08-view-menu.png`, `happy-13/14-parked-*`, `happy-11-cell-overflow-menu.png`,
`new-workspace-export-submenu.png`.

## Summary table

| # | Finding | Type | Principle | Severity | Effort | Confidence | Fix |
|---|---------|------|-----------|----------|--------|------------|-----|
| 1 | Two items named "Export" in one File menu — "Export / Share Workspace" and "Export" — mean different things (config file vs. results data) | microcopy | Duplicated label / one concept-one-home | High | Low | High | Rename the data one to **"Export Data ▸"** (its dialog is already "Export Results"); keep "Export Workspace…" distinct |
| 2 | "Verify All Proxies", "Reload All Cells", "Hard Reload All" live under the **Grid** menu | placement | Conceptual-model match; menu-name-as-promise; gulf of execution | High | Med | High | Split: **Grid** keeps only layout/size; move the three bulk actions to a new **Cells** (or **Actions**) menu |
| 3 | "Throttle inactive cells" under the **View** menu | placement | Conceptual-model (View = presentation, not performance); gulf of execution; one concept-one-home | High | Low | High | Move to **Settings ▸ Privacy & perf**; keep the toolbar quick-toggle; remove from View |
| 4 | Two ways to save a workspace ("Save Workspace" Ctrl+S **and** "Workspaces ▸ Save current as…") and two ways to open one ("Open Workspace…" Ctrl+O **and** "Workspaces ▸ <item>") | placement | One concept-one-home ("which one is real?") | High | Med | Med | Make "Workspaces ▸" the single home for named save/open; demote Ctrl+S/Ctrl+O to act on it, or drop the duplicate file-dialog pair |
| 5 | The **Edit** menu contains a single item, "Settings…", and nothing editable | placement | Jakob's Law / Nielsen #4 (consistency & standards) | Med | Low | High | Drop the Edit menu; move "Settings…" to **File** (above Quit) or a **Tools** menu; keep Ctrl+, and the gear |
| 6 | "Export / Share Workspace" | microcopy | Slash-joined synonyms | Med | Low | High | **"Export Workspace…"** (the ellipsis implies the save dialog; sharing is what you do with the file) |
| 7 | Menu says "Workspace"/"Open"; the dialogs it opens say **"Save Session"** / **"Load Session"** with a "Panoptly Session" filter | microcopy | Inconsistent vocabulary (same object, two names) surfaced to the user | Med | Low | High | Make dialog titles + file-filter say **Workspace**; use Save/Open (not Load) everywhere |
| 8 | "Partition" column header + raw `persist:slot-…` id in the Parked drawer | microcopy | Developer-internal jargon (raw partition IDs) | Med | Low | High | Rename column **"Profile"** (or drop it — Slot + Last URL identify the cell to a human) |
| 9 | "Destroy" button on a parked cell | microcopy | Violent engineering jargon; inconsistent with "Close"/"Remove" elsewhere | Med | Low | Med | **"Remove"** (or "Discard"); reserve no app-wide verb for "tear down WebContents" |
| 10 | "New session…" in File while every sibling says "Workspace" | microcopy | Inconsistent vocabulary (session vs. workspace for one concept) | Med | Low | Med | **"New…"** or **"New Workspace…"** (the code comment already says they're one concept) |
| 11 | Parked badges "persist" / "fresh"; dock text "session preserved · dormant" | microcopy | Truncated dev jargon as a user label | Low | Low | Med | **"Persistent"** / **"Temporary"**; dock: "Cookies kept · idle" |
| 12 | "Expand to fill (solo)" in the cell overflow menu | microcopy | Mixing-desk jargon in a parenthetical | Low | Low | Med | Drop "(solo)" → **"Expand to fill"** / **"Exit expanded view"** |
| 13 | "Launch / Navigate All" primary button | microcopy | Slash-joined; reads as synonyms even though it branches on cell state | Low | Low | Med | **"Launch All"** (it already navigates live cells) or "Apply to All Cells" |
| 14 | Filter "Browser" sits beside "Proxy Status" but filters by browser *status* | microcopy | Inconsistent/vague label vs. its sibling | Low | Low | Med | **"Browser Status"** (and the column header to match) |
| 15 | "IP/GEO" filter pill vs. "IP / Geo" column header | microcopy | Inconsistent caps/spacing for one field | Low | Low | Med | Use **"IP / Geo"** in both |
| 16 | "Cell Browser Bars" (View) for the per-cell chrome strip | microcopy | Coined term may not map to the URL/back/reload strip | Low | Low | Low | **"Cell Address Bars"** or "Per-cell toolbars" |

---

## Detail — placement (lead with these)

### 2. Bulk cell actions under the "Grid" menu — `AppShell.tsx:569-571`
**Principle:** conceptual-model match + a menu's name is a promise. **Reasoning:** "Grid" sets up an
expectation of layout/geometry — rows, columns, presets, reset. The first three items are
"Verify All Proxies", "Reload All Cells", "Hard Reload All" — runtime operations on cell *contents*,
not the grid's shape. A person whose intent is "reload everything" or "re-check my proxies" has no
reason to open a menu called **Grid**; that's a wide gulf of execution, and it breaks the promise the
name makes. (These same actions also exist on the toolbar and in the Advanced table, which is fine —
menu+toolbar redundancy is conventional; the defect is the *category*.) **Fix:** keep **Grid** for
the 1×1/2×3/3×4/5×6 presets + "Reset grid layout"; create a **Cells** (or **Actions**) menu for Verify
All / Reload All / Hard Reload All. Reuse the existing Ctrl+Shift+E / Ctrl+Shift+R accelerators.

### 3. "Throttle inactive cells" under View — `AppShell.tsx:588`
**Principle:** conceptual-model match (the deepest test). **Reasoning:** View promises
presentation/display; throttling's primary purpose is to *cut CPU/GPU cost* — a runtime/performance
behavior with only an incidental visual side effect (its own tooltip says "save CPU/GPU",
`AppShell.tsx:673`). Someone trying to reduce CPU load will look in Settings/Performance, never in
View. It also fails one concept-one-home: the same toggle lives in the always-visible bulk cluster
(`AppShell.tsx:676-684`) **and** the View menu — and the app already has a natural home,
**Settings ▸ Privacy & perf**. **Fix:** move the persistent setting into Settings ▸ Privacy & perf
beside "Block images & media for speed"; keep the toolbar gauge toggle as the quick control; remove
the View entry. (This is the prompt's worked example — confirmed present and a genuine defect.)

### 4. Two save paths, two open paths for a workspace — `AppShell.tsx:518-538` + `WorkspacesMenu.tsx`
**Principle:** one concept, one home. **Reasoning:** the File menu offers "Save Workspace" (Ctrl+S, a
file-dialog snapshot) *and* "Workspaces ▸ Save current as…" (a named in-app store); likewise
"Open Workspace…" (Ctrl+O, file dialog) *and* "Workspaces ▸ <item>" (restore by name). Two saves and
two opens for the same mental object ("my workspace") is the classic "which one is real?" trap — and
the difference (file on disk vs. named entry in `userData/workspaces.json`) is invisible from the
labels. **Fix:** make "Workspaces ▸" the single home for naming/saving/reopening; if a portable file
is still wanted, fold it into the export presets (#1/#6) so there is exactly one "to a file" command.
At minimum, relabel so the distinction is legible (e.g. "Save Workspace to file…" vs. "Workspaces ▸").

### 5. The Edit menu holds only "Settings…" — `AppShell.tsx:561-565`
**Principle:** Jakob's Law / Nielsen #4 (consistency & standards). **Reasoning:** in every other
desktop app, **Edit** means Undo/Redo/Cut/Copy/Paste/Find. Panoptly's Edit menu has none of those —
it contains exactly one item, Settings…, which conventionally lives in the app menu (macOS
Preferences), **File ▸ Options**, or **Tools ▸ Options**. So the menu breaks Jakob twice: Edit is
empty of what users expect, and Settings is somewhere users don't expect. It's a category invented to
hold one unrelated control. **Fix:** delete the Edit menu; put "Settings…" under File (just above
Quit) or a Tools menu. The gear button and Ctrl+, already cover discoverability.

---

## Detail — microcopy (lead with these)

### 1 & 6. The "Export" collision — `AppShell.tsx:520-555`, `workspaceExport.ts`, `index.ts:2099-2101`
`happy-07-file-menu.png` shows **two** entries containing "Export": "Export / Share Workspace ▸" and
"Export ▸". The first writes a `*.panoptly-workspace.json` config; the second (dialog titled "Export
Results") writes CSV/TSV/JSON of the slot table. A human reading the menu can't tell which "Export"
produces which file. Compounding it, "Export / Share Workspace" is the slash-synonym antipattern —
*share* here is just what you do with the *exported* file, not a second action. **Fix:** "Export
Workspace…" for the config one (drop "/ Share"); rename the data submenu "Export Data ▸" (or "Export
Results ▸", matching its own dialog title). Now the two reads are unambiguous and the slash is gone.

### 7. "Workspace"/"Open" in the menu, "Session"/"Load" in the dialog — `AppShell.tsx:518-519`, `index.ts:1257,1306`
**Reasoning:** clicking "Save Workspace" pops a system dialog titled **"Save Session"** with a
"Panoptly Session" file filter; "Open Workspace…" pops **"Load Session"**. The user is told two
different names for one object within a single gesture, and "Open" silently becomes "Load." That's a
trust/consistency wobble at exactly the moment they're committing data. **Fix:** dialog titles
"Save Workspace" / "Open Workspace", filter "Panoptly Workspace"; standardize on Save/Open (retire
"Load"). Pick one of {Session, Workspace} app-wide — the redesign comment in `AppShell.tsx:517`
already declares Workspace the survivor.

### 8. "Partition" + raw id in the Parked drawer — `ParkedTray.tsx:204, 217-219`
`happy-14-parked-drawer.png` exposes a column literally headed **Partition** showing `persist:slot-…`
strings. "Partition" is the Electron session-storage term; the id is an internal key. Neither means
anything to a human deciding whether to remount or remove a cell. **Fix:** rename the column
**"Profile"** (the user-facing notion of an isolated identity), or drop it entirely — Slot + Last URL
+ the Session badge already identify the row. Keep the full id on hover only if support needs it.

### 9. "Destroy" a parked cell — `ParkedTray.tsx:251, 256`
**Reasoning:** "Destroy" is engineering vocabulary (tear down the WebContents) and reads as violent;
the rest of the app uses "Close" for cells. A user scanning Remount | Destroy meets an alarmingly
strong word for "I don't need this parked one." **Fix:** "Remove" (or "Discard"). The 6-second undo
toast already softens it; the label should match that gentleness.

---

## Red-team — considered and **not** flagged
- **"Reload / Relaunch" menu button** (`ConfigToolbar.tsx:348`): the slash joins two *genuinely
  distinct* operations the menu holds (reload the page vs. spawn a fresh WebContents) — a legitimate
  category label like "Cut / Copy", not a synonym pair. Leave it.
- **Verify-All / Reload-All appearing in a menu *and* the toolbar *and* the Advanced table**: menu +
  toolbar duplication of a frequent action is conventional and aids discoverability; not a one-home
  violation. (The real defect is only *which* menu — see placement #2.)
- **Settings reachable via menu + gear + Ctrl+,**: standard multiplicity, not scatter.
- **Export presets "Share-safe / Whole setup / Proxies only"** (`workspaceExport.ts:25-29`): clear,
  human, plain-language — a model for the rest of the menu. No change.
- **"Relaunch — fresh session" / "reuse session"** (`CellActionItems.tsx:108-113`): "session" is used
  consistently and descriptively *within* this control; fix it only as part of the app-wide
  session→workspace vocabulary cleanup (#7/#10), not here.
