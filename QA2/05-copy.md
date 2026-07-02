# 05 · Copy — labels, hints, errors, and the words that lie

Method: every user-facing string was extracted (≈570 strings across 19 surfaces, incl. toasts, native menus/dialogs, and error catalogs) and reviewed against the actual behavior. The tone is generally good — plain, confident, technically precise, with excellent long-form explanations in the verification tooltips. The problems fall into three buckets: **copy that is factually false**, **terminology that shifts between surfaces**, and **style drift**.

---

## A. False or stale claims (fix first — these damage trust or lose data)

### COPY-01 · The five falsehoods
- **Severity**: Blocker (items 1–2), Major (3–5)
- **Problem/Location**: Full analyses live with their screens; collected here because they're one class of defect — the redesign moved the furniture and the words still describe the old room:
  1. **Reset-grid confirm** claims parked cells + saved sessions survive; they are destroyed → [02-screens/08-dialogs.md](02-screens/08-dialogs.md) **DLG-01**.
  2. **"Same URL · all cells"** starter card + Import-sheet tooltip promise single-URL broadcast; the parser is strict-by-line → **ONB-02 / LAUNCH-01**.
  3. **"Restore last session" hint** ("cells come back parked, nothing auto-navigates") — restored cells relaunch live and hit the network → **SET-02** (repeated in Help).
  4. **Help guide**: parked-cells-in-the-rail, right-click reload, "Restore/Destroy", "Take lead" → **DLG-02** (5 passages).
  5. **Status legend** "Idle: Slot empty — no session. Click to launch." — Idle now means a no-URL cell; click focuses → **DLG-04**.
- **Recommendation**: Fix as one "truth pass" PR; then add the cheap tripwire test from DLG-02 so renames can't silently strand the Help/legend text again.
- **Effort**: S–M total

