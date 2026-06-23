# Panoptly — Information-Architecture & Microcopy pass (Round 2)

Scope: menu/label **placement** and **wording** only (separate from the general UX pass).
Standard for placement is **human intuition** — would a real person look *here* for this, and
does each menu hold what its name promises? Grounded in `qa/round2/ux-screens/` and the
label source. Leads with problems.

Legend — **Severity**: critical / high / medium / low · **Effort**: S (label/move) · M (small
refactor) · L (concept rework) · **Confidence**: how sure the call is.

---

## Summary table

| # | Finding | Type | Principle | Sev | Eff | Conf | Fix |
|---|---------|------|-----------|-----|-----|------|-----|
| 1 | **"Throttle inactive cells" lives in View menu *and* the toolbar bulk cluster — but not in the Settings ▸ Privacy & perf tab that exists for exactly this** | placement | Conceptual model (View=presentation) + one-concept-one-home + gulf of execution | high | M | high | Move the *setting* to Settings ▸ Privacy & perf; keep the toolbar toggle as the one live shortcut; remove the View-menu copy |
| 2 | **"Export / Share Workspace" and "Export" sit in the same File menu, both starting with "Export", meaning different things** | microcopy | Duplicated/ambiguous label; findability | high | S | high | Rename data one to **"Export data…"** (CSV/TSV/JSON submenu); rename arrangement one to **"Share workspace…"** |
| 3 | **"Session" vs "Workspace" name two overlapping concepts across the UI** (File ▸ *New session…* / *Save Workspace*; Settings *session mode*, *Restore last session*) | microcopy/placement | Consistency & standards; conceptual model | high | M | med-high | Pick one noun. Recommend **Workspace** everywhere a saved arrangement is meant: "New workspace…", "Restore last workspace on startup" |
| 4 | **"Export / Share Workspace" — slash-joined near-synonyms** | microcopy | No product ships "[word] / [synonym]" | med | S | high | **"Share workspace…"** (the three presets are all about sharing safely) |
| 5 | **Edit menu contains only "Settings…"** — and nothing a user expects under Edit | placement | Jakob's Law / consistency (Edit = undo/cut/copy/paste) | med | S | med-high | Drop the near-empty Edit menu; reach Settings via the existing gear + Ctrl+,, or move "Settings…" under File above Quit |
| 6 | **"Launch / Navigate All" — slash-joined verbs on the primary table button** | microcopy | Slash-joined synonyms; buttons should be one clear verb | med | S | med | **"Launch All"** (it already launches empty rows and navigates live ones — one promise covers both) |
| 7 | **Parked-tray "Partition" column shows a raw partition id** | microcopy | Developer-internal jargon surfaced to users | med | S | high | Rename column **"Profile"** (or drop it); keep the full id on hover only |
| 8 | **Parked-tray "Remount" button** | microcopy | Dev jargon ("mount"); the manifest itself calls it "restore" | med | S | high | **"Restore"** (matches Workspaces' "click to restore") |
| 9 | **Parked-tray "Destroy" diverges from "Close" used everywhere else** | microcopy | Inconsistent + harsh vocabulary | med | S | med-high | **"Discard"** (or "Remove") — reserve a single verb for permanent removal |
| 10 | **"Grid" menu mixes layout presets with bulk run-actions** (Verify All / Reload All / Hard Reload All next to 1×1…5×6) | placement | Menu name is a promise (Grid = layout); one-concept-one-home (Verify/Reload also in Advanced toolbar) | med | M | med | Split: keep layout presets under Grid; move bulk cell actions to an "Actions" (or "Cells") menu — or rely on the Advanced toolbar as their single home |
| 11 | **Three different "Export" concepts app-wide** (File ▸ Export = data; File ▸ Export / Share Workspace = arrangement; ProxyPoolBar ▸ Export file = proxy lines) | microcopy | Overloaded verb dilutes meaning | med | S | med | Disambiguate by object: "Export **data**…", "**Share** workspace…", "Export **proxy list**…" |
| 12 | **Settings tab "Privacy & perf"** — "perf" is an abbreviation/jargon | microcopy | Dev shorthand surfaced to users | low | S | high | **"Privacy & performance"** |
| 13 | **StarterDialog says "tabs"; the rest of the app says "cells"/"browsers"** | microcopy | Conceptual model set wrong on the *first* screen | med | S | med | Use one noun. "Same URL across **cells**" + "Cells" spinner (or "browsers" — but not "tabs", which implies one window with tabs) |
| 14 | **Filter pills are asymmetric: "Proxy Status" but "Browser" (not "Browser Status")** | microcopy | Inconsistent label set | low | S | high | Make parallel: **"Browser Status"** (or shorten both: "Proxy" / "Browser") |
| 15 | **Reload-mode labels use mismatched connectors and a vague "Clear all"** ("Hard reload (ignore cache)" / "Hard reload + clear cookies" / "Clear all & reload") | microcopy | Inconsistent voice; ambiguous scope | low | S | med | Parallelize: "Hard reload (ignore cache)" / "Hard reload + clear cookies" / "Clear cache, cookies & site data, then reload" |
| 16 | **"Expand to fill (solo)"** — "(solo)" is mixing-desk jargon | microcopy | Internal term surfaced | low | S | med | Drop the parenthetical: **"Expand to fill"** / "Exit expanded view" |
| 17 | **"Cell Browser Bars" (View menu)** — ambiguous noun stack | microcopy | Unclear what it toggles | low | S | med | **"Cell address bars"** (or "Cell toolbars") |
| 18 | **Session badge values "persist"/"fresh" don't match Settings' "Persistent"/"Fresh"** | microcopy | Inconsistent casing/wording for one concept | low | S | high | Use "Persistent"/"Fresh" everywhere (parked badge included) |

---

## Detail & reasoning (lead findings)

### 1 — "Throttle inactive cells" is a performance control wearing a View costume *(placement, high)*
**Where:** View menu item `Throttle inactive cells` ([AppShell.tsx:588](src/renderer/src/shell/AppShell.tsx#L588)); duplicated as the bulk-cluster toggle ([AppShell.tsx:673-682](src/renderer/src/shell/AppShell.tsx#L673-L682), screen `new-bulk-cluster-closeup.png`). A **Privacy & perf** tab already exists ([SettingsDialog.tsx:207-228](src/renderer/src/surfaces/SettingsDialog.tsx#L207)) and holds the sibling perf control "Block images & media for speed" — but *not* throttle.

**Principle:** *Conceptual model (Norman)* — "View" promises presentation/display; throttling changes runtime CPU/GPU cost, not what is shown. *Gulf of execution* — a user whose intent is "cut CPU" opens Settings ▸ Privacy & perf (or hunts a Performance area), never "View". *One concept, one home* — it currently lives in two surfaces and is absent from the one place built for it.

**Why it's wrong for a human:** the toggle has a faint visual side effect (inactive cells freeze), which is exactly why you must reason about *primary purpose* — resource control — rather than pattern-matching "it affects the display." Someone optimizing performance will exhaust the Settings dialog before ever opening View.

**Fix:** put the persistent *setting* in Settings ▸ Privacy & perf; keep the always-on toolbar toggle as the single live shortcut (it earns its place in the big-grid workflow); remove the View-menu entry. One home for the live control, one for the default.

### 2 — Two "Export"s in one File menu *(microcopy, high)*
**Where:** `Export / Share Workspace` ([AppShell.tsx:522](src/renderer/src/shell/AppShell.tsx#L522)) and `Export` ([AppShell.tsx:542](src/renderer/src/shell/AppShell.tsx#L542)) are siblings in the File menu (`happy-07-file-menu.png`, `new-workspace-export-submenu.png`). The first exports the *arrangement* as a shareable `.panoptly-workspace.json`; the second exports *table data* as CSV/TSV/JSON.

**Principle:** *Duplicated label / findability.* Two adjacent menu items beginning with the same word, resolving to different objects, force the user to open both to learn which is which.

**Fix:** name them by their object — **"Export data…"** for the CSV/TSV/JSON submenu and **"Share workspace…"** for the arrangement (also resolving #4). The two then read as clearly distinct promises.

### 3 — "Session" and "Workspace" are the same thing wearing two names *(microcopy/placement, high)*
**Where:** File menu: `New session…` ([AppShell.tsx:515](src/renderer/src/shell/AppShell.tsx#L515)) sits beside `Save Workspace` / `Open Workspace…` ([AppShell.tsx:518-519](src/renderer/src/shell/AppShell.tsx#L518)). Settings: `Default session mode` and `Restore last session on startup` ([SettingsDialog.tsx:154,202](src/renderer/src/surfaces/SettingsDialog.tsx#L154)). The export module's own comment states "A 'Workspace' is the single saved-arrangement concept (it replaces the old Save Session…)" ([workspaceExport.ts:4-7](src/shared/workspaceExport.ts#L4)).

**Principle:** *Consistency & standards (Nielsen #4) + conceptual model.* The data model unified on "Workspace", but the UI still exposes "session" for the same saved arrangement. A user can't tell whether "New session…" and "Open Workspace…" act on the same object.

**Fix:** standardize on **Workspace** for the saved arrangement: "New workspace…", "Restore last **workspace** on startup". Keep "session" *only* where it means the per-cell browser profile (cookies/login) — i.e. "session **mode**: Persistent/Fresh" is legitimately a session, not a workspace. That split is the intuitive line: workspace = the layout you save/share; session = a cell's cookie jar.

### 5 — An "Edit" menu that can't edit anything *(placement, medium)*
**Where:** Edit menu holds a single item, `Settings…` ([AppShell.tsx:561-564](src/renderer/src/shell/AppShell.tsx#L561)).

**Principle:** *Jakob's Law / consistency & standards.* In every other app, Edit means Undo / Cut / Copy / Paste / Find. A user pulling down Edit expects those; finding only "Settings…" breaks the inherited convention, and Settings is already reachable two other ways (the gear button [AppShell.tsx:748-749](src/renderer/src/shell/AppShell.tsx#L748) and Ctrl+,).

**Fix:** drop the near-empty Edit menu and rely on the gear + shortcut, **or** relocate "Settings…" to the File menu just above Quit (a standard Windows placement). Don't keep a one-item menu that promises editing and delivers preferences.

### 7–9 — The Parked drawer speaks to engineers *(microcopy, medium)*
**Where:** [ParkedTray.tsx](src/renderer/src/ParkedTray.tsx) — column header `Partition` (L204) over a `shortPartition()` id (L217), buttons `Remount` (L246) and `Destroy` (L256). Screens `happy-14-parked-drawer.png`, `happy-13-parked-dock.png`.

**Principle:** *Developer-internal jargon surfaced to users* + *inconsistent vocabulary.* "Partition" is an Electron `session.fromPartition` term; "Remount" is React/filesystem language; "Destroy" appears nowhere else (the app closes cells with **Close** — "Close cell", "Close All", "Quit"). The manifest itself describes Remount as "click to restore".

**Fix:** `Partition` → **"Profile"** (or drop the column; keep the id on hover); `Remount` → **"Restore"** (matches the Workspaces submenu); `Destroy` → **"Discard"**. A non-engineer should read the drawer without a glossary.

### 10 — "Grid" menu is half layout, half launch console *(placement, medium)*
**Where:** Grid menu ([AppShell.tsx:567-579](src/renderer/src/shell/AppShell.tsx#L567)) interleaves bulk run-actions (`Verify All Proxies`, `Reload All Cells`, `Hard Reload All`) with pure layout (`1×1 Grid` … `5×6 Grid`, `Reset grid layout`). The same bulk actions also live in the Advanced toolbar ([ConfigToolbar.tsx:345-358](src/renderer/src/config/ConfigToolbar.tsx#L345)).

**Principle:** *Menu name as promise* (Grid = how cells are arranged) + *one concept, one home* (Verify/Reload now scattered across Grid menu and Advanced toolbar). A user wanting "reload everything" has no intuitive menu, and "Grid" isn't it.

**Fix:** keep the size presets + reset under Grid; move bulk cell actions to a dedicated **"Actions"** (or "Cells") menu, or let the Advanced toolbar be their single home and drop them from the menu bar. Don't make "Grid" mean two unrelated things.

### 13 — Onboarding sets the wrong noun on screen one *(microcopy, medium)*
**Where:** StarterDialog card "Same URL across **tabs**" + a "**Tabs**" spinner ([StarterDialog.tsx:126,139](src/renderer/src/surfaces/StarterDialog.tsx#L126)); subtitle correctly says "Open many isolated **browsers**" (L118). Everywhere downstream they're **cells** (`cell-tile`, "Close cell", parked "cells").

**Principle:** *Conceptual model, set on first contact.* "Tabs" implies one window with browser tabs; Panoptly's unit is an independently-proxied browser in a grid cell. The first screen teaches the wrong metaphor, then the rest of the app contradicts it.

**Fix:** "Same URL across **cells**" with a "Cells" spinner (or "browsers" to echo the subtitle) — anything but "tabs". Consistency from screen one prevents the "wait, where are my tabs?" stall.

---

## Red-team cull (considered, dropped or down-ranked)
- **"Mute All" appears in toolbar bulk cluster + Advanced toolbar + per cell** — *kept out.* That's the legitimate bulk-action pattern (one bulk home + a per-item control); unlike throttle it isn't a stored preference and isn't missing from where users look. Not a violation.
- **"Reload / Relaunch" menu button** ([ConfigToolbar.tsx:348](src/renderer/src/config/ConfigToolbar.tsx#L348)) — slash-joined, but reload and relaunch are genuinely distinct operations and naming a *menu* (a category) after both is acceptable. Low value; left off the table.
- **"IP/GEO" filter pill** — the slash joins two real, distinct facets (exit IP and geo), so it's a compound label, not a synonym pair. Only nit is the shouting caps → "IP / Geo". Too minor to rank.
- **"Apply to Table" import button** — "Table" is the Advanced panel the user is looking at; acceptable in context. Not flagged.
