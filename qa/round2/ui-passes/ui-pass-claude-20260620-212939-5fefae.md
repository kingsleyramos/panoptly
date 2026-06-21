# Panoptly — Round 2 UI / Fluent v9 design audit

**Reviewer:** senior UI engineer (visual-layer pass against the Fluent UI v9 standard)
**Source set:** [qa/round2/ux-screens/](../ux-screens/) (both themes, per [manifest.md](../ux-screens/manifest.md))
**Run id:** `ui-fluent-audit-20260620-212939-5fefae`
**Caveat:** live-cell BODIES read blank (native `WebContentsView`s aren't captured by a renderer
screenshot) — chrome, panels, popovers, dialogs, status visuals are all renderer DOM and render
faithfully. Contrast numbers below are sampled from the actual PNG pixels and computed against the
WCAG 1.4.3 / 1.4.11 formula; subpixel ClearType fringing was filtered out (see *Culled* section).

**Method note on color:** every status color in the app maps to a Fluent status token
(`STATUS_TOKEN` in [cellStatus.ts](../../../src/renderer/src/lib/cellStatus.ts) →
`colorStatus{Success,Warning,Danger}Foreground1`, paired with a distinct **shape** per state). That
is the right architecture and is why almost everything clears AA. The findings below are the
exceptions plus structural (layering / component / hierarchy) issues that tokens don't catch.

---

## Summary (lead with problems)

| # | Finding | Theme | Principle / Standard | Severity | Effort | Confidence | Fix (short) |
|---|---|---|---|---|---|---|---|
| 1 | Menu-bar dropdown is occluded by the launch-bar input — top item unreadable | Dark (both) | Elevation / layering: overlays render above app chrome on an opaque portal surface | **High** | Low–Med | High | Ensure `MenuPopover` portals above the launch bar (raise z / remove launch-bar stacking context) |
| 2 | View-menu toggles use plain `MenuItem`+hand-rolled checkmark, not `MenuItemCheckbox` | Both | Component correctness + ARIA (`role=menuitemcheckbox`/`aria-checked`); inconsistent with sibling submenu | **Med** | Low | High | Swap the 3 toggles to `MenuItemCheckbox` (already used for "Table columns") |
| 3 | Brand color overloaded — primary, active-toggle, logo, **muted icon**, AND mirror-leader | Both | Brand reserved for one meaning / signal clarity | Med | Med | Med | Drop brand from the muted-cell icon; reserve brand ring/pill for leader as code intends |
| 4 | Crashed cell under-emphasized vs proxy-failure; green "verified" sits beside red "Relaunch" | Dark | Hierarchy: emphasis must match importance; color semantics | Med | Med | Med | Give crash the same red-strip treatment; neutralize the IP badge on a crashed cell |
| 5 | Table "Verified" green falls to ~4.31:1 on the row-hover background | Dark | WCAG 1.4.3 (4.5:1 for <18px text) | Low | Low | Med | Darken the hover bg token or bump the success text one step on hover |
| 6 | Per-cell chrome over-dense at 5×6 — drops the IP badge, ~16px targets | Dark | Density / hit-target (≥24px) + hierarchy | Low–Med | Med | Med | Collapse low-priority controls into the ⋯ menu below a width threshold; keep the IP |
| 7 | MissingCredsDialog gives the escape ("Skip") more visual weight than "Save passwords" | Dark | Button hierarchy: primary = recommended/affirmative | Low–Med | Low | Med–High | Make "Save passwords" the brand `primary`; "Skip" `secondary`/`subtle` |
| 8 | Grid popover's right column mixes real accelerators with redundant dimension labels | Dark | Consistency / signifier honesty | Low | Low | Med | Show accelerators only; drop the repeated "1×2 / 2×2 …" pseudo-shortcuts |

---

## Details

