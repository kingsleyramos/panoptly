# Panoptly UX findings — pass 2

Scope: review of Panoptly's own chrome only (toolbar, config panel, popovers, dialogs,
per-cell chrome strip, status dots, IP badges, mirror rings), from `qa/ux-screens/` and the
manifest's real click paths, plus a code-level accessibility pass. Live-cell page **bodies**
read blank by capture limitation — not reviewed, not flagged. Audience assumed technical
(QA engineers, proxy testers, marketers); density is graded against that bar, not a consumer one.

Two lenses: **[Cold]** = first-timer with proxies + a URL, no docs; **[Power]** = daily 20–30-cell
operator. Each finding is tagged with the lens that caught it and the Nielsen heuristic it violates.

---

## 0. Coverage audit — surfaces that exist but were not captured

Cross-checking the manifest/`ux-screens` against the README + source feature set. These states
are **invisible to this pass** and should be captured before the next one. Items marked ★ sit on a
flow this review was asked to trace, so the gap directly weakens that trace.

| # | Uncaptured surface | Source / evidence | Notes |
|---|---|---|---|
| 1 | **Settings ▸ Verification tab** (IP Echo URL override) | tab visible in `happy-05`, never opened | The one place to change the verification endpoint — core to proxy QA. |
| 2 | ★ **Config-toolbar Reload/Relaunch ▾ menu**, incl. **"Relaunch dead proxies (N)"** | `ConfigToolbar.tsx:324–339` | The exact control for "relaunch only the dead proxy." Only the *per-cell* reload menu was shot. |
| 3 | **Help menu open + HelpDialog / User Guide (F1)** | `HelpDialog.tsx`, `AppShell.tsx:585–589` | The only in-app place all keyboard shortcuts are listed (see F6). |
| 4 | **Edit menu (open)** | manifest cites "Edit ▸ Settings…" path | Path is referenced but the menu itself is never shown. |
| 5 | **Menu-bar Grid menu (open)** | distinct from the launch-bar grid popover | Only the popover was captured. |
| 6 | ★ **File ▸ Workspaces submenu** (named save/reopen) | `WorkspacesMenu.tsx` | Part of the "bring a set back next session" trace. |
| 7 | **File ▸ Export submenu** (CSV/TSV/JSON/Copy IPs) | README "Exporting results" | No screenshot of any export affordance. |
| 8 | **Location picker popover** (city list) | `AppShell.tsx:366` `LocationPicker` | Globe control shot only in its collapsed "Location" state. |
| 9 | **Viewport picker dropdown** (Auto/1280/1440/custom) | `AppShell.tsx:304` `ViewportPicker` | Only the collapsed "Auto" label is visible. |
| 10 | **Per-cell "Cell viewport…" / "Cell zoom…" submenus** | `CellActionItems.tsx:66–99` | Parent items captured; submenu contents not. |
| 11 | **Solo / expanded single-cell view** | `CellActionItems.tsx:62` "Expand to fill (solo)" | 1×1 is a grid preset, *not* solo; the soloed state is uncaptured (the `happy-11b` menu shows "Exit expanded view", proving a solo state exists). |
| 12 | **Muted-cell visuals** — chrome `chromeMuted` tint + grid VolumeX badge by `#N` | `CellChrome.tsx:175`, README "Audio" | No shot of a muted cell. |
| 13 | **Proxy label / nickname** rendered on a cell + populated amber label field | README "Proxy labels" | All shots have View ▸ Proxy Labels OFF, so labels never appear. |
| 14 | **Save-with-parked-cells confirmation dialog** | README "Save / load sessions" | Non-lossy guard never shown. |
| 15 | **Toasts** (`Toaster.tsx`), **URLs import popover / OpenUrlListDialog**, **View ▸ Table columns submenu**, **RAM/CPU table columns populated**, **compact config-toolbar "Actions" overflow** (`ConfigToolbar.tsx:295`), **mobile/desktop emulation + throttle active states** | various | Lower-priority but all real, all uncaptured. |

