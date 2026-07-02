# 02-screens · 08 Dialogs: Reset grid, Help, Exports, Legend, Proxy edit, Missing creds

Evidence: [30-reset-confirm--dark.png](../screenshots/30-reset-confirm--dark.png), [13-help--dark.png](../screenshots/13-help--dark.png), [14-export-workspace--dark.png](../screenshots/14-export-workspace--dark.png), [15-export-results--dark.png](../screenshots/15-export-results--dark.png).

---

### DLG-01 · Reset grid's confirm makes a false safety promise — parked cells ARE destroyed
- **Severity**: **Blocker**
- **Location**: copy [ResetGridDialog.tsx](../../src/renderer/src/surfaces/ResetGridDialog.tsx) L27–34 ("Nothing else changes — your workspace name, settings, **parked cells, and saved sessions are untouched**") vs behavior [src/main/index.ts](../../src/main/index.ts) L1109–1139 (`CELLS_CLOSE_ALL` — "Parked cells are ACTIVE cells too … tear their **saved sessions** down as well"; `parkedCells.clear()`)
- **Problem**: The dialog explicitly reassures the user that parked cells and saved sessions survive; the operation it confirms then destroys every parked cell **and its saved session**, and the same dialog says "This can't be undone." A user who parked three logged-in sessions to keep them safe, then resets the grid *because the dialog said parked cells are untouched*, loses them irreversibly. This is the most dangerous kind of copy bug: it inverts the truth exactly where the user is making a destructive decision. (The Help guide repeats the same claim — DLG-02. The toolbar-menu behavior matches the code intent per the design doc "Reset-grid includes parked".)
- **Recommendation** *(decided 2026-07-02, [Q1](../QUESTIONS.md): the code is the intent — copy-only fix)*: rewrite the body to enumerate the damage — "This closes all **N cells, including M parked** (their saved sessions are deleted), and empties the grid. This can't be undone. Your workspace name, app settings, and saved workspace **files** are untouched." Pass `parkedCount` into the dialog (available from `statusCounts.parked`), and apply the same correction to the Help guide's Reset passage (DLG-02 item 4).
- **Effort**: S (copy)

### DLG-02 · The Help guide teaches a UI that no longer exists
- **Severity**: Major
- **Location**: [HelpDialog.tsx](../../src/renderer/src/surfaces/HelpDialog.tsx)
- **Problem**: F1 is the app's only manual, and several of its claims are wrong against the shipped UI. Concretely:
  1. L371–379 "Parking … sets it aside in the rail's **Parked** section … **Restore** it from the rail … or **Destroy** it" — parked cells stay **in the grid** as cards; the rail has no Parked section; the buttons are **Activate / Delete**.
  2. L245–248 "reload (**right-click** for hard reload / clear-cookies / relaunch)" — right-click is suppressed on the cell strip ([CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx) L70); reload modes live in the inspector's chevron menu.
  3. L167–169 "Restore last session … (cells return parked)" — restored live cells relaunch live (same false claim as SET-02).
  4. L108–109 Reset grid "…parked cells, and saved sessions are untouched" — same false claim as DLG-01.
  5. L283–287 "Click **Take lead** on a follower" — the button is labeled "Lead" (tile) / "Promote to leader" (inspector).
- **Recommendation**: Correct the five passages (exact replacement text can be lifted from the current components). Process fix so it doesn't rot again: add a lightweight unit test asserting key Help strings against the source-of-truth strings (e.g. import `PARK_REASON_TEXT`, button labels) — cheap tripwire for future renames.
- **Effort**: S–M

### DLG-03 · Sibling export dialogs remember differently
- **Severity**: Minor
- **Location**: [ExportWorkspaceDialog.tsx](../../src/renderer/src/surfaces/ExportWorkspaceDialog.tsx) L34–37 (selection persisted + restored) vs [ExportResultsDialog.tsx](../../src/renderer/src/surfaces/ExportResultsDialog.tsx) L46–53 (reset to all/CSV on every open)
- **Problem**: Export Workspace remembers your field choices; Export Results forgets your column/format choices every time. Users who export results repeatedly (the QA loop this app is for) re-untick the same columns each run.
- **Recommendation**: Persist the results spec exactly like the workspace selection (`uiState` get/set pair, ~10 lines, same pattern).
- **Effort**: S