### 1 — Menu-bar dropdown is occluded by the launch-bar input  ·  High
**Where:** [happy-07-file-menu.png](../ux-screens/happy-07-file-menu.png),
[happy-08-view-menu.png](../ux-screens/happy-08-view-menu.png) (dark).
**What:** The File and View dropdowns open from the title-bar menu and overlap row 2 (the URL launch
bar). The launch-bar `Input` — its rounded border **and** its value `https://example.com` — render
*on top of* the first menu item ("New session…" / "Proxy Labels"), which is left half-legible. At 12×
zoom the input's unbroken border crosses in front of the menu glyphs, so the menu surface is sitting
at/under the launch bar's stacking context (or is non-opaque) rather than above all chrome.
**Standard:** Fluent's `Menu`/`MenuPopover` portals to the body on an **elevated, opaque** surface
(`colorNeutralBackgroundElevated` + shadow) precisely so a dropdown is never occluded by page chrome.
A menu whose first actionable row is unreadable is a correctness defect, not a style nit.
**Fix:** Confirm the popover is portaled (not `inline`/`mountNode`'d into the toolbar), and remove the
z-index / `position`/`transform` on the launch-bar row that creates a competing stacking context — or
raise the popover above it. Verify the top item is fully opaque over the input.

### 2 — View-menu toggles aren't `MenuItemCheckbox`  ·  Med
**Where:** [happy-08-view-menu.png](../ux-screens/happy-08-view-menu.png);
[AppShell.tsx:586-588](../../../src/renderer/src/shell/AppShell.tsx#L586-L588) vs
[AppShell.tsx:604](../../../src/renderer/src/shell/AppShell.tsx#L604).
**What:** "Proxy Labels", "Cell Browser Bars", "Throttle inactive cells" are boolean toggles rendered
as plain `<MenuItem icon={<Checkmark16Regular style={{opacity: on?1:0}} />}>` — a hand-rolled
checkmark. The very next submenu ("Table columns") correctly uses `MenuItemCheckbox`, and the
viewport/location pickers correctly use `MenuItemRadio`.
**Standard:** Fluent provides `MenuItemCheckbox` for on/off menu items; it emits
`role="menuitemcheckbox"` + `aria-checked` and owns the check indicator. The opacity hack is visually
similar but exposes `role="menuitem"` with **no checked state to assistive tech**, and it's
inconsistent with the sibling toggles in the same menu.
**Fix:** Replace the three with `MenuItemCheckbox name="view" value="…" checked={…}`. Visual result is
identical; semantics and consistency are fixed. Effort: low.

### 3 — Brand color is doing too many jobs  ·  Med
**Where:** [happy-12b-mirror-rings-closeup.png](../ux-screens/happy-12b-mirror-rings-closeup.png)
(leader = brand ring + pill), [CellChrome.tsx:116](../../../src/renderer/src/CellChrome.tsx#L116)
(`mutedBtn: colorBrandForeground1`), [AppShell.tsx:166](../../../src/renderer/src/shell/AppShell.tsx#L166)
(logo accent), [AppShell.tsx:342](../../../src/renderer/src/shell/AppShell.tsx#L342)/
[:403](../../../src/renderer/src/shell/AppShell.tsx#L403) (active picker = `appearance="primary"`),
[edge-05-table-no-results.png](../ux-screens/edge-05-table-no-results.png) (active filters = brand
pills).
**What:** [cellStatus.ts:43-44](../../../src/renderer/src/lib/cellStatus.ts#L43-L44) explicitly states
the intent to "keep brand reserved for the mirror-leader signal," yet brand currently signals: the
logo, every primary button, active viewport/location toggles, active filters, **and the muted-cell
speaker icon** — the last living in the *same* cell-chrome region as the brand mirror-leader ring.
Using brand for primary actions + active state is standard and fine; the problem is letting it also
carry a per-cell *status* (muted) that competes with the per-cell brand *status* it's supposed to own
(leader).
**Standard:** brand/accent should map to one semantic family (primary action / selection). A status
indicator that re-uses brand weakens the leader signal it's meant to be unique.
**Fix:** Keep brand for primary + active-selection; drop it from the muted icon — the
mute↔unmute glyph swap already encodes state, so `colorNeutralForeground2` (or a subtle filled-state)
suffices. That leaves the brand ring/pill as the only brand-as-status in a cell.

### 4 — Crashed cell is under-emphasized; conflicting glance signal  ·  Med
**Where:** [new-fail-crashed-grid.png](../ux-screens/new-fail-crashed-grid.png),
[new-fail-crashed-closeup.png](../ux-screens/new-fail-crashed-closeup.png),
[fail-02-ip-badge-error-tooltip.png](../ux-screens/fail-02-ip-badge-error-tooltip.png) (dark).
**What:** A *proxy* failure gets a full red chrome strip (`chromeDead`) + red label replacing the IP +
shield-prohibited icon (high salience). A *renderer crash* gets only a small red dismiss-circle dot +
a subtle "Relaunch" button on a **normal (non-red) strip**, while the IP badge keeps its **green
"203.0.113.7 · San Francisco"** verified text. So in the same strip you see green "all good" beside a
red "Relaunch," and at a 12–30-cell glance a crashed (page-gone) cell is *less* conspicuous than a
proxy-dead (page-maybe-up) cell — emphasis is inverted relative to severity.
**Standard:** visual emphasis should track importance; two adjacent indicators shouldn't assert
opposite states. Browser-health vs proxy-health are correctly *separate* signals — but "browser
crashed" deserves at least the salience the proxy path already gets.
**Fix:** Apply the danger-strip treatment (or a distinct crashed-strip token) to a crashed cell, and
neutralize the IP badge to pending/neutral while crashed (the proxy result is stale once the renderer
is gone). Keep the inline Relaunch.

### 5 — "Verified" green dips below AA on row hover  ·  Low
**Where:** [hover-06-row-to-cell-glow.png](../ux-screens/hover-06-row-to-cell-glow.png) (dark), Proxy
Status column, hovered row 1.
**Color pair:** text `#54b054` (`colorStatusSuccessForeground1`, L=0.336) on hovered-row bg `#383838`
(`…Background1Hover`, L=0.040) → **4.31:1** — under the 4.5:1 floor for the ~12px label. On a resting
row (`#292929`) the same text is **5.34:1** (passes), so this is hover-state-only.
**Standard:** WCAG 1.4.3 — body text needs 4.5:1 in **all** states including hover.
**Fix:** Either darken the row-hover background one step, or nudge the success text to
`colorStatusSuccessForeground2`/`3` on hovered rows. (The red "Auth failed" `#e57e85`→5.30:1 and amber
"Checking…" `#faa062`→7.11:1 are fine; this is the only status text that crosses the line, and only on
hover.)

### 6 — Per-cell chrome over-dense at 5×6  ·  Low–Med
**Where:** [happy-15-slot-table-5x6.png](../ux-screens/happy-15-slot-table-5x6.png) (dark).
**What:** At 5×6 each cell is ~265px wide and the chrome strip crams ~9 controls (back/fwd, reload
split, status dot, re-verify, mute, ⋯, close) into a row of ~16px touch targets, and the **IP/geo
badge — explicitly the "headline datum" per [CellChrome.tsx:98-100](../../../src/renderer/src/CellChrome.tsx#L98-L100)
(`maxWidth: min(40%,320px)`) — disappears entirely** because there's no room. So the one piece of
info this 30-cell "proxy batch" layout exists to show is the first thing dropped, while six rarely
used buttons survive.
**Standard:** density should preserve the highest-priority datum and meet a usable hit-target
(~24px+); secondary controls collapse first.
**Fix:** Below a width threshold, fold back/fwd + re-verify + mute into the ⋯ menu and **keep** a
truncated IP badge + status dot + close. (The advanced table also shows the IP, but the grid is the
at-a-glance surface.)

### 7 — MissingCredsDialog emphasizes the escape over the affirmative action  ·  Low–Med
**Where:** [new-missing-creds-dialog.png](../ux-screens/new-missing-creds-dialog.png),
[new-missing-creds-dialog-closeup.png](../ux-screens/new-missing-creds-dialog-closeup.png) (dark).
**What:** "Skip" carries the highest-contrast filled treatment; "Save passwords" — the constructive
path — is the de-emphasized button (disabled until a field has input, so it reads grey). With nothing
typed, the only emphasized button is the one that abandons the task, and an Enter press leans toward
Skip.
**Standard:** the primary (brand-filled) button should be the **recommended/affirmative** action; an
escape hatch is secondary/subtle.
**Fix:** `appearance="primary"` on "Save passwords" (it enables the moment a password is typed),
`appearance="secondary"` (or `subtle`) on "Skip". Optionally focus the first password input on open.

### 8 — Grid popover mixes accelerators with redundant pseudo-shortcuts  ·  Low
**Where:** [happy-04-grid-popover.png](../ux-screens/happy-04-grid-popover.png) (dark).
**What:** The right-hand "shortcut" column shows real accelerators for some rows (`Ctrl+1`,
`default · Ctrl+2`, `Ctrl+3`, `bulk · Ctrl+6`) but for the rest repeats the grid dimensions already in
the row label — e.g. "1×2 — 2 cells side-by-side … **1×2**", "2×2 … **2×2**", "2×4 … **2×4**",
"4×5 … **4×5**". A column that reads as "keyboard shortcut" advertising a shortcut that doesn't exist.
**Standard:** a signifier column should mean one thing; don't imply an accelerator where there is none.
**Fix:** Show the accelerator only where one exists; leave the rest blank (or give every preset a real
accelerator). Removes the duplicate-dimension noise.

---

## Verified-good (token discipline is paying off)

- **Status color is never color-alone.** Each browser status pairs a token color with a distinct
  **shape** (`CheckmarkCircle`/`Circle`/`DismissCircle`, loading pulses) per
  [cellStatus.ts:54-62](../../../src/renderer/src/lib/cellStatus.ts#L54-L62); proxy states pair color
  with `Wifi` vs `ShieldProhibited` and a text label ("Auth failed"/"Timed out"/"Unreachable") —
  see [hover-06](../ux-screens/hover-06-row-to-cell-glow.png) table and
  [fail-01](../ux-screens/fail-01-proxy-status-grid.png) chrome. Passes 1.4.1.
- **Contrast (sampled) clears AA** in the cases checked: dark verified IP `#54b054`/`#141414` =
  **6.77:1**; light verified IP `#0e700e`/`#f5f5f5` = **5.76:1**; "12 live" tint badge text
  `#54a32b`/`#052505` = **5.22:1**; "Auth failed" `#e57e85`/`#3b0509` = **6.32:1**; empty-cell hint
  `#999999`/`#1f1f1f` = **5.78:1**; table "empty"/"No proxy" ~5:1 in both themes.
- **Right components, used to spec:** real `SplitButton` for reload+menu, `MenuItemRadio` for
  viewport/location (mutually exclusive), `MenuItemCheckbox` for Table columns, `Switch` for settings
  toggles, `RadioGroup` + `SpinButton` in Settings, `Badge appearance="tint|filled"` for status
  counts (filled reserved for the louder `proxy-dead`). Dialogs render a proper modal scrim (dark bg
  dims `#1f1f1f`→`#0f0f0f`, confirmed by sampling).
- Two-click "Close All" arms into danger tokens (red, not blue) — [fail-04b](../ux-screens/fail-04b-close-all-confirm-closeup.png) — correct destructive affordance.

## Culled (checked, not real — recorded so they aren't re-raised)
- ~~"Relaunch" overflow items are brand-blue~~ — **false**; the blue was ClearType subpixel fringe on
  thin glyphs ([CellActionItems.tsx:108-113](../../../src/renderer/src/cells/CellActionItems.tsx#L108-L113)
  are plain `MenuItem`s; 5× zoom confirms white text).
- ~~"Auto" toolbar label is warning-amber~~ — **false**; subpixel fringe. It's the `subtle`
  (default/inactive) state of the viewport picker.
- ~~"12 live" badge text fails (~3:1)~~ — **false**; I first sampled the badge *border* ring
  (`#107c10`); the actual glyph core (`#54a32b`) is 5.22:1.
- ~~Dialogs lack a modal scrim~~ — **false**; sampling shows the backdrop dims in dark theme too.
- ~~"empty"/"No proxy" placeholder text too dim~~ — **false**; ~5:1 both themes.
