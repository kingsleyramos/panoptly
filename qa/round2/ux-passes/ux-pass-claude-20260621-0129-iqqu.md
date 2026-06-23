# Panoptly — UX design analysis (Round 2)

**Source:** `claude` · **Run id:** `20260621-0129-iqqu`
**Material:** `qa/round2/ux-screens/` (manifest click paths) — reviewed fresh, no Round-1 anchoring.
**Method:** Two lenses tagged per finding — **(C)** cold first-timer (proxies + a URL, no docs); **(P)** daily power user (20–30-cell batches). Principles: Nielsen's 10 heuristics, Norman (conceptual model / mapping / affordance-signifier / feedback / constraints / discoverability), **POLA** = principle of least astonishment as catch-all. Special attention to interaction-across-states (disable-vs-hide, spatial stability, recognition-over-recall, hidden modes, progressive-disclosure rule, visibility of system status).
**Capture caveat:** live-cell **bodies** read blank by a `WebContentsView` capture limit, not a defect. Anything that needs the page *inside* a cell is tagged **needs-live-verification**.

No praise below — this leads with problems by design. Several genuinely good behaviors (disabled-in-place batch actions, two-click Close-All, honest "passwords never leave" export copy, non-coercive Skip in the creds dialog, parked-dock "session preserved · dormant" status) are noted only where they bound a finding.

---

## Core-task traces (where the friction lands)

1. **Cold start → verified grid.** StarterDialog (`onboarding-01`) → "Start blank" → type URL → **Launch**. Works, but the model the user forms is muddied by *tabs / cells / slots / browsers* used interchangeably (**F1**), and the top-bar control cluster the user will need next (device, location, mirror, verify-all) is a row of unlabeled icons (**F2**).
2. **Spot one dead proxy, relaunch only it.** `fail-01` / `new-fail-*` make proxy failures loud (red strip) and scannable, and the per-row reload / overflow→Relaunch is right there — this task is well served. The gap is the **crashed** cell, which is the quietest failure on screen despite being the most broken (**F4**).
3. **Save a workspace & reopen it.** `happy-07` + `new-workspaces-submenu-*`: the user meets *Save Workspace (Ctrl+S)*, *Open Workspace…*, a *Workspaces ▸* library with its own *Save current as…*, **and** two separate *Export* entries. Forming "where did my workspace go and which Export do I want" is the hard part (**F6**), compounded by naming through an input nested two menus deep (**F9**).
4. **Share a workspace / proxy set.** `new-workspace-export-submenu`: this is the strongest flow — safest option first, "passwords never included", "nothing about your provider leaves." Re-opening a shared file triggers the creds dialog (`new-missing-creds-dialog`), which is honest and non-coercive. Minor trust polish only (**F12**).
5. **Mirror mode + hand off leader.** `happy-12`: mode state is well signalled (dashed followers, solid leader ring, broadcast ←→ appear). Two snags: entry is an unlabeled cursor icon (**F2**), and the **"LEADER"** status pill vs the **"Lead"** action button differ by one letter (**F11**).
6. **30-cell layout, manage audio/throttle.** `happy-15` + bulk cluster: the always-on Mute-all / Throttle shortcuts and the resizable slot table serve this well. The friction is that at 3×4 and denser the per-cell **URL disappears** from the chrome, leaving only the exit IP (**F5**), and global device/throttle scope vs per-cell overrides is ambiguous (**F15**).

---

## Findings — ranked (severity, then effort)

