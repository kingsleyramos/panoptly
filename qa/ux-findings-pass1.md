# Panoptly — UX review (pass 1)

Source: `qa/ux-screens/` + its `manifest.md`/`manifest.json`, cross-read against the renderer
chrome source (`AppShell.tsx`, `ConfigToolbar.tsx`, `CellChrome.tsx`, `CellActionItems.tsx`,
`ProxyTable.tsx`, `ProxyPoolBar.tsx`, `StarterDialog.tsx`, `SettingsDialog.tsx`,
`ParkedTray.tsx`, `WorkspacesMenu.tsx`, `HelpDialog.tsx`).

Scope per brief: **Panoptly chrome only** — toolbars, config panel, popovers, menus, dialogs,
per-cell chrome strip, status dots, IP badges, mirror rings. Blank cell **bodies** are a
`WebContentsView` capture limitation and are **not** treated as findings. Anything that needs a
hover / animation / post-click state a static shot can't show is tagged **needs-live-verification**.

Audience is technical (QA, proxy testers, marketers); density is not penalized on its own —
friction is flagged only where it would actually slow that audience.

---

## 1. Coverage audit — surface that exists but was NOT captured

Cross-checking the manifest's 41 shots against the README/CLAUDE feature surface, these
states/controls/menus/flows are real app surface with **no screenshot**. Each is invisible to
this pass:

| # | Uncaptured surface | Where it lives | Why it matters |
|---|---|---|---|
| C1 | **Settings → Verification tab** (IP Echo URL field + "Reset to default") | `SettingsDialog.tsx` 3rd tab — visible but un-clicked in `happy-05`/`theme-04` | The IP-echo endpoint *is* proxy verification; the cold proxy tester who needs to repoint it has no reference. (README also mis-locates it as a "⚙ Settings popover".) |
| C2 | **Proxy-pool happy path** — `Load (N)` list, `Save as…` name-input row, `Delete a pool…` submenu, `Import file…`, `Export file` | `ProxyPoolBar.tsx`, inside config **Proxies ▾** | This is the literal "save a vetted set / bring it back next session" task. Only seen mid-`Test` in `fail-07`; the save/load happy path is unshown. |
| C3 | **URLs ▾ import popover** (config) | `ConfigToolbar.tsx` | Sibling of the captured Proxies popover; never shown. |
| C4 | **Open a list of URLs dialog** | `OpenUrlListDialog.tsx` | Both the Starter "A list of URLs" card and the launch-bar split-button dropdown lead here. Never captured. |
| C5 | **File → Workspaces submenu** (named save/load/delete + "Save current as…" input) | `WorkspacesMenu.tsx` | The one-click "bring back next session" flow. File menu top-level captured; submenu not. |
| C6 | **File → Export submenu** (CSV all/live, TSV, JSON, Copy IPs, Copy TSV) | `AppShell.tsx` | Export is a core deliverable for QA/marketing; submenu unshown. |
| C7 | **Reload / Relaunch ▾ popover** (config) — 4 reload modes + Relaunch All fresh/reuse + **Relaunch dead proxies (N)** | `ConfigToolbar.tsx` | "Relaunch dead proxies (N)" is the exact batch control for the dead-proxy task. Uncaptured. |
| C8 | **Grid menu, Edit menu, Help menu** open | `AppShell.tsx` | Only File + View captured. Grid holds Verify/Reload/presets/reset; all keyboard caps live there. |
| C9 | **In-app User Guide (F1)** | `HelpDialog.tsx` | Entire help surface uncaptured. |
| C10 | **Location picker open** (Off + city list) | `AppShell.tsx` `LocationPicker` | Only the closed "Location" trigger seen. |
| C11 | **Viewport picker open** (Auto / presets / custom Set) | `AppShell.tsx` `ViewportPicker` | Only the closed "Auto" trigger seen. |
| C12 | **Mobile / Desktop emulation active** state | toolbar toggles | The primary-tinted "on" appearance + any grid effect never shown. |
| C13 | **Cell viewport… / Cell zoom… submenus** | `CellActionItems.tsx` | Overflow menu captured; the two submenus' contents not. |
| C14 | **Throttle inactive cells = on** | View menu | Only the unchecked menu item shown; no on-state. |
| C15 | **Optional RAM / CPU table columns + the View ▸ Table columns submenu** + column resize/reorder handles | `ProxyTable.tsx` | The per-slot resource columns and the drag-resize/reorder affordances are never visible. |
| C16 | **Audio muted states** — grid `VolumeX` badge, muted-chrome tint, "Unmute All" | `CellTile.tsx`/`CellChrome.tsx` | Whole audio-management surface uncaptured. |
| C17 | **Proxy labels / nicknames populated** — amber italic on the cell + the nickname input row | `CellTile.tsx`/`ProxyTable.tsx` | A headline feature; never shown with data. |
| C18 | **Save-with-parked confirmation dialog** | per README, save flow | README says a confirm dialog appears when parked cells exist; uncaptured. |
| C19 | **Unreachable / HTTP-error proxy states** | verifier | Only `auth failed` + `timed out` captured; the other two categorized errors not. |
| C20 | **Toasts** (e.g. "No empty slot available…", export-saved) | `Toaster.tsx` | No toast captured at all. |
| C21 | **Solo / expanded ("Expand to fill") cell** | overflow → solo | Distinct from 1×1; uncaptured. |
| C22 | **Loading/verifying (amber pulse) + "live-but-unverified" (blue) dots** | status dots | Only steady green/red captured. *needs-live-verification* (transient). |
| C23 | **Mirror live cursor / scroll / click / type mirroring** | mirror mode | Inherently dynamic. *needs-live-verification*; no static evidence exists. |