---

## 1. Task traces (friction per step; finding IDs link to the table)

**A. Cold start → working, verified grid.** First run opens StarterDialog. The two lower on-ramps
("A list of URLs", "Advanced") and "Start blank" carry no button/affordance — only the first card
has a CTA (**F10**). A proxy tester's actual goal (URLs × proxies) sits under the card literally
labelled "Advanced," while the default path is URL-only. At the launch bar, cell count has two
parallel controls — "Tabs" spinner and the "R×C" grid popover (**F11**). Paste proxies (popover
placeholder shows one of the three accepted formats). Press **Launch** — but with the Advanced
panel open (the returning-user default, `happy-01`) there are **two** blue Launch buttons doing
different things (**F1**). Cells go live; confirming exit IPs is the job, yet the verified location
**truncates** even when there's room (**F2**). When a proxy fails, the cell turns red but auth-fail
vs timeout are **indistinguishable** without hovering each badge (**F3**).

**B. Spot one dead proxy, relaunch only it.** Scanning 12–30 cells for failures works by the red
strip, but you can't tell *which* failure per cell at a glance (**F3**). The right tool —
Reload/Relaunch ▾ → "Relaunch dead proxies (N)" — exists (`ConfigToolbar.tsx:336`) but is a
coverage gap (#2). After fixing, re-confirming just that one proxy has **no single re-verify**;
you relaunch it or Verify-All everything (**F7**).

**C. Save a vetted set, bring it back.** Proxies ▸ Pools ▸ "Save as…" then "Load (N)" → "Apply to
Table" is a clean two-session loop (`ProxyPoolBar.tsx`). Friction is conceptual: pools vs Save
Session vs Workspaces vs Restore-on-startup are four overlapping persistence ideas the user must
keep separate (each documented; not a defect, noted).

**D. Mirror: enter, drive, hand off.** Toggle is disabled below 2 cells with an explanatory
tooltip (good). Leader = solid ring + LEADER pill; hand off by clicking "Lead" on a follower —
clear (`happy-12b`). Per-cell back/fwd are occluded by the Lead pill (nav moves to the toolbar
broadcast arrows — by design). The mode tooltip says "leader: **cell 2**" (1-based) while the
config row reads "**1**" (0-based) — the indexing split (**F4**).

**E. 30-cell layout + audio/throttle.** Grid ▸ "5×6 (bulk)" / Ctrl+6, but the shortcut isn't shown
on the preset (**F6**). Mute has per-cell, per-row, and batch controls (good coverage); the muted
*state* is a coverage gap (#12). Shrinking parks excess cells → dock → Manage → drawer; per-row
**Destroy** appears single-click and the drawer shows raw partition IDs (**F14**).

---

## 2. Prioritized findings

Ranked by severity, then effort. Severity: blocker > major > minor > polish.

| # | Finding | Lens | Heuristic | Severity | Effort | Conf. | Fix |
|---|---|---|---|---|---|---|---|
| **F2** | Verified **exit location truncates** ("203.0.113.7 · …") even at **1×1**, where the chrome strip has large unused space (`happy-16`). The headline datapoint for a proxy tester is hidden behind hover/table. Code caps the IP badge width (`CellChrome.tsx` `ipText`/`ipBtn`). | Power | #1 Visibility of status; #8 Minimalist | **Major** | Small | High | Let the IP badge flex-grow to consume free strip space before truncating; truncate the URL bar first, not the geo. |
| **F4** | **Slot numbering is inconsistent**: config table `#` column and proxy/URL import are **0-based** ("slot 0", "Line 0 → slot 0", `ProxyTable.tsx:722`), but cell accessible names and the mirror tooltip are **1-based** ("Launch cell 1" `CellTile.tsx:292`, "leader: cell N+1" `AppShell.tsx:625`). Cross-referencing by number maps a proxy to the wrong physical cell. | Cold / SR | #4 Consistency & standards | **Major** | Small | Med | Pick one convention end-to-end. On-grid visible `#N` overlay = needs live verification (labels off in all shots); the table-vs-aria split is code-certain. |
| **F1** | **Two primary blue "Launch" buttons, near-identical names, different actions**, both visible when the Advanced panel is open (`happy-01`). Launch-bar "Launch" (`quickLaunch`) broadcasts the single toolbar URL/proxy to every cell; config "Launch / Navigate All" (`onApplyAll`) applies the per-row table. SR names differ only as "Launch / navigate all 6 cells from the URL…" vs "Launch / Navigate All" (`AppShell.tsx:764`, `ConfigToolbar.tsx:352`). Pressing the wrong one can overwrite carefully-entered per-row URLs. | Cold / SR | #4 Consistency; #5 Error prevention; #6 Recognition | **Major** | Small–Med | High | Differentiate names + roles (e.g. config → "Apply table → grid"); hide the launch-bar Launch while Advanced is open; give distinct aria-labels. Overwrite consequence = needs live verification. |
| **F3** | **Auth-failed and timed-out cells look identical** in the grid: same red strip + same shield-prohibited glyph, no error text at multi-cell width (`fail-01b` ≡ `fail-01c`; `CellChrome.tsx:264` renders only `ShieldProhibited` when dead). Diagnosing 1 bad proxy among 30 needs a hover per cell. | Cold / Power | #1 Visibility; #9 Diagnose errors | **Major** | Medium | High | Render a type-distinct compact token/icon per error class (e.g. "407" vs "⏱") that stays visible when narrow. Whether a *wide* cell shows the label = needs live verification. |
| **F8** | **Filtered-table empty state** is a blank body with no message; recovery is only the small "clear" link + "N of M slots" counter (`edge-05`). | Cold / Power | #9 Help recognize/recover | Minor | Small | High | Add an empty-state row: "No slots match these filters — Clear." |
| **F9** | **Active filter buttons drop the column name**, showing only the value ("verified", "empty") (`edge-05`; `ConfigToolbar.tsx:204` `filterLabel`). Can't tell which column a filter targets once applied. | Power | #6 Recognition | Minor | Small | High | Prefix the field on active pills, e.g. "Status: verified". |
| **F6** | **Grid-preset and batch shortcuts have no on-control hint**: Ctrl+1/2/3/6 (grid popover shows size/tag, not the key), Ctrl+Shift+E/R/F5 (Verify/Reload-all tooltips omit them, `AppShell.tsx:662–666`), Ctrl+\`. Only File ops + Settings surface their keys. Discoverable solely in the F1 Help dialog. | Power | #7 Flexibility/efficiency; #6 Recognition | Minor | Small | High | Add `secondaryContent`/tooltip suffixes ("Ctrl+1", "Ctrl+Shift+E") to presets and batch buttons. |
| **F7** | **No one-click single-cell re-verify.** The chrome and overflow (`CellActionItems.tsx`) have no "Re-verify" item; README/Help claim a chrome ✓ that doesn't exist. Re-checking a fixed proxy = Relaunch the cell or Verify-All everything. | Power | #7 Flexibility; #4 Consistency (docs↔UI) | Minor | Small | High | Add "Re-verify proxy" to the cell overflow (and fix the docs). |
| **F10** | **StarterDialog on-ramps under-afford.** "A list of URLs" and "Advanced: URLs × proxies" look like cards but expose no button/chevron; only the first card has an "Open" CTA, and "Start blank" is plain text (`onboarding-01b`). Cold users may not see cards 2–3 / "Start blank" as actionable. | Cold | #6 Recognition; affordance | Minor | Small | Med | Give each card a visible affordance; render "Start blank" as a button. Whole-card clickability = needs live verification. |
| **F14** | **Parked "Destroy" risk + ID noise.** Per-row trash button appears single-click (destroys a preserved session) and the drawer surfaces raw partition IDs like `cell-2-1781885185218` (`happy-14`). | Power | #5 Error prevention; #8 Minimalist | Minor | Small | Med | Confirm/undo-toast destructive destroy; de-emphasize/shorten partition IDs. Presence of a confirm dialog = needs live verification. |
| **F11** | **Two parallel cell-count models** with no visible link: launch-bar "Tabs" spinner and the grid "R×C" popover/presets (`happy-04`; `AppShell.tsx:703` vs `:714`). A cold user sees "Tabs 6" and "2×3" and may not grasp they're the same count. | Cold | #4 Consistency; #2 Match real world | Minor | Medium | Med | Tie them visually ("Tabs 6 = 2×3") or fold Tabs into the grid popover. Coupling behavior = needs live verification. |
| **F5** | **Grid-preset rows collide**: description text runs into the trailing size/tag with no gap ("focused testing1×1", "standard QA spread3×4") (`happy-04`; `AppShell.tsx:727–728`). | Cold / Power | #8 Aesthetic & minimalist | Polish | Small | High | `justify-content: space-between` + horizontal gap between label and tag. |
| **F12** | **"Confirm Close" uses brand-blue, not destructive styling** for an action that destroys all sessions (`fail-04b`; `ConfigToolbar.tsx:340` `appearance='primary'`). The two-click arm is good; color doesn't signal danger. | Power | #5 Error prevention (signaling) | Polish | Small | High | Style the armed state as destructive/danger. |

---

## 3. Red-team cull — considered, then dropped

Argued against each; dropped where a static screenshot can't carry it or the audience absorbs it.

- **"Top action-cluster icons are cryptic" (mirror/cursor, mobile, desktop, "Auto", verify, reload).**
  Dropped. Every icon has a descriptive tooltip (`AppShell.tsx:652–669`), the audience is technical,
  and the brief explicitly tolerates density. A QA engineer hovers once and learns. Not defensible as
  a real slowdown for this audience.
- **"'Exit expanded view' is a wrong/stale label" (`happy-11b`).** Dropped — not a defect. The label is
  dynamic: soloed → "Exit expanded view", otherwise "Expand to fill (solo)" (`CellActionItems.tsx:62`).
  The closeup was simply taken from a soloed cell.
- **"Green browser-status dot sits on a red failed strip — contradictory."** Dropped. By design: the dot
  is *browser/page* status, the shield is *proxy* status — two distinct signals the table also separates
  into two columns. The red strip + shield dominate; defensible.
- **"'Apply to Table' is enabled with 0 ok · 4 failed" (`fail-07`).** Dropped. Consistent with the
  documented "flag per-row and skip" model — applying then editing inline is a legitimate path, and the
  toolbar shows a live "8✓ 4✗" count. Not error-prone enough to flag.
- **"Top-cluster Verify/Reload-all aren't disabled at 0 cells, but their config-panel twins are."**
  Dropped. Real consistency nit but near-zero impact (the action is a harmless no-op), and whether it's
  actually enabled at 0 cells needs live verification beyond the static shots.
- **"Inline invalid-proxy cells aren't loudly red in the table" (`fail-07b`).** Dropped as a standalone
  finding — at screenshot resolution the inline error treatment can't be confirmed either way (the
  manifest claims red + tooltip; the visible signal is the "4✗" counter). Needs live verification; not
  asserted.
- **"0-based 'slot 0' confuses marketers."** Dropped as separate from F4 — for the stated technical
  audience 0-based indexing is idiomatic; the *defensible* problem is the internal 0/1 **inconsistency**
  (F4), not 0-based per se.

---

_Method note: every visual claim is anchored to a named screenshot; code-level claims cite file:line.
Items that depend on hover/animation/post-click state a static shot cannot show are marked
"needs live verification" inline._