| # | Finding (short) | Lens | Principle | Severity | Effort | Conf. |
|---|---|---|---|---|---|---|
| F1-priv | Invalid/unparseable proxy → cell still reads **"live"**; unclear if it falls back to a direct, real-IP connection | C·P | Visibility of status (N#1); error prevention (N#5); POLA | **major** | M | med · *needs-live-verification* |
| F2 | Mirror toggle + device/verify/reload are **unlabeled icons** next to labeled "Auto"/"Location" | C | Discoverability; recognition>recall (N#6); consistency (N#4) | **major** | M | high (icons) · med (functions) |
| F3 | **Destroy** (parked cell) is one-click irreversible, beside **Remount**, while **Close All** demands a 2-click confirm | P | Error prevention (N#5); consistency (N#4); POLA | medium | S | high |
| F4 | **Browser crash** is the quietest failure: no red strip, no toolbar badge, and a stale green proxy badge | P·C | Mapping (severity→salience); visibility (N#1); consistency | medium | S–M | high |
| F5 | In dense grids the chrome shows the **exit IP in place of the URL** — can't tell which site a cell holds | P | Recognition>recall (N#6); visibility; POLA (state/width swap) | medium | M | med-high · *needs-verif (hover)* |
| F6 | **Dual workspace persistence** (file Save/Open vs in-app *Workspaces* library) **+ two "Export"** items in one menu | C·P | Conceptual model; consistency (N#4); POLA | medium | M–L | med (IA-adjacent) |
| F7 | Primary **Launch relocates + relabels** when Advanced opens (row-2 *Launch* → *Launch / Navigate All* one row down) | P | Spatial stability; hidden mode; consistency (N#4) | minor | M | high |
| F8 | Grid-preset **shortcut column mixes real accelerators with echoes** of the size; Ctrl+N mapping is unpredictable | P | Mapping; consistency (N#4); POLA | minor | S | high |
| F9 | Saving a workspace/pool **name is typed into an input nested 2 levels deep** in a transient menu | P | Efficiency (N#7); error prevention (accidental dismiss) | minor | M | med · *needs-verif (dismiss)* |
| F10 | **Terminology drift**: tabs / cells / slots / browsers for the same unit (even within one popover) | C | Match real world (N#2); consistency (N#4); conceptual model | minor | M | high |
| F11 | Mirror **"LEADER"** status pill vs **"Lead"** action button differ by one letter | P·C | POLA; consistency (N#4); affordance vs status signifier | minor | S | high |
| F12 | Creds dialog: **no reveal toggle**, and it never says **where** saved passwords go (OS keychain) | C·P | Feedback/visibility (N#1); trust; error prevention | minor | S | high |
| F13 | Onboarding "**no proxy needed**" tag on only the middle card implies the others *do* need a proxy | C | POLA; consistency (N#4); honest signifier/constraint | minor | S | med-high |
| F14 | Cookie behavior **split across two Settings tabs** (session mode vs "clear cookies on every launch") | P | Conceptual model; POLA | minor | M | med |
| F15 | Global **device/location/throttle scope is ambiguous** vs per-cell viewport/zoom overrides | P·C | Mapping/conceptual model; visibility | minor | M | med |
| F16 | Dark-theme **cell-chrome icons are dim** (back/fwd/reload, grey-on-near-black) | P | Contrast/accessibility (WCAG); visibility | polish | S | low-med · *needs-verif* |

Severity tally: **2 major · 4 medium · 9 minor · 1 polish.** No blockers — the app is usable end-to-end.

---

## Findings — detail (principle → reasoning → better design)

### F1-priv · Invalid proxy, yet the cell reads "live" — possible silent real-IP leak — **major**
*Screens:* `fail-07b-table-invalid-proxies.png` (rows 1–4: Proxy *Invalid format* in red, **Browser = live** green), `fail-07-import-malformed-test.png`.
**Principle:** Visibility of system status (N#1) + error prevention (N#5) + POLA. **Reasoning:** for a privacy/proxy tool the one question that must never be answered wrong is "is my traffic actually going through the proxy?" Four rows show an unparseable proxy *and* a calm green **live** browser dot. A green "live" reads as "fine." If a cell whose proxy can't be parsed still navigates over a **direct** connection, the user is browsing on their real IP while the headline says live — the worst possible mismatch between status and reality. Even if it's blocked, the screen doesn't say so. **Better design:** a cell with an invalid/unresolved proxy must not present as ordinary-live. Either hard-block navigation until a valid proxy resolves, or render the cell with an unmistakable **"UNPROTECTED · direct IP"** state (danger token, not green). Tag the toolbar with it too. **needs-live-verification:** confirm the actual network path for an invalid-proxy cell.

### F2 · Unlabeled top-bar icon cluster; Mirror mode hides behind a cursor glyph — **major (C)**
*Screens:* `new-status-badges-closeup.png`, `new-bulk-cluster-closeup.png`, `onboarding-02-default-collapsed.png`, `happy-12-mirror-mode.png`.
**Principle:** Discoverability + signifiers (Norman); recognition-over-recall (N#6); consistency (N#4). **Reasoning:** the right cluster mixes labeled controls (**"Auto"**, **"Location"**) with bare icons (mirror/co-pilot cursor ▷, phone, monitor, verify-all ✓-circle, reload-all ↻-circle, gear). A cold user cannot recognize that the cursor icon opens an entire *Mirror* mode, or that ✓-circle re-verifies every proxy — they must hover-hunt or open menus. The inconsistency (some labeled, some not, same altitude) is itself astonishing. **Better design:** make labeling consistent in this strip. Group phone/monitor/Auto as a labeled **Device** segmented control; give Mirror a text label or a clearer 2-pane "mirror/co-pilot" icon with a persistent tooltip; label or relocate verify-all/reload-all beside their text equivalents. Tooltips help but don't fix recognition-at-rest.

### F3 · "Destroy" is one-click irreversible next to "Remount"; "Close All" isn't — **medium (P)**
*Screens:* `happy-14-parked-drawer.png` (per-row **Remount | Destroy**, no confirm) vs `fail-04-close-all-confirm.png` (**Close All** → 2-click "Confirm Close (12)").
**Principle:** Error prevention (N#5) + consistency (N#4) + POLA. **Reasoning:** the app already establishes a "destructive actions arm before they fire" pattern for Close All, then drops it for **Destroy**, which permanently discards a cell's session/partition. Worse, Destroy sits immediately beside **Remount** (the benign restore) — adjacent buttons, opposite consequences, no guard. A single mis-click on a 30-row list is unrecoverable. **Better design:** match the Close-All pattern — arm-to-confirm on Destroy, or an undo toast after destroy. Visually separate the two (danger token on Destroy only; spacing). Add **Remount all** for the bulk path.

### F4 · Browser crash is the quietest failure on the grid — **medium (P·C)**
*Screens:* `new-fail-crashed-grid.png`, `new-fail-crashed-closeup.png` (dark strip + small red ✖ dot + inline "Relaunch" + **stale green** "203.0.113.7 · San Fra…") vs proxy failures `new-fail-network-grid.png` (full **red strip**); toolbar `new-proxy-dead-count.png` shows *"3 proxy-dead"* but **no crash count**.
**Principle:** Mapping (severity should map to salience); visibility of status (N#1); consistency (N#4). **Reasoning:** a crashed renderer is a *dead page* — arguably more severe than a failed proxy — yet it gets the gentlest treatment: no red strip, no headline badge, and it even keeps a green proxy badge from before the crash, implying health. Scanning a 30-grid, the user's eye is pulled to proxy failures and slides past the crash. **Better design:** give crashes the same loud strip treatment (red/amber) as proxy failures; add a toolbar headline count (e.g., **"1 crashed"**); and neutralize/grey the now-stale proxy badge on a crashed cell. Keep the inline Relaunch.

### F5 · Dense-grid chrome drops the URL, shows only the exit IP — **medium (P)**
*Screens:* `happy-09b-cell-chrome-verified-closeup.png` & `happy-09-live-grid-3x4.png` (IP only, **no URL**) vs `fail-01b-auth-chrome-closeup.png` (failed cell **shows URL**) vs `happy-16-grid-1x1.png` / `happy-13-parked-dock.png` (wide cells show **both**).
**Principle:** Recognition-over-recall (N#6); visibility; POLA (the same slot shows different content depending on verify-state and width). **Reasoning:** the responsive rule drops the URL first, so precisely when the user has the most cells (12–30) they lose "which site is this?" at a glance — and a *failed* cell shows the URL while a *verified* one hides it, which is backwards from intuition. Mitigated by the Advanced table (URLs present) and possibly hover, but the grid is the primary surface. **Better design:** never fully drop the URL — show favicon + host even when truncated, or let the user pick the dense-grid label via **View ▸ Cell label: URL / Exit IP / Both**. At minimum keep state-independent content ordering. **needs-live-verification:** does hover/focus reveal the URL?

### F6 · Two workspace persistence systems + two "Export" items — **medium (C·P)**
*Screens:* `happy-07-file-menu.png` (Save Workspace · Open Workspace… · **Export / Share Workspace ▸** · Workspaces ▸ · **Export ▸**), `new-workspaces-submenu-saved.png` (*Save current as…* inside Workspaces).
**Principle:** Conceptual model (Norman); consistency (N#4); POLA. **Reasoning:** "save and reopen" forces a choice the UI never explains — file-based *Save/Open Workspace* (Ctrl+S/O) vs the in-app *Workspaces* library with its own *Save current as…*. Two verbs for the same intent, at two altitudes. And two literal **"Export"** entries in one menu give no way to predict which is which. (Acknowledged: the deeper menu structure belongs to the separate IA pass — flagged here for the interaction/labeling confusion only.) **Better design:** one vocabulary. Make *Workspaces* the library (Open / Save / Save As inside it) and *Export / Share…* the "produce a file to send" path — and collapse the second bare *Export* into it or rename it to its actual payload (e.g., "Export report…"). Consider a single Workspaces dialog instead of in-menu inputs (see F9).

### F7 · Primary Launch moves and renames when Advanced opens — **minor (P)**
*Screens:* `onboarding-02` / `happy-02-empty-grid.png` (row-2 **Launch ▾** present, collapsed) vs `happy-01-config-panel-open.png` (row-2 Launch **gone**; **Launch / Navigate All** appears one row down in the Advanced toolbar).
**Principle:** Spatial stability / muscle memory; hidden mode (Tesler); consistency (N#4). **Reasoning:** applying the disable-vs-hide rule honestly — launching is core, frequent, and *still available* with Advanced open, so the control should keep a stable home, not vanish-and-reappear-elsewhere-relabeled. It isn't truly hidden (the replacement is close by and more capable), so this is minor, but toggling a panel still shifts where the primary CTA lives and what it's called, costing muscle memory. **Better design:** one fixed-position primary Launch across both states. Keep the row-2 *Launch* always present (Advanced toolbar omits its own), or promote *Launch / Navigate All* to the single stable primary shown in both states.

### F8 · Grid-preset shortcut column mixes accelerators with echoes; Ctrl+N is arbitrary — **minor (P)**
*Screen:* `happy-04-grid-popover.png` (right column: `Ctrl+1`, `1×2`, `2×2`, `Ctrl+2`, `2×4`, `Ctrl+3`, `4×5`, `bulk·Ctrl+6`).
**Principle:** Mapping (Norman); consistency (N#4); POLA. **Reasoning:** the right-aligned column reads as "shortcuts," but only four rows hold real accelerators; the rest **echo the grid size already printed at the left of the same row** ("1×2 … 1×2"). And the accelerators that exist don't map predictably — `Ctrl+2`→2×3, `Ctrl+3`→3×4, `Ctrl+6`→5×6 — so the number key doesn't relate to the layout. **Better design:** show an accelerator only where one exists (leave the cell blank otherwise — don't echo the dimension), and either give every preset a consistent key or re-map so the number tracks the layout.

### F9 · Workspace/pool naming is typed into an input two menus deep — **minor (P)**
*Screens:* `new-workspaces-submenu-saved.png` (*Save current as…* input inside File▸Workspaces▸), `new-proxy-pool-save-row-closeup.png` (Save-as row inside the Proxies popover).
**Principle:** Efficiency of use (N#7); error prevention; POLA. **Reasoning:** entering a name into a control nested in a transient menu/popover is fiddly and fragile — an errant outside click risks dismissing the surface mid-type, and it's an awkward place for a "name this thing" task the power user does often. **Better design:** promote naming/saving to a small focused dialog (or pin the popover open during entry) so the in-progress name can't be lost to a stray click. **needs-live-verification:** confirm whether an outside click discards the typed name.

### F10 · Terminology drift: tabs / cells / slots / browsers — **minor (C)**
*Screens:* `onboarding-01b-starter-cards-closeup.png` ("Same URL across **tabs**", "**Tabs** 6", "one per **tab**"), `happy-04-grid-popover.png` ("**Tabs** 6 = 2×3 grid" beside "6 **cells** — default layout"), `happy-15` / `edge-05` ("**slots**", "0 of 12 **slots**"), welcome line ("isolated **browsers**").
**Principle:** Match real world (N#2); consistency (N#4); conceptual model. **Reasoning:** four nouns for one unit — sometimes in the *same popover* — keeps the user re-deriving "are these tabs, cells, or windows?" The product's structural unit is a cell in a grid; calling it a "tab" also imports the wrong mental model (tabs share a window/session; these are isolated). **Better design:** pick one user-facing noun (recommend **cell**) and sweep all copy; reserve "browser"/"tab" for the one-line analogy in the welcome. Never mix "Tabs" and "cells" within a single surface.

### F11 · "LEADER" pill vs "Lead" button differ by one letter — **minor (P·C)**
*Screens:* `happy-12-mirror-mode.png`, `happy-12b-mirror-rings-closeup.png` (leader = filled **LEADER** pill; followers = outlined **Lead** button).
**Principle:** POLA; consistency (N#4); status-vs-action signifier. **Reasoning:** a status label ("this is the leader") and an action control ("make this the leader") that are one keystroke apart invite a misread under glance-speed scanning, which is exactly how a 12-cell mirror handoff happens. The filled-vs-outline treatment carries the real distinction; the words fight it. **Better design:** keep the status noun **LEADER** but make the action a distinct verb — **"Make leader"** / **"Take lead."**

### F12 · Creds dialog: no reveal, storage location unstated — **minor (C·P)**
*Screens:* `new-missing-creds-dialog.png` / `-closeup.png` ("isn't stored on this machine"; masked inputs; **Skip** / **Save passwords**).
**Principle:** Feedback/visibility (N#1); trust; error prevention. **Reasoning:** the copy is honestly non-coercive (good), but two trust/accuracy gaps remain: masked fields with no reveal make pasted proxy passwords un-verifiable (silent typo → cell stays parked, looks like a proxy fault), and the dialog says where passwords *aren't* stored but never where **Save passwords** *will* put them. For credentials, naming the vault builds trust. **Better design:** add a per-field show/hide toggle and one line: **"Stored in your OS keychain — never written to the workspace file."**

### F13 · "no proxy needed" tag on only one onboarding card — **minor (C)**
*Screen:* `onboarding-01b-starter-cards-closeup.png` (only **A list of URLs** is tagged "no proxy needed"; **Same URL across tabs** is untagged; intro says "proxies optional").
**Principle:** POLA; consistency (N#4); honest signifier/constraint. **Reasoning:** tagging exactly one of three on-ramps "no proxy needed" implies the untagged ones *do* require a proxy — contradicting "proxies optional" two lines above. The asymmetry manufactures a constraint that doesn't exist. **Better design:** drop the per-card tag (proxies are optional everywhere) or state it consistently — e.g., a single line that proxies attach only in the Advanced path.

### F14 · Cookie behavior split across two Settings tabs — **minor (P)**
*Screens:* `happy-05-settings-general.png` (Default session mode **Persistent/Fresh**, "Fresh = clean session each launch") + `happy-06-settings-privacy.png` ("**Clear cookies on every launch**").
**Principle:** Conceptual model; POLA. **Reasoning:** two controls in two tabs both govern cookie persistence, and their interaction (Persistent + clear-cookies vs Fresh) is left for the user to infer. A privacy-minded tester can't easily reason about the resulting matrix. **Better design:** co-locate them in one "Session" group and phrase the dependency: mode = Fresh/Persistent, with "even when Persistent, clear cookies each launch" as a sub-option.

### F15 · Global device/location/throttle scope vs per-cell overrides is ambiguous — **minor (P·C)**
*Screens:* top-bar phone/monitor/**Auto** + **Location** (global) vs `happy-11b-cell-overflow-menu-closeup.png` (**Cell viewport… / Cell zoom…** per-cell).
**Principle:** Mapping/conceptual model; visibility. **Reasoning:** the same concept (device/viewport/location) is settable globally *and* per cell, with no signal whether the global toggle retro-applies to all live cells or only seeds new launches, and how a per-cell override interacts. Managing emulation across a batch becomes guess-and-check. **Better design:** label the global cluster as a default ("New-cell device: Auto") or state its scope; show per-cell overrides as visibly distinct from the inherited default.

### F16 · Dim cell-chrome control icons (dark theme) — **polish (P)**
*Screens:* `happy-09-live-grid-3x4.png`, `happy-09b-cell-chrome-verified-closeup.png` (back/fwd/reload render dark-grey on near-black).
**Principle:** Contrast/accessibility (WCAG non-text ≥3:1); visibility. **Reasoning:** the quiet-chrome aesthetic pushes idle controls toward the floor; across 30 strips the actionable icons are hard to locate. **Better design:** raise idle icon contrast to ~3:1, or brighten on cell-hover so resting strips stay calm but controls are findable. **needs-live-verification:** measure actual ratios.

---

## Red-team cull — argued against, dropped

- **"Start blank" has no X / looks de-emphasized."** Dropped. It's a legitimate low-emphasis escape hatch for a 3-choice modal; Esc likely dismisses. Not worth a finding.
- **Two proxy-input surfaces (launch-bar "Quick proxies" vs Advanced "Proxies ▸").** Dropped. It's the *same* ProxyPoolBar component reused in two contexts — consistency, not duplication; the slight copy difference is appropriate to each context.
- **"Quick proxies" textarea shows blank while cells are live.** Dropped. It's a launch-time input, not a live editor; showing blank is defensible. Borderline, low value.
- **Throttle appears in both View menu and toolbar; verify-all/reload-all duplicated in Advanced toolbar.** Dropped as problems — duplication here aids discoverability (recognition). Folded the *labeling* concern into F2.
- **Overflow shows "Exit expanded view" possibly when not expanded.** Dropped. I could not confirm from the screenshot that the source cell was un-expanded, so I can't ground a bug. *If* the item is static rather than state-reflecting, it would be a minor mode-feedback issue worth a live check — but no evidence here.
- **"Save 1" on the pool save-row silently dedupes (2 identical lines → 1).** Dropped. Could equally be that parsing yielded one valid proxy; too speculative to assert, low value.
- **Highlighted empty cell in `onboarding-02` / red mark under "Launch."** Dropped as capture/focus artifacts, not design.
- **Hover row→cell glow is subtle at 30 cells.** Dropped to polish-noise; the feature is sound and the subtlety is borderline-perceptual.

---

## needs-live-verification (carry to a live pass)
1. **F1-priv** — does an invalid/unparseable-proxy cell actually navigate, and over what path (proxy vs direct/real-IP)? Highest priority.
2. **F5** — does hover/focus on a dense-grid verified cell reveal the URL?
3. **F9** — does clicking outside the nested name input discard a typed workspace/pool name?
4. **F16** — measured contrast of idle chrome icons (dark theme) vs WCAG 3:1.
5. Sanity: does toggling **Throttle** in the View menu stay in sync with the toolbar gauge (status consistency)?
