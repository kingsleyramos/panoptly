# Panoptly UX review — Pass 3

Source: `qa/ux-screens/` (manifest click paths) + renderer/main source for the code-level
pass. Audience assumed technical (QA engineers, proxy testers, marketers) — density is
graded as acceptable; complexity is flagged only where it would actually slow that audience.

**Caveats / scope**
- Live-cell page bodies read blank (native `WebContentsView` capture limitation, per the
  manifest header). Not flagged. Only Panoptly's own chrome is reviewed.
- Every visual finding cites a screenshot. Anything that hinges on hover/animation/post-click
  state a static shot can't prove is tagged **needs-live-verification**.
- Brand color renders **blue** in every captured shot (not the gold in the design-aesthetic
  note); findings about color use the captured blue.

---

## 1. Coverage audit — surfaces that exist but were not captured

Cross-checked the manifest (`qa/ux-screens/manifest.json`, 41 shots) against the feature
surface in `proxy-grid-browser-build-prompt.md`, `QA_PLAN.md`, `CLAUDE.md`, and the renderer
source. The following exist in code and are **invisible to this pass**:

| Uncaptured surface | Where it lives | Why it matters |
|---|---|---|
| **Settings ▸ Verification tab** (IP Echo URL + Reset) | `SettingsDialog.tsx`; tab visible in happy-05/theme-04 but never opened | This is the config for the app's *core* proxy-verification feature; entirely unseen. |
| **In-app User Guide** (Help ▸ User Guide / F1) | `HelpDialog.tsx` (multi-section, ~760px) | The whole help/onboarding doc surface — 0 shots. |
| **Open-a-list-of-URLs dialog** | `OpenUrlListDialog.tsx` (starter card + launch ▾) | A primary cold-start on-ramp (the "A list of URLs" starter card lands here). |
| **Workspaces submenu** (File ▸ Workspaces save/load/delete) | `WorkspacesMenu.tsx` | The whole save/restore-named-arrangement flow — directly task #3. |
| **Export submenu** (File ▸ Export: CSV/TSV/JSON/Copy IPs) | `AppShell.tsx` | Marketer/QA data-out flow; submenu never expanded. |
| **Grid / Edit / Help menus open** | `AppShell.tsx` | Only File + View captured. Grid menu holds the Ctrl+1/2/3/6 + Hard-Reload-All shortcut hints. |
| **Save/Load parked-cell warning** ("N parked cells will be saved as parked. Continue?") | spec §Save/load | A confirmation dialog that gates a destructive-ish save; uncaptured. |
| **Location picker dropdown** (city list, M8) & **Viewport picker dropdown** (presets/custom, M12) | `AppShell.tsx` | Two Phase-0 features; only the closed toolbar buttons ("Location", "Auto") are seen. |
| **Per-cell Cell viewport… / Cell zoom… submenus** (M14) | `CellActionItems.tsx` | Overflow shows the parent items; the submenu contents (presets, zoom steps) are not expanded. |
| **Pool Save-as input / Load list / Export menu** | `ProxyPoolBar.tsx` | The Test *results* are captured (fail-07) but the save/load/export pool affordances are not. |
| **Emulation-active & throttle-active states** | toolbar toggles / View menu | No shot shows Mobile/Desktop/Throttle *on* (primary-tinted); only off/disabled. |
| **Toasts** (error/success, e.g. "No empty slot available") | `Toaster.tsx` | Transient feedback surface; uncaptured. |
| **Loading / "Checking…" in isolation** | cell + table | Partially visible in happy-15 (table "Checking…"); a clean "loading" cell state isn't isolated. |

Pure-interaction states (column drag-resize/reorder, grid-divider drag, panel-height drag,
detached DevTools, OS window min/max/fullscreen) are inherently un-screenshottable and are
already logged as manual/skip in `qa/coverage-map.md` — not counted as gaps here.

---

## 2. Lens & task-trace summary (justifies the severities below)

**Lens 1 — cold first-timer (has proxies + a URL, no docs).** Stalls at the *first screen*:
the starter's prominent path can't take proxies (F5), and pre-launch "Test" is invisible (F6).
Once past it, the launch-bar path (Start blank → type URL → Proxies popover → Launch → read
green IP badges) is clean. A *failure* is where they misread: a red cell shows no reason inline
(F2), and the per-cell reload's hidden modes (F3) aren't discoverable.

**Lens 2 — daily power user (20–30 cell batches).** Friction is in *frequency × depth*: the
two near-identical "Launch all" buttons invite the wrong one (F1); Test and Mute-All sit behind
the Advanced panel (F6); three different "save" concepts muddy "save a vetted set" (F7);
triaging dead proxies across 30 cells forces per-cell hovers because the grid won't show *why*
a cell failed (F2).