---

## 2. Task traces (real manifest click paths) — friction per step

**Task A — cold start → working, verified grid** (`onboarding-01` → `happy-09`/`fail-01`)
1. App opens to **StarterDialog**. A proxy tester sees three on-ramps; **none foregrounds
   proxies** — the visually dominant card ("Same URL across tabs", focused input + blue **Open**)
   is proxy-less. Proxies live only inside **Advanced: URLs × proxies** ("…customise per cell").
   → friction **F12**: the stated primary user's job isn't a first-class on-ramp; "Open" here
   silently yields 6 proxy-less cells.
2. Choosing Advanced opens the config table; paste proxies via **Proxies ▾** / URLs via
   **URLs ▾**, then **Launch / Navigate All**. Workable.
3. Verify: green dot + IP badge appear. On a failure the cell goes red — but the chrome shows
   only a **red shield icon, no words** (**F2**), and the browser dot stays **green "live"** next
   to a red proxy failure (**F3**). A cold user can misread "this proxy works."

**Task B — spot one dead proxy, relaunch only it** (`fail-01` → `fail-03`)
1. Scanning the grid, dead cells = red strip + tiny red shield. **Auth-vs-timeout is
   indistinguishable without hovering each cell** (**F2**). The table (`fail-03`) is the real
   triage tool — it shows the text labels — so the practical path is "open Advanced, read the
   Proxy Status column."
2. Relaunch one: row **⋯ → Relaunch — fresh/reuse**, or the row reload split-button. This works
   and **re-verifies on relaunch**. But there is **no per-cell "Verify" that doesn't relaunch**
   (**F6**) — re-checking a flaky proxy in place isn't possible from the cell.

**Task C — save a vetted set, bring it back next session** (config **Proxies ▾** → ProxyPoolBar)
1. The pool controls (`Load / Save as… / Import file… / Export file / Test`) are packed into one
   wrapping bar inside the import popover. Functional; discoverable enough for technical users.
2. *Coverage gap C2*: the save/load happy path has no screenshot, so this pass can't visually
   verify the `Save as…` input, the `Load (N)` list, or empty-state copy. Flag for capture.

**Task D — enter Mirror, drive a cell, hand off leadership** (`happy-12`)
1. Entry is a single **unlabeled cursor icon** in the action cluster, disabled (and very faint)
   below 2 live cells (**F10**). Once on: leader = solid ring + **LEADER** pill, followers =
   dashed ring + **Lead** pill.
2. The **LEADER/Lead pill overlaps the cell's Back/Forward buttons** (**F7**). Hand-off = click
   **Lead** on a follower — clear.

**Task E — 30-cell layout, manage audio/throttling** (`happy-15`)
1. `Grid ▸ 5×6 (Ctrl+6)` + Advanced. At 6 columns the **per-cell chrome collapses to icons only**
   (no IP badge, URL reduced to a placeholder) — by design; the **table** carries the work. Fine.
2. Audio/throttling are managed from the toolbar/menus (**Mute All**, View ▸ Throttle). *Coverage
   gaps C14/C16*: neither on-state is captured, so the only at-a-glance "this cell is muted /
   throttled" signal can't be assessed here.

---

## 3. Prioritized findings