### COPY-02 · Ghost UI in instructions
- **Severity**: Major
- **Location**: pool error toast "Add proxies to the **launch box**…" ([ProxyPoolsSection.tsx](../src/renderer/src/shell/rail/ProxyPoolsSection.tsx) L38); Settings "Pre-fills the **launch bar**…" ([SettingsDialog.tsx](../src/renderer/src/surfaces/SettingsDialog.tsx) L184); governor toast "Restore it from the **parked tray**…" ([App.tsx](../src/renderer/src/App.tsx) L343); menu item "**Cell address bars**" ([Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L119–121) toggles a strip that contains no address bar; placeholder tile "click **URL** to add one" ([CellTile.tsx](../src/renderer/src/cells/CellTile.tsx) L338)
- **Problem**: Five strings direct users to UI that no longer exists (launch box/bar, parked tray, cell address bars, an on-tile URL control). Each one sends a user hunting for a control they cannot find.
- **Recommendation**: Reword alongside the owning fixes: "launch box" → the Launch sheet (NAV-01), "launch bar" → URLs list (SET-01), "parked tray" → "its card in the grid", "Cell address bars" → "Cell headers", tile hint → "set a URL in the inspector" (GRID-04).
- **Effort**: S

## B. Terminology drift (one concept, many names)

### COPY-03 · Glossary needed — the same six concepts wear different names per surface
- **Severity**: Major
- **Location**: examples verified across surfaces:
  | Concept | Names in the wild |
  |---|---|
  | Un-park a cell | **Activate** (card, table, menu) · **Restore** (Help, legend, governor toast) · *remount* (code/IPC only) |
  | Discard a parked session | **Delete** (card, table, menu) · **Destroy** (Help) |
  | Clean-session relaunch | **Ephemeral** (Settings, inspector menu, mode row) · **Fresh** (README, code `'fresh'`) |
  | Mirror roles | **LEADER/SYNC** (chrome) · **Lead** (tile button) · **Promote to leader** (inspector) · **Take lead** (Help) |
  | The saved arrangement | **Workspace** (rail, dialogs, files) · **Session** ("New session", "Restore last session", `session.*` IPC) |
  | The launch surface | **Launch from list** (title) · *Import sheet* (code/CLAUDE.md) · **Import list** (starter card) |
- **Problem**: Every synonym pair is a chance for a user to think two features exist, or fail to connect an instruction to a button. "New session" living under a menu labeled "Workspace" is the sharpest instance.
- **Recommendation**: Adopt: **Activate / Delete / Ephemeral / Leader–Follower(Lead) / Workspace / Launch from list**, then sweep (mostly Help + README + a few labels). Publish the glossary in CLAUDE.md so future copy stays aligned. "New session" → "New workspace".
- **Effort**: M (sweep is mechanical; the decision is the work)

### COPY-04 · Abbreviations doing user-facing work
- **Severity**: Minor
- **Location**: `EMUL` pill (Toolbar), `DSK`/`MOB` footer badges (CellTile L130–133), `R × C` (ImportSheet), `pick:` (BulkActionBar)
- **Problem**: Four squeezed labels where space doesn't actually demand it. "EMUL" and "DSK" are the kind of strings users screenshot and ask about.
- **Recommendation**: `Emulation` (NAV-06), `Desktop/Mobile` shown only when overriding (GRID-08), `C × R` written out as `columns × rows` in the segmented label, `Select:`.
- **Effort**: S

## C. Style & mechanics

### COPY-05 · Dialog/button casing is split between three conventions
- **Severity**: Minor
- **Location**: titles: "Launch from list", "Reset grid?", "Status legend" (sentence case) vs "Export Results", "Export Workspace", "Save Workspace As", "Panoptly: User Guide" (title case); buttons: "Save settings" vs "Save As…" vs "Save to file…"; menu items are sentence case throughout (good)
- **Problem**: No rule — every new dialog guesses.
- **Recommendation**: Sentence case everywhere except proper nouns (matches the menus, the modern desktop default): "Export results", "Export workspace", "Save workspace as", "Panoptly user guide". ~10 strings.
- **Effort**: S

### COPY-06 · Em dashes throughout UI copy
- **Severity**: Minor (explicit product-owner style preference)
- **Location**: pervasive in hints and card copy — e.g. starter cards ("simultaneously — fastest way to start"), Settings hints ("Applies immediately — no need to save."), dialog bodies, toasts
- **Problem**: House style for this product is to avoid em dashes in user-facing copy unless clearly better. Most of these read equally well as two sentences or with a comma.
- **Recommendation**: Sweep: replace with period or comma case-by-case ("Applies immediately. No need to save."). Keep the `·` middot separators (those are fine and load-bearing).
- **Effort**: S

### COPY-07 · Proxy format examples disagree between surfaces
- **Severity**: Minor
- **Location**: table inline-edit placeholder `host:port:user:pass` ([TableView.tsx](../src/renderer/src/table/TableView.tsx) L451) vs proxy-edit dialog `user:pass@host:port` ([ProxyEditDialog.tsx](../src/renderer/src/surfaces/ProxyEditDialog.tsx)) vs Help/README recommending the `@` form
- **Problem**: The two inline editors teach different formats; both parse, but the docs call `@` the recommended one.
- **Recommendation**: Standardize placeholders on `user:pass@host:port`.
- **Effort**: S

### COPY-08 · Status-bar phrasing
- **Severity**: Minor
- **Location**: "Memory **12** running" ([BottomStatusBar.tsx](../src/renderer/src/shell/statusbar/BottomStatusBar.tsx) L54–60)
- **Problem**: It counts cells, not memory (NAV-09 has the interaction side; the string itself is the bug).
- **Recommendation**: `Cells: 12 running` / `Cells: 12/16 running`.
- **Effort**: S

### COPY-09 · Small verified nits (one line each)
- **Severity**: Polish
- **Location/Problem/Fix**:
  - `FILE_MENU.newSession` is "New session…" but rendered menus say "New session" ([menuCommands.ts](../src/shared/menuCommands.ts) vs Toolbar/WorkspaceSection) — align (and per COPY-03, → "New workspace…").
  - Crashed overlay: body says "Relaunch to recover", button says "Reload" (GRID-07) — use "Relaunch".
  - Import preview empty-state says "Paste proxies and a URL…" but the sheet works URL-first or proxy-first — "Paste URLs and proxies…".
  - `no URL` chip red though valid (LAUNCH-03) — "no URL · opens empty", neutral tone.
  - Export warning quotes chip as "Passwords", chip label is "Proxy passwords" (DLG-05).
  - Tooltip "Verify all cells — re-test every cell's proxy (exit IP, geo, latency, leak checks)." also runs on direct cells (it verifies exit IP) — fine, but "every cell's proxy" → "every cell's connection".
  - "⏸ N parked" legend item tooltip says "3 Live"-style strings for statuses but parked has none — add one.
- **Effort**: S

### COPY-10 · README/docs describe a previous app
- **Severity**: Minor (docs, not UI — but a PM-visible risk)
- **Location**: README: per-cell chrome table (URL bar/back/forward in the strip), "Proxies ▾ popover in the launch bar / Config panel", "Config panel (☰ / Ctrl+`)", preset picker with Custom…, default 2×3, "Verify All Ctrl+Shift+E in the Config panel", Mirror "LEADER pill + Lead button" details
- **Problem**: The README is the sales pitch and the onboarding doc; roughly a third of its UI descriptions no longer match the product. Anyone evaluating the repo will hit contradictions within minutes.
- **Recommendation**: Schedule a docs pass after the truth-pass PR (COPY-01) lands, using the inventory in [00-inventory.md](00-inventory.md) as the current-state reference.
- **Effort**: M

---

**What's already good** (keep): the verification tooltips' long-form explanations (leak/direct/down states) are excellent security copy; pluralization is handled nearly everywhere (`cell/cells`, `prox y/ies`); destructive menu items use "…" consistently; error catalogs ([proxyErrorMessages.ts](../src/renderer/src/lib/proxyErrorMessages.ts), [loadErrorCatalog.ts](../src/shared/loadErrorCatalog.ts)) pair short labels with actionable detail.