### DLG-04 · Status-legend "Idle" definition is stale
- **Severity**: Minor
- **Location**: [StatusLegendDialog.tsx](../../src/renderer/src/surfaces/StatusLegendDialog.tsx) L7–15 — Idle: "**Slot empty — no session. Click to launch.**"; Parked: "…Restore from the rail."
- **Problem**: Post-redesign, *Idle* means a placeholder cell (added, no URL yet) — the legend still describes the old "empty slot" model, and clicking an idle cell focuses it (doesn't launch). "Restore from the rail" repeats the parked-in-rail error (DLG-02.1). The legend is where users go to decode the colors; it must be exact.
- **Recommendation**: Idle → "Cell added but no URL yet — set one in the inspector." Parked → "Set aside dormant — config kept, ~0 memory. Activate it from its card." Align the same strings with the tooltips in [loadErrors.ts](../../src/renderer/src/lib/loadErrors.ts).
- **Effort**: S

### DLG-05 · Export Workspace: "Untick 'Passwords'" names a chip that's labeled differently
- **Severity**: Polish
- **Location**: [ExportWorkspaceDialog.tsx](../../src/renderer/src/surfaces/ExportWorkspaceDialog.tsx) L112–115 warning text vs chip label from [workspaceExport.ts](../../src/shared/workspaceExport.ts) EXPORT_FIELDS
- **Problem**: The cleartext warning says «Untick "Passwords"» while the chip itself is labeled "Proxy passwords". Small, but this is the one dialog where precision matters most.
- **Recommendation**: Use the exact chip label in the warning (interpolate `EXPORT_FIELDS` label).
- **Effort**: S

### DLG-06 · Help has no internal navigation
- **Severity**: Minor
- **Location**: [HelpDialog.tsx](../../src/renderer/src/surfaces/HelpDialog.tsx) — 14 sections, 760px, one scroll
- **Problem**: The guide is comprehensive but linear; finding "proxy formats" means scrolling most of it. No TOC, no in-dialog search.
- **Recommendation**: Sticky mini-TOC on the left of the dialog body (same pattern as SET-03's section nav — build once, reuse in both).
- **Effort**: M

### DLG-07 · Proxy-edit dialog doesn't warn about the session cost
- **Severity**: Polish
- **Location**: [ProxyEditDialog.tsx](../../src/renderer/src/surfaces/ProxyEditDialog.tsx) — hint "Saving relaunches this cell through the new proxy."; button "Save & relaunch"
- **Problem**: Honest and clear (good!) — but "relaunch" here is a **fresh** relaunch (`reuseSession=false` at the call site, [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L446): cookies/logins in that cell are dropped. The hint doesn't say so.
- **Recommendation**: Hint: "Saving relaunches this cell through the new proxy with a fresh session (cookies are cleared)." Or pass `reuseSession=true` and say "keeps its session" — product decision; the copy just has to match the call.
- **Effort**: S

### DLG-08 · Missing-creds dialog — SUPERSEDED: the credential-store feature is being removed
- **Severity**: — (resolved by removal; decided 2026-07-02, see [QUESTIONS.md](../QUESTIONS.md) round 2)
- **Location**: [MissingCredsDialog.tsx](../../src/renderer/src/surfaces/MissingCredsDialog.tsx); [credStore.ts](../../src/main/credStore.ts)
- **Problem (original)**: the dialog's "cells stay parked until then" claim couldn't be verified offline.
- **Resolution**: PM decision — the OS credential store exists solely to persist proxy passwords across sessions (verified: `safeStorage` is used nowhere else), and since proxies rotate constantly the persistence isn't worth the machinery. **Remove the feature**: this dialog, the keychain persistence, the Settings "Credential store" section, and the Help section go with it. Full removal scope + what must be kept (the in-memory password handling that makes proxy auth work at all) is specified in QUESTIONS.md round 2.
- **Effort**: M (removal PR)