Ranked by severity, then effort. No blockers found — every core task completes; the majors are
friction / error-risk, not dead ends.

| # | Finding | Lens | Heuristic | Severity | Effort | Conf. | Concrete fix |
|---|---|---|---|---|---|---|---|
| F1 | **Two "launch all" actions with near-identical accessible names.** Launch-bar button's accessible name (from `Tooltip relationship="label"`) is *"Launch / navigate all 6 cells from the URL (and any proxies)"*; the config button is *"Launch / Navigate All"*. They act on **different data** (launch-bar URL+proxyText vs each table row). With the Advanced panel open (default for returning users, `happy-01`) **both primary-blue buttons are on screen at once**, and a screen-reader user hears two near-duplicates. Not redundant → don't delete one. | Power / a11y | #4 Consistency & standards | major | small | high | Differentiate names + visuals: launch bar → "Launch all cells from the top URL bar"; config → "Launch/navigate all table rows". Give them distinct accessible names; consider making only one *primary* blue at a time. |
| F2 | **Failed-proxy cell chrome is icon-only — no text label.** `fail-01b`/`fail-01c` show just a red shield; `CellChrome.tsx` renders the IP text only when `!isDead`, so "Auth failed"/"Timed out" appear only on hover (and in the table). Verified cells show full IP text — inconsistent. Triaging which/why across a grid means hovering each red cell. | Cold + Power | #1 Visibility of status; #9 Help recognize errors | major | small | high | Render the short error label (`getProxyErrorLabel`) beside the shield when width allows, mirroring the verified badge; keep the full message on hover. |
| F3 | **Contradictory dual status: green "live" + red proxy-fail on one cell/row.** `fail-01` failed cells keep a **green** browser dot; `fail-03` table shows Browser **"live"** next to Proxy Status **"Auth failed"** (red). The two axes (page-load vs proxy-verify) are correct but read as "works / doesn't work" at once to a newcomer. | Cold | #2 Match real world; #1 Visibility | major | medium | high | Make the cell read as failed at a glance when proxy verification fails: tint/override the browser dot, or add a single composite "cell health" indicator so green never sits on a red proxy. |
| F4 | **IP/geo badge hard-capped at 110px — geo truncated even with abundant space.** `happy-16` (1×1) shows "203.0.113.7 · …" truncated across a near-empty strip; `CellChrome.tsx` `ipBtn { maxWidth:'110px' }`. Exit location is a primary read for proxy testers. | Power | #8 Aesthetic/minimalist (wasted space) | minor | small | high | Let the badge grow with available chrome width (cap much higher, or flex), so geo shows in full on wide/1×1 cells. |
| F5 | **Filtered-to-zero table is a blank void with no empty state.** `edge-05`: header reads "0 of 12 slots" + "clear", but the table body is empty with no message. `ProxyTable.tsx` only has a `totalSlots===0` empty state, not a filtered-empty one. | Power | #1 Visibility; #9 Error recovery | minor | small | high | Render a centered "No slots match these filters — Clear filters" row when `rows.length===0 && totalSlots>0`. |
| F6 | **No per-cell "re-verify" that doesn't relaunch.** `happy-09b`/`fail-01b`/`happy-16` chrome and the overflow menu (`CellActionItems.tsx`) have no ✓/Verify item; only **Verify All** (toolbar) or relaunch re-check a proxy. (README claims a ✓ in chrome — absent.) | Power | #7 Flexibility & efficiency | minor | small | high | Add "Verify this cell" to the cell overflow menu (and optionally a ✓ in the strip when width allows). |
| F8 | **Inconsistent destructive-action safety.** Config **Close All** is a 2-click confirm (`fail-04`), but the parked-drawer per-row **Destroy** (`happy-14`, bare trash icon, no text) and the cell **✕** destroy a session in one click with no confirm/undo — and parked sessions are exactly the vetted ones a power user wanted to keep. | Power | #5 Error prevention; #3 User control (undo) | minor | small | high | Confirm (or offer an undo toast) on parked **Destroy**; at minimum match the Close-All guard for irreversible single-session loss. |
| F7 | **Mirror LEADER/Lead pill overlaps the chrome Back/Forward.** `happy-12b`: the badge (`top:6 left:6`, z-index 11) sits over the strip's left buttons. Visually occludes; may block clicking them. *Clickability needs-live-verification.* | Power | #8 Aesthetic/clutter | minor | small | medium | Offset the pill clear of the button row, or hide per-cell back/fwd while mirroring (nav is broadcast anyway). |
| F10 | **Action-cluster icons (Mirror cursor, Mobile, Desktop) are unlabeled and low-contrast.** `onboarding-02`/`happy-01`: a row of dim monochrome glyphs after CPU·RAM; the disabled Mirror cursor is nearly invisible, and Mobile/Desktop carry no persistent text (only Viewport "Auto" and "Location" do). Cold users can't tell them apart without hovering. Tooltip discoverability *needs-live-verification*; the dim rendering is visible statically. | Cold | #6 Recognition over recall | minor | medium | medium | Raise icon contrast, and persist a short text label or an active-state tint so Mobile/Desktop/Mirror read without hover (Viewport/Location already do). |
| F12 | **Starter dialog under-serves proxy testers.** `onboarding-01b`: the dominant card ("Same URL across tabs", focused input + blue **Open**) is proxy-less; proxies appear only inside "Advanced". A proxy tester's core job ("verify these proxies") is not a first-class on-ramp and "Open" can silently produce proxy-less cells. | Cold | #2 Match real world; #7 Efficiency | minor | medium | low | Add a proxy field/on-ramp to the primary path (or a "Proxies + URL" card), or relabel "Advanced" to lead with "Run a URL through proxies". |
| F9 | **Grid-preset rows collide description with the right tag.** `happy-04`: "…focused testing1×1", "…quick A/B 1×2" — the right-aligned tag butts against the description on the longest rows (space-between with no min-gap). | Cold | #8 Aesthetic | polish | small | high | Add a min gap / margin between the preset description and its tag (or drop the redundant tag on rows whose label already shows the dimensions). |
| F15 | **Documented shortcuts with no visible equivalent.** README lists `Ctrl+Shift+F5` (Hard reload all) and `Ctrl+\`` (config panel), but the Grid menu's "Hard Reload All" shows no cap and the Advanced toggle has no shortcut hint. Whether they're wired *needs-live-verification* (renderer has no key handler; accelerators live in main). | Power | #6/#7 | polish | small | low | If wired, surface the caps in the menu/tooltip; if not, drop them from the README. |

