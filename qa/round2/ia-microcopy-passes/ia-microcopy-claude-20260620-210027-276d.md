# Panoptly — Information-Architecture & Microcopy pass (Round 2)

Scope: placement / IA and microcopy only — **separate** from the general UX pass. Judged against
the screens in [qa/round2/ux-screens/](ux-screens/) and the label source (the **renderer** menu bar
in [AppShell.tsx](../../src/renderer/src/shell/AppShell.tsx), not the native menu — see note). Standard
applied: **human intuition** — would a real person look *here* for this, and does each menu hold what
its name promises? Led with problems; weak/borderline items culled or marked Low with the reasoning shown.

> **Surface note.** The window is `frame: false` ([index.ts:1396](../../src/main/index.ts#L1396)),
> so the native `Menu.setApplicationMenu` menu in [index.ts:1524](../../src/main/index.ts#L1524) is
> **never shown**; users see the renderer-drawn menu bar. The native menu still registers the
> accelerators (Ctrl+S etc.) and its labels have drifted from the renderer's — that's finding **F17**.

## Summary matrix (lead with the worst)

| # | Finding | Type | Principle | Severity | Effort | Confidence |
|---|---------|------|-----------|----------|--------|------------|
| F1 | File menu shows **two items named "Export"** meaning different things | microcopy | Two controls, same name, different meaning | **High** | Low | High |
| F2 | **"Export / Share Workspace"** — slash-joined synonyms | microcopy | Slash-joined synonyms | High | Low | High |
| F3 | **"Throttle inactive cells" lives under View** | placement | Conceptual-model match (Norman) / gulf of execution | Medium | Low | High |
| F4 | **"Edit" menu holds only "Settings…"** (no edit actions) | placement | Consistency & standards / Jakob's Law (Nielsen #4) | Medium | Low | High |
| F5 | **Bulk cell actions live under a menu named "Grid"** | placement | Menu name is a promise (conceptual-model match) | Medium | Medium | Med-High |
| F6 | **"Export" overloaded across three surfaces/objects** | microcopy | Overloaded label / findability | Medium | Low | High |
| F7 | **"New session…"** uses old vocabulary among "Workspace" siblings | microcopy | Inconsistent/duplicated vocabulary | Medium | Low | High |
| F8 | **Two "save the workspace" mechanisms** with overlapping names | placement | One concept, one home / findability | Medium | Med | Med |
| F9 | **"Mirror / Co-pilot mode"** — slash-joined dual naming for one feature | microcopy | Slash-joined synonyms | Med-Low | Low | High |
| F10 | **"Cell Browser Bars"** — vague/jargony toggle label | microcopy | Ambiguous label | Med-Low | Low | Med |
| F11 | **"Partition" column** exposes an Electron-internal field | microcopy | Developer-internal jargon surfaced | Med-Low | Low | Med |
| F12 | **Toggle voice inconsistent** in View (nouns vs imperative verb) | microcopy | Inconsistent voice/tense | Low | Low | High |
| F13 | **"Toggle Fullscreen"** — dev phrasing + "Full screen" spelling drift | microcopy | Developer voice / consistency & standards | Low | Low | High |
| F14 | **Menu capitalization inconsistent** (Title Case vs sentence case) | microcopy | Consistency & standards | Low | Low | High |
| F15 | **"Reload All Cells" vs "Hard Reload All"** — non-parallel | microcopy | Inconsistent labels / parallelism | Low | Low | High |
| F16 | **"Destroy"** (parked drawer) — harsh dev verb vs "Close cell" elsewhere | microcopy | Developer voice / consistency | Low | Low | Med |
| F17 | **Stale parallel native menu** — label drift vs the visible renderer menu | placement | Consistency (source of truth) | Low | Med | High |

---

## Detail (location · why it's wrong for a human · fix)

### F1 — Two File-menu items both named "Export" *(microcopy, High)*
**Location:** File menu — [happy-07-file-menu.png](ux-screens/happy-07-file-menu.png);
[AppShell.tsx:522](../../src/renderer/src/shell/AppShell.tsx#L522) (`Export / Share Workspace`) and
[AppShell.tsx:542](../../src/renderer/src/shell/AppShell.tsx#L542) (`Export`).
**Why:** The screenshot shows "Export / Share Workspace" and, three rows down, "Export". They are
different objects: the first writes a **workspace file** (layout + URLs + endpoints, to share/reuse);
the second exports the **results data table** (CSV/TSV/JSON + clipboard copies). A human scanning the
menu sees "Export" twice and cannot predict which is which — the textbook "two controls with the same
name meaning different things." **Fix:** Name each by its object. Workspace one → **"Share Workspace…"**
(see F2); data one → **"Export Data…"** (or "Export Table…"). Result: "Share Workspace…" / "Export
Data…" — no collision.

### F2 — "Export / Share Workspace" is slash-joined synonyms *(microcopy, High)*
**Location:** [AppShell.tsx:522](../../src/renderer/src/shell/AppShell.tsx#L522);
[new-workspace-export-submenu.png](ux-screens/new-workspace-export-submenu.png).
**Why:** In this product, *exporting* a workspace file **is** how you *share* it — the two words name
one act. No shipping product writes "[word] / [synonym]" in a menu; the slash signals the team couldn't
decide. The submenu copy ("Share-safe", "nothing about your provider leaves",
[workspaceExport.ts:26](../../src/shared/workspaceExport.ts#L26)) already leans on *sharing*.
**Fix:** Pick one word — **"Share Workspace…"** (resolves F1 too). The three presets inside
(Share-safe / Whole setup / Proxies only) already carry the nuance.

### F3 — "Throttle inactive cells" is under the View menu *(placement, Medium)*
**Location:** View menu — [happy-08-view-menu.png](ux-screens/happy-08-view-menu.png);
[AppShell.tsx:588](../../src/renderer/src/shell/AppShell.tsx#L588).
**Why:** "View" promises presentation/display. Throttling is a **runtime/CPU resource control** — its
own tooltip says "save CPU/GPU" ([AppShell.tsx:673](../../src/renderer/src/shell/AppShell.tsx#L673)).
A person whose intent is "cut CPU usage" will open Settings, not View — the gulf of execution is wide.
It's borderline because throttling has a visible side effect, which is exactly why you judge by
*primary purpose* (resource control), not by the rule. There is already a **Settings ▸ Privacy & perf**
tab ([SettingsDialog.tsx:207](../../src/renderer/src/surfaces/SettingsDialog.tsx#L207)) that is the
intuitive home, sitting beside "Block images & media for speed". **Fix:** Remove from View; add a
"Throttle inactive cells to save CPU/GPU" switch under **Privacy & perf**. Keep the always-visible
toolbar gauge toggle ([AppShell.tsx:676](../../src/renderer/src/shell/AppShell.tsx#L676)) as the quick
control — that mirror is legitimate; the *menu* home is the defect.

### F4 — "Edit" menu contains only "Settings…" *(placement, Medium)*
**Location:** Edit menu — [AppShell.tsx:561-565](../../src/renderer/src/shell/AppShell.tsx#L561-L565).
**Why:** Jakob's Law: in every other app "Edit" means Undo/Redo/Cut/Copy/Paste/Find. Here it holds a
single "Settings…" and no edit actions — the menu name is a broken promise in both directions: someone
hunting for undo/copy finds nothing, and someone hunting for Settings would never guess "Edit."
Settings is *also* reachable via the gear button and Ctrl+, ([AppShell.tsx:748](../../src/renderer/src/shell/AppShell.tsx#L748)),
so the menu adds a category nobody needs. **Fix:** Drop the Edit menu; move **"Settings…"** into the
File menu (Windows convention — near Quit) or leave it to the gear + Ctrl+,. Reintroduce "Edit" only
when there are real edit actions to hold.

### F5 — Bulk cell actions live under a menu named "Grid" *(placement, Medium)*
**Location:** Grid menu — [AppShell.tsx:569-571](../../src/renderer/src/shell/AppShell.tsx#L569-L571)
("Verify All Proxies", "Reload All Cells", "Hard Reload All").
**Why:** "Grid" reads as the **layout/arrangement** (rows×cols presets, "Reset grid layout"). Verifying
proxies and reloading browsers are bulk **runtime operations on the cells**, not the grid's shape. A
person who wants to "re-check my proxies" or "reload everything" won't open a menu named Grid — the name
doesn't hold what they expect. **Fix:** Either rename the sizing group's menu to **"Layout"** and put
the three bulk actions in a new **"Actions"** (or "Cells") menu, or at minimum move those three out of
Grid. (These actions also exist on the Advanced toolbar and the row-1 icon buttons — that menu↔toolbar
mirroring is conventional and fine; the issue is solely the *category name*.)

### F6 — "Export" is overloaded across three surfaces *(microcopy, Medium)*
**Location:** (a) File ▸ "Export / Share Workspace" [AppShell.tsx:522](../../src/renderer/src/shell/AppShell.tsx#L522);
(b) File ▸ "Export" (data) [AppShell.tsx:542](../../src/renderer/src/shell/AppShell.tsx#L542);
(c) Proxies popover ▸ "Export file ▸ Export as .txt/.csv"
[ProxyPoolBar.tsx:208-214](../../src/renderer/src/config/ProxyPoolBar.tsx#L208-L214) —
[new-proxy-pool-export-menu.png](ux-screens/new-proxy-pool-export-menu.png).
**Why:** Three "Export" actions, three different objects (workspace / data table / proxy pool), none
qualified. A user can't build a stable mental model of what "Export" does because it depends entirely on
where they happen to be. **Fix:** Always pair "Export" with its object — **"Share Workspace…"**,
**"Export Data…"**, **"Export Proxies ▸ .txt / .csv"** (rename "Export file" → "Export proxies").

### F7 — "New session…" uses retired vocabulary *(microcopy, Medium)*
**Location:** [AppShell.tsx:515](../../src/renderer/src/shell/AppShell.tsx#L515); it opens the
"Welcome to Panoptly" StarterDialog ([App.tsx:911](../../src/renderer/src/App.tsx#L911) →
`openStarter`).
**Why:** Its siblings are Save / Open / Export-Share **Workspace**, and the source comment states
Session/Pools/Workspaces are now one "Workspace" concept
([AppShell.tsx:517](../../src/renderer/src/shell/AppShell.tsx#L517)). Leading the menu with "New
**session**…" reintroduces the very word the redesign retired, making a user wonder whether a "session"
and a "workspace" are the same thing. **Fix:** **"New Workspace…"** (or "Start Over…"). Reserve
"session" for the cookie-store concept where it still legitimately lives — Settings "session mode"
(fresh/persistent) and the per-cell "reuse session" relaunch.

### F8 — Two "save the workspace" mechanisms with overlapping names *(placement, Medium)*
**Location:** File ▸ **"Save Workspace"** (Ctrl+S → file dialog)
[AppShell.tsx:518](../../src/renderer/src/shell/AppShell.tsx#L518) **vs** File ▸ Workspaces ▸
**"Save current as…"** (named in-app list) [WorkspacesMenu.tsx:80](../../src/renderer/src/shell/WorkspacesMenu.tsx#L80) —
[new-workspaces-submenu-saved.png](ux-screens/new-workspaces-submenu-saved.png).
**Why:** Two homes for "save my workspace," with nothing signposting that one writes a file to disk and
the other stores a named entry in-app. A person who already used "Save Workspace" has no reason to also
discover the named list, and vice-versa — "which one is real?" **Fix (copy-level, ships now):**
disambiguate — top-level **"Save Workspace to File…"** vs the list's **"Save current arrangement as a
name…"**. **Fix (structural):** fold the two persistence models together — already on the backlog
(persistence redesign sign-off).

### F9 — "Mirror / Co-pilot mode" is slash-joined dual naming *(microcopy, Med-Low)*
**Location:** toolbar mirror toggle tooltip + aria-label —
[AppShell.tsx:704-716](../../src/renderer/src/shell/AppShell.tsx#L704-L716).
**Why:** "Mirror" and "Co-pilot" are two names for **one** mode, joined by a slash — same defect class
as F2. "Co-pilot" appears nowhere else; the feature's own chrome uses mirror/lead language ("LEADER"
pill, "Lead" button, [CellChrome.tsx:231-241](../../src/renderer/src/CellChrome.tsx#L231-L241)).
*(Contrast: the Advanced toolbar's "Reload / Relaunch" [ConfigToolbar.tsx:348](../../src/renderer/src/config/ConfigToolbar.tsx#L348)
slash-joins two genuinely **distinct** actions and is tolerable — this is why you reason about whether
the two words are synonyms, not just match the "/" rule.)* **Fix:** **"Mirror mode"** everywhere.

### F10 — "Cell Browser Bars" is vague/jargony *(microcopy, Med-Low)*
**Location:** View menu — [AppShell.tsx:587](../../src/renderer/src/shell/AppShell.tsx#L587);
[happy-08-view-menu.png](ux-screens/happy-08-view-menu.png).
**Why:** It toggles the per-cell chrome strip (back/forward, URL bar, status dot). "Browser Bars" is
not a term users hold; they think "address bar" or "toolbar." **Fix:** **"Cell address bars"** or
**"Per-cell toolbars"** — name what's shown.

### F11 — "Partition" column exposes an Electron internal *(microcopy, Med-Low)*
**Location:** Parked-cells drawer table header —
[ParkedTray.tsx:204](../../src/renderer/src/ParkedTray.tsx#L204);
[happy-14-parked-drawer.png](ux-screens/happy-14-parked-drawer.png).
**Why:** "Partition" is the Electron `session.fromPartition` term; the cell shows `shortPartition(...)`,
a raw id hash. Users reason about the proxy/cell, not a "partition." Worse, the next column is also
session-flavoured (the fresh/persist badge under header **"Session"**), so two adjacent columns both
read as "session," one of them debug noise. **Fix:** Drop the Partition column (Slot + Last URL +
Session badge already identify the row) or rename it **"Session ID"** and treat the hash as
copy-on-hover detail only.

### F12 — Toggle voice is inconsistent in View *(microcopy, Low)*
**Location:** [AppShell.tsx:586-588](../../src/renderer/src/shell/AppShell.tsx#L586-L588).
**Why:** Checkable toggles should read as the **state/thing** being toggled, consistently. Here two are
nouns ("Proxy Labels", "Cell Browser Bars") and one is an imperative verb ("Throttle inactive cells").
**Fix:** Make all three states — "Proxy labels", "Cell address bars", "Inactive-cell throttling" — or,
once F3 moves throttle out, the remaining two are already noun-states.

### F13 — "Toggle Fullscreen" — dev phrasing + spelling drift *(microcopy, Low)*
**Location:** View menu [AppShell.tsx:618](../../src/renderer/src/shell/AppShell.tsx#L618) ("Toggle
Fullscreen") vs caption button `title="Full screen"`
[AppShell.tsx:754](../../src/renderer/src/shell/AppShell.tsx#L754).
**Why:** "Toggle X" is internal voice (toggle *to what?*); the standard convention is "Enter/Exit Full
Screen" or just "Full Screen." It's also inconsistent with its own neighbour, which **is** stateful
("Switch to light theme"). And the spelling drifts: "Fullscreen" (menu) vs "Full screen" (caption).
**Fix:** **"Full Screen"** (or stateful "Enter/Exit Full Screen"); standardize the spelling everywhere.

### F14 — Menu capitalization is inconsistent *(microcopy, Low)*
**Location:** throughout the menu bar — e.g. Title Case "Proxy Labels", "Verify All Proxies", "Save
Workspace", "1×1 Grid" vs sentence case "Throttle inactive cells", "Reset grid layout", "Hard reload
(ignore cache)", "Open a list of URLs…".
**Why:** Mixed casing in one menu system reads as unfinished. **Fix:** Standardize on **sentence case**
(modern Fluent/Microsoft convention): "Proxy labels", "Verify all proxies", "Save workspace", "1×1
grid"… Apply app-wide.

### F15 — "Reload All Cells" vs "Hard Reload All" — non-parallel *(microcopy, Low)*
**Location:** Grid menu [AppShell.tsx:570-571](../../src/renderer/src/shell/AppShell.tsx#L570-L571).
**Why:** The hard variant drops the noun ("…All" vs "…All Cells") within the same group; the native
menu even keeps it ("Hard Reload All Cells", [index.ts:1638](../../src/main/index.ts#L1638)), so the
renderer is the regression. **Fix:** "Reload all cells" / "Hard reload all cells" (parallel).

### F16 — "Destroy" (parked drawer) vs "Close cell" elsewhere *(microcopy, Low)*
**Location:** [ParkedTray.tsx:256](../../src/renderer/src/ParkedTray.tsx#L256) ("Destroy") vs
[CellChrome.tsx:420](../../src/renderer/src/CellChrome.tsx#L420) / overflow "Close cell".
**Why:** "Destroy" is harsh, developer-flavoured, and inconsistent with the "Close cell" verb used for
the same family of objects. The act *is* more permanent (discards the preserved session) — but that's
communicated by the word "session," not by violence. **Fix:** **"Discard"** (matches the trash icon and
the permanence) — e.g. "Discard" with an optional "Discard parked session?" — not "Destroy."

### F17 — Stale parallel native menu drifts from the visible one *(placement/consistency, Low)*
**Location:** [index.ts:1524-1726](../../src/main/index.ts#L1524-L1726) (native) vs
[AppShell.tsx:513-626](../../src/renderer/src/shell/AppShell.tsx#L513-L626) (renderer).
**Why:** The native menu is invisible (frame:false) but still owns the accelerators, and its labels have
drifted: "Save Session"/"Load Session"/"Export" (native) vs "Save Workspace"/"Open Workspace…" /two
Exports (renderer). The keyboard binding a user relies on (Ctrl+S) is defined far from, and labelled
differently than, the visible item it triggers. Low user impact today, real drift/maintenance hazard
(and the contradictory labels would surface immediately if the frame setting or platform changed).
**Fix:** Make one source authoritative — drive the renderer labels and the accelerators from a shared
definition, or strip the native menu to an explicitly accelerator-only role with labels kept in sync.

---

## Culled (considered, not worth a row)
- **"Reload / Relaunch"** menu-button label ([ConfigToolbar.tsx:348](../../src/renderer/src/config/ConfigToolbar.tsx#L348)) —
  slash joins two **distinct** actions the menu actually contains; acceptable (see F9 reasoning).
- **"Quick proxies" (popover) vs "Proxies" (button/import) vs "Proxy" (column)** — same concept, mildly
  varied names, but each is scoped by its surface and reads clearly in context.
- **Verify-all appearing in Grid menu + row-1 button + Advanced toolbar + per-cell** — menu/toolbar
  mirroring of a bulk action is conventional, and the per-cell "Re-verify proxy" is a *different* scope.
- **Proxy error labels** ("Auth failed"/"Timed out"/"Unreachable" → 3-line tooltip) — good progressive
  disclosure, not a defect.
- **StarterDialog card titles / "Start blank"** — clear enough with their descriptions; general-UX pass territory.