**Task traces (real manifest paths):**
- *Cold → verified grid:* StarterDialog → (proxy user has no good card → F5) → Start blank →
  URL prefilled → **Proxies** popover (no Test → F6) → Launch → green IP badges verify
  (truncated geo, acceptable). Failures appear icon-only (F2).
- *Spot one dead proxy, relaunch only it:* grid glance shows red strips (good) but not which
  *kind* (F2) → right-click reload **Relaunch** (hidden, F3) or ⋯ → Relaunch (works).
- *Save a vetted set, restore next session:* Pools (Advanced ▸ Proxies ▸ Save as…) vs
  Workspaces (File) vs Save Session (Ctrl+S) — three overlapping, unexplained (F7).
- *Mirror → drive → hand off:* toolbar cursor toggle (cryptic icon, F13) → drive leader →
  click follower "Lead" (pill overlays per-cell back/forward, F9). Otherwise smooth.
- *30-cell layout, audio/throttle:* Grid ▸ 5×6 / Ctrl+6 (fine) → Mute All is Advanced-only;
  Throttle is View-menu-only (acceptable for this audience).

---

## 3. Prioritized findings

Ranked by severity (blocker → major → minor → polish), then by effort (small → large).
No blockers found — all five core tasks are completable.

| # | Finding | Lens | Heuristic | Sev | Effort | Conf | Concrete fix |
|---|---|---|---|---|---|---|---|
| F1 | **Two near-identical primary actions: launch-bar "Launch" (accessible name "Launch / navigate all 6 cells from the URL…") vs config-toolbar "Launch / Navigate All".** They are *not* redundant — the bar runs `quickLaunch` (URL + proxy textarea); the toolbar runs `onApplyAll` (the per-cell table) — but nothing conveys the different data source. A screen-reader user hears two buttons with the same words; a sighted power user who edited the table may click the bar button and launch the *bar's* values instead. (happy-01: both visible at once.) | Power / Code (a11y) | #4 Consistency, #2 Match, #8 Minimalist | major | small | high | Differentiate by data source: bar → "Launch all" / aria "Launch every cell from the URL bar"; toolbar → "Apply table & launch". Ensure the two accessible names differ and state scope. |
| F2 | **A failed proxy cell shows only a red shield icon in the strip — no inline reason — and auth-fail vs timeout are pixel-identical** (fail-01b vs fail-01c). The cause appears only on hover (fail-02). The green browser-status dot also persists on the red strip, conflicting signals. Across a 30-cell grid you must hover each red cell to triage; the table *does* show "Auth failed/Timed out" text (fail-03), but the grid is the default glance surface. | Cold + Power | #1 Visibility, #6 Recognition | major | small | high | Render the already-computed error label (`getProxyErrorLabel`) beside the shield icon for dead cells, truncating to fit; keep full text on hover. Consider dimming the browser dot when the proxy is dead. |
| F3 | **Per-cell reload is a split control with no visual split affordance.** The icon has no caret (happy-09b); hard-reload / clear-cookies / clear-all / relaunch open *only* on right-click (happy-10b; `CellChrome.tsx` opens the menu solely via `onContextMenu`). A first-timer won't discover right-click; the modes look absent. | Cold | #6 Recognition, accessibility | major | small–med | high (discoverability); **needs-live-verification** (keyboard open path is ambiguous in code) | Use a real Fluent `SplitButton` (primary reload + visible caret menu trigger) so modes are seen and keyboard-reachable; keep right-click as a shortcut. |
| F4 | **Auto-restore relaunches cells LIVE, but the toggle's own help text promises the opposite.** The General-tab InfoLabel says cells return "**parked (dormant) so nothing auto-loads or burns proxy bandwidth**," while `App.tsx` restore calls `launchBatch(... reuseSession:true)` — live. For a proxy tester, silently burning exit-IP bandwidth on launch is the exact harm the copy disclaims. | Power / Code | #2 Match, #1 Visibility | major | small (copy) | high on the copy-vs-code mismatch; **needs-live-verification** of runtime | Resolve the documented M19 discrepancy (`coverage-map.md` #2). At minimum, make the InfoLabel describe what actually happens. *(Overlaps a known, tracked regression — see note below table.)* |
| F5 | **First-run starter sidelines the proxy tester.** The prominent hero card ("Same URL across tabs", pre-filled, primary **Open**) has no proxy field; the middle card says "**no proxy needed**"; the only proxy path ("Advanced: URLs × proxies") is last, subtlest, and never mentions verifying exit IPs (onboarding-01/01b). Yet the stated primary use case is multi-proxy QA. The proxy user must either jump into the dense Advanced table or dismiss to find the launch-bar Proxies popover. | Cold | #2 Match, #7 Flexibility | major | medium | medium (depends on intent) | Let the hero card take an optional proxies block, or add a 4th "paste proxies + URL → launch & verify" on-ramp; label the proxy path with its verify-exit-IP outcome. |
| F6 | **Pre-launch proxy "Test" health-check is buried and absent from the simple path.** The launch-bar **Proxies** popover is textarea + hint only (happy-03); Test/Save/Import/Export pools live two layers deep in Advanced ▸ Proxies import (fail-07). QA-1.1 treats pre-launch Test as first-class, and it's a daily power action. | Cold + Power | #7 Flexibility, #6 Recognition | major | medium | medium | Surface a "Test" button in the launch-bar Proxies popover (reuse `ProxyPoolBar` logic), or at least a link into it. |
| F7 | **Three overlapping persistence concepts with no explanation: Proxy Pools (localStorage, proxies only), Workspaces (localStorage, whole arrangement), Save Session (JSON file).** For "save a vetted proxy set and bring it back," Pools is correct but hidden in Advanced; a user is as likely to use Workspaces or Save Session and not find it later. Nothing on-screen distinguishes them. | Power + Cold | #2 Match, #4 Consistency | major | medium | medium | Name/scope them distinctly in-UI (e.g. "Proxy pools (proxies)" vs "Workspaces (layout)" vs "Session file") and cross-reference in Help; consider exposing Pools outside Advanced. |
| F8 | **"Close All" confirm is styled primary-blue, not danger, and shows no count.** First click arms "⚠ Confirm Close" (fail-04) — the two-click guard is good, but blue reads like a normal primary action for something that destroys every live cell + session. | Power | #5 Error prevention, #1 Visibility | minor | small | high | Style the armed state as danger (red) and include the count, e.g. "Confirm Close (12)". |
| F9 | **Filtering the table to zero rows shows a blank body with no empty-state.** Only a small "0 of 12 slots / clear" sits in the toolbar (edge-05); the large empty grid area reads as broken. | Power | #1 Visibility, #9 Recover | minor | small | high | Render "No slots match these filters — Clear" in the empty `TableBody`. |
| F10 | **Mirror LEADER/Lead pill overlays the per-cell Back/Forward buttons.** On the leader the "LEADER" pill sits where ◀▶ were (happy-12b); `CellTile` places the badge `absolute top:6px left:6px z-index:11` over the chrome's left edge. | Power | #8 Aesthetic/efficiency | minor | small | medium; **needs-live-verification** (covered vs unclickable) | Position the pill clear of the chrome controls (right-align, or below the strip). |
| F11 | **The advertised Ctrl+, (Settings) shortcut is dead.** `src/main/index.ts:1398` has `accelerator: 'CmdOrCtrl+'` (the comma was dropped), so the key never registers — yet it's shown in the Edit menu (`secondaryContent="Ctrl+,"`) and the gear tooltip ("Settings (Ctrl+,)"). | Power / Code | #4 Consistency, error prevention | minor | small | high | Fix to `'CmdOrCtrl+,'`. |
| F12 | **An edited-but-invalid proxy keeps its stale "Verified · <old IP>" status.** After Apply, row 0 shows proxy `not-a-proxy` in red while Proxy Status still reads "Verified · 203.0.113.7" (fail-07b). The live cell genuinely still runs the old proxy, but the pairing is misleading. | Power | #1 Visibility, #4 Consistency | minor | medium | medium; **needs-live-verification** | When the proxy field diverges from the running proxy, mark Proxy Status/IP "pending re-launch" (dim or badge), not "Verified". |
| F13 | **The right-side action cluster is 8 unlabeled icon toggles** (mirror cursor, mobile, desktop, viewport "Auto", location, verify, reload, settings) in low-contrast gray (onboarding-02, happy-09). The mirror "cursor" glyph is especially opaque for what it does. Tooltips exist but everything is recognition-by-hover. | Cold | #6 Recognition | minor | medium | medium (tooltips mitigate; **needs-live-verification**) | Group with subtle dividers; give the mirror toggle a clearer glyph or a text label; consider a label on the active viewport/location chips. |
| F14 | **Grid-popover preset rows crowd the right-aligned tag** — long descriptions nearly touch the tag ("…focused testing1×1") on the narrow popover (happy-04). | Cold | #8 Aesthetic | polish | small | high | Add a min-gap / flex spacer between description and tag, or truncate the description. |
| F15 | **Grid-popover presets omit the Ctrl+1/2/3/6 hints that the Grid *menu* shows** (`AppShell` menu items carry `secondaryContent`; the popover presets don't). Inconsistent shortcut discoverability between two routes to the same action. | Power | #4 Consistency | polish | small | high | Show the same shortcut hint on the matching popover presets. |
| F16 | **View-menu checked vs unchecked items don't share an icon gutter, so labels misalign** ("Proxy Labels" sits left of "✓ Cell Browser Bars" — happy-08). | Cold | #4 Consistency, #8 Aesthetic | polish | small | low; **needs-live-verification** | Reserve the check gutter for all toggle items so labels left-align. |

**Note on F4:** this overlaps the *known* M19 live-vs-parked regression already tracked in
`qa/coverage-map.md` (Discrepancy 2) and asserted by `auto-restore.spec.ts` (`test.fail()`).
It is included here only for its distinct UX angle — the **control's own description
contradicts its behavior** — not as a new defect. Per the QA notes, no app/test change is
implied; this is a product decision.

---

## 4. Code-level accessibility / shortcut pass (from source)

**Discernible names — mostly good.** Every icon-only control I checked has an `aria-label`
and/or `Tooltip relationship="label"`: cell chrome back/forward/reload/mute/overflow/close,
the toolbar action cluster, empty-cell "Launch cell N", the "Lead" button ("Make cell N the
mirror leader"), parked-drawer "Destroy parked cell". Status dots are focusable
(`tabIndex={0}` + `aria-label`). Caption window buttons use `title` only (Chromium derives the
name from it — acceptable).

**Gaps found:**
- **Colliding accessible names** on the two launch controls → **F1**.
- **Dead advertised shortcut** Ctrl+, → **F11**. Separately, **Hard-Reload-All** has a native
  accelerator (`CmdOrCtrl+Shift+F5`) with **no visible equivalent** in the React Grid menu
  (the other accelerators — Ctrl+S/O, Shift+I/E/R, Ctrl+1/2/3/6, F1 — all match their menu
  hints). Add the F5 hint or drop the accelerator.
- **Pointer-only, no keyboard/role:** grid dividers (`GridResizers`, `onPointerDown` only) and
  table column resize/reorder (pointer + HTML5 drag). Keyboard users can't resize cells or
  columns. Mitigated by "Reset grid layout" and "Reset table columns" — so it's a
  power-nicety gap, not a blocker, but the handles expose no `role`/`aria`/`tabindex`.
- **Per-cell reload menu** keyboard-open path is ambiguous (left-click is suppressed via
  `preventDefault` on pointerdown; Enter/Space behavior unverified) → folded into **F3**,
  needs-live-verification.

**Tab order — sane but the hero input is late.** DOM order is logical: menu bar → status
badges → stats → action cluster → window caption buttons → row-2 (URL input → Tabs → grid →
proxies → Launch → Advanced). Consequence: a keyboard user reaching the primary **URL input**
tabs through ~9 action-cluster controls *and* the 4 window buttons first. Minor for this
audience; dialogs use Fluent `Dialog` focus-trapping correctly.

---

## 5. Red-team cull — considered, dropped

Argued against each; dropped where the screenshots/source don't support it.

- **"Parked drawer has no bulk Remount/Destroy."** Dropped — *growing the grid already
  remounts parked cells in bulk* (the documented lifecycle); the drawer's job is *selective*
  remount/destroy, so per-row is correct. (happy-14)
- **"No top-level Mute All / throttle quick-toggle."** Dropped — Verify-All and Reload-All
  *are* in the top action cluster; Mute-All lives in Advanced and per-cell mute exists;
  Throttle is a View-menu setting. Reasonable placement for a setting vs a frequent action;
  weak as a friction claim.
- **"'URLs' (import) vs 'URL' (filter) dropdowns collide."** Dropped — the "Filter:" prefix
  label and the vertical divider group the four filters distinctly from the two import
  buttons (happy-01b); real-world confusion is low.
- **"1×1 chrome strip has a large empty gap."** Dropped — expected for a full-width URL bar
  with right-aligned status/controls (happy-16); no functional impact.
- **"Starter card 1 isn't whole-card-clickable while cards 2–3 are."** Dropped — card 1 has
  its own input + primary **Open** button, so the affordance difference doesn't impede; the
  clickable-card hover cue is also needs-live-verification only.
- **"Cell IP/geo truncates to '…'."** Dropped — the IP (the key datum) shows in full; only the
  city truncates, with the full value on hover and in the table. Expected density behavior,
  not a defect. (happy-09)
- **"Restore-on-startup toggle shows OFF but code default is true."** Dropped — a toggle's
  state in a seeded capture isn't authoritative; the substantive issue (behavior vs copy) is
  captured in F4.