---

## 4. Red-team cull — considered, then dropped

Each was a candidate finding; dropped after arguing against it from the screenshots.

- **"Two primary-blue Launch buttons is pure redundancy → delete one."** Dropped as a *separate*
  finding. They genuinely differ (launch-bar fields vs per-row table data), so deletion would
  remove function. The real, defensible problem is the **naming/at-a-glance ambiguity**, already
  captured as **F1** — not redundancy.

- **"At 5×6 the per-cell chrome is unusable (icons only, no IP/URL)."** Dropped. `happy-15` shows
  this is by design at high density, and the **table** is the intended bulk tool and carries IP,
  status, and URL with full text. For the 30-cell audience this is the correct division of labor,
  not friction.

- **"`fail-07b`: red invalid proxy text sits next to 'Verified' status — contradictory."** Dropped.
  That's the expected *staged-edit* state (typed-but-not-committed proxy vs the still-running old
  proxy); the red input text correctly signals "invalid, not yet applied". Technical users read
  edit-pending state fine; not worth a fix.

- **"`hover-06` table-row highlight is too subtle."** Dropped. The *cell* glow (brand ring +
  shadow) is strong and is the primary direction users care about; the reciprocal row tint is
  present and adequate. Marginal at best, and partly a screenshot-contrast artifact.

- **"`fail-04` 'Confirm Close' doesn't look strongly primary."** Dropped. Code sets
  `appearance="primary"`; the muted look is the dark-theme primary token plus JPEG/static
  rendering. Can't substantiate a real contrast defect from the shot — would be speculative.

- **"`happy-13` parked-drawer Partition column ('cell-2-1781885185218') is developer noise."**
  Dropped. The audience is QA/engineers who use the partition to correlate sessions; exposing it
  is a feature, not clutter, for this user.

- **"'Restore last session on startup' shows OFF, contradicting README's 'On by default'."**
  Dropped from the findings table. This is a screenshot-vs-README discrepancy, and the capture
  harness redirects `userData` to a temp dir per run — the OFF state is plausibly harness seeding,
  not the shipped default. It's a **QA verification item, not a UX defect**; can't be adjudicated
  from a static shot. (Worth a one-line check against the real default, separately.)

- **"Mobile/Desktop emulation gives no on-grid confirmation."** Dropped — depends entirely on the
  uncaptured active state (C12). Can't be evidenced from these shots; logged as a coverage gap
  instead of a finding.
