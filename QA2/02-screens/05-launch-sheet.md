# 02-screens · 05 "Launch from list" sheet (the Import sheet)

Evidence: [10-import-sheet--dark.png](../screenshots/10-import-sheet--dark.png) (+ light).

This is the app's main input surface: three line-numbered paste columns (Labels · URLs · Proxies) pre-filled from the current grid, a live preview table with per-row status, proxy probing, and a grid-size row. The bones are excellent — line-number gutters, edit-in-place semantics, and the preview are the best part of the product. The findings are about a broken promise at its core and mislabeled intent.

---

### LAUNCH-01 · The single-URL broadcast is promised but not implemented
- **Severity**: Major (top-5 — it breaks the product's core workflow)
- **Location**: help copy [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L18–19 (`URL_HELP`: "If a single URL is provided, it is applied to every row.") and the component docstring L135–140 ("a single URL or proxy broadcasts to every row") **vs** the parser [launchPlan.ts](../../src/renderer/src/lib/launchPlan.ts) L236–245 ("STRICT by line — … **nothing is broadcast**")
- **Problem**: The product's #1 use case is "the same site through many proxies". Today, pasting 20 proxies + 1 URL produces **one** launching cell and 19 red "no URL" rows (visible in the screenshot: URL on row 01 only, rows 02–04 flagged). The sheet's own tooltip and the README both promise broadcast; the legacy `buildLaunchPlan` (the removed launch bar's parser, L42–57 in the same file) actually did it. The behavior regressed during the restructure while all the copy still promises it.
- **Recommendation** *(decided 2026-07-02, [Q2](../QUESTIONS.md): explicit broadcast buttons, for URLs **and** Proxies)*: add a dedicated **"Apply to all rows" (⇊)** button to the URLs column header and the Proxies column header. Clicking it fills the column's first line down to every row (the paste columns update visibly, so the preview and line-alignment semantics stay exact); disabled when the column is empty. Rewrite `URL_HELP`/`PROXY_HELP` and the component docstring to describe the button instead of the (false) implicit broadcast, and fix the same claim in the README. Broadcast-filled rows show dimmed in the preview until edited. See revised [mockup 06](../mockups/06-launch-sheet-broadcast.html).
- **Effort**: M

### LAUNCH-02 · The primary button says "Apply" but it launches browsers
- **Severity**: Major
- **Location**: [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L288–290
- **Problem**: The sheet is titled "Launch from list", the toolbar button that opens it is **Launch**, and the confirming action is… "Apply". Users can't tell whether pressing it will launch 20 proxied browser sessions (it will) or just save the text for later. The stakes (real traffic through real proxies) deserve an explicit verb.
- **Recommendation**: Make the label dynamic from the already-computed plan: "Launch N cells" when any row will launch/relaunch, "Apply changes" when the edit is rename/URL-only. `planGridEdits` already classifies actions; count `relaunch`+`append-launch` items.
- **Effort**: S–M

### LAUNCH-03 · Valid no-URL rows are flagged in error-red
- **Severity**: Minor
- **Location**: [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L21–30 (`'no-url': 'bad'`)
- **Problem**: By design, a row without a URL is *fine* — it becomes an active empty cell ("No-URL no longer blocks launching", per the code comment). But the preview paints `no URL` in the same red as `invalid` and `auth error`. The status column cries wolf on rows that will work exactly as intended, and it makes LAUNCH-01's fallout look even more like user error.
- **Recommendation**: Tone `no-url` as `neutral` with label "no URL · opens empty" (or amber at most). Reserve red for rows that will not produce a working cell (`invalid`, `unreachable`, `timed-out`, `auth`).
- **Effort**: S

### LAUNCH-04 · Sheet description lists the columns in the wrong order
- **Severity**: Polish
- **Location**: [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L271 description "(label · proxy · URL)" vs rendered order Labels · **URLs** · **Proxies** (L324–330)
- **Problem**: The first sentence of the dialog teaches an order that the columns then contradict.
- **Recommendation**: "(label · URL · proxy)". One word swap.
- **Effort**: S

### LAUNCH-05 · Rows/columns order flips between surfaces
- **Severity**: Minor
- **Location**: sheet manual inputs = rows × cols ([ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L310–317, chip "R×C per screen"); grid-sizing popover = Columns then Rows ([GridSizingControl.tsx](../../src/renderer/src/shell/viewbar/GridSizingControl.tsx) L110–111); Settings = "Columns × rows" ([SettingsDialog.tsx](../../src/renderer/src/surfaces/SettingsDialog.tsx) L223–235)
- **Problem**: Three surfaces set the same grid window with two different orders. Users transferring "2×3" from one surface to another will transpose their grid.
- **Recommendation**: Standardize on **columns × rows** (the README's convention) everywhere: swap the sheet's inputs and chip to `C × R per screen`.
- **Effort**: S

### LAUNCH-06 · "Clear all" sits in the commit row
- **Severity**: Polish
- **Location**: [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L286 (footer: summary · Verify proxies · Clear all · Cancel · Apply)
- **Problem**: A wipe-the-columns action lives between Verify and Cancel/Apply. It's recoverable (columns re-fill on next open) but mid-edit it can erase several pasted lists one click left of the confirm button.
- **Recommendation**: Move "Clear all" to the far left of the footer (after the summary) and give it `danger`-subtle styling; or move it into a small overflow next to the GRID row.
- **Effort**: S

### LAUNCH-07 · Probe results silently invalidate on every keystroke
- **Severity**: Polish
- **Location**: [ImportSheet.tsx](../../src/renderer/src/surfaces/ImportSheet.tsx) L199–201
- **Problem**: Any edit to any column drops the entire Verify result set (statuses revert to parse-time). Correct behavior, but it happens with no cue — the "Proxies verified ✓" button state just vanishes, and a user who fixed one typo must re-probe everything without being told why.
- **Recommendation**: When results are dropped due to an edit, flip the Verify button label to "Re-verify proxies" (state already known) — one ternary.
- **Effort**: S
