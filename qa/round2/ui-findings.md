# Panoptly — Round 2 UI / visual-layer findings (merged)

Merge of all **6** independent UI passes in [ui-passes/](ui-passes/) (Fluent UI v9 / WCAG 2.1 AA lens) —
5 Claude runs + 1 Codex run:

| key | file |
|---|---|
| U1 | `ui-pass-claude-20260620-212833-60ew.md` |
| U2 | `ui-pass-claude-20260620-212939-5fefae.md` |
| U3 | `ui-pass-claude-20260620-2131-fc8c.md` |
| U4 | `ui-pass-claude-20260620-2132-3246.md` |
| U5 | `ui-pass-claude-20260621-042800-65cb47cb.md` |
| U6 | `ui-pass-codex-20260621-0207-q8fz.md` |

**Method.** One entry per underlying issue. `Agree N/6` = independent passes raising it. `Severity`
reconciled (range shown where they differ). Ranked **severity, then agreement**. Several findings
involve **contrast-measurement disagreements** between passes (subpixel/ClearType sampling) — those
are flagged and explained in **Flags for review** rather than silently averaged. Flags: 🔸 lone-wolf ·
⚠️ severity/measurement disagreement · ⚔️ contested (≥1 pass culled it).

> **Shared verdict across passes:** the visual layer is **strong** — status is never color-alone
> (color + shape glyph + word), components are mostly the right Fluent primitives, and most contrast
> clears AA. The findings are the exceptions plus consistency/token-discipline gaps. (Also worth
> noting: multiple passes confirmed the **brand is blue, not gold** — the "gold brand" memory is stale
> for this build; gold specks were subpixel fringe.)

---

## Ranked findings

### HIGH

| # | Issue | Theme | Agree | Severity (range) | Principle / standard | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | **Danger failed-cell strip: red text/icon contrast is marginal-to-failing.** The prohibited-shield icon + "Auth failed/Timed out" on `#3b0509`. Passes disagree on the label: U5 measured `#c50f1f`→**2.86:1 (fails)**; U3/U4 measured the glyph core `#dc626d`/`#e57e85`→**4.96–6.32 (passes)** and attribute the 2.86 to the *border/icon* only. | Dark | 4/6 (U5 high; U6 med; U4 low; U3 notes thin) | High (high–low) | WCAG 1.4.3 (text) / 1.4.11 (icon ≥3:1) | Low | Use a lighter `colorStatusDangerForeground1`/`Foreground2` for **text + icon** on the tinted danger strip, or darken the strip; treat 4.5:1 as a floor with headroom. | ⚠️ |
| 2 | **Cell/table structure strokes fall below the 3:1 non-text threshold** — light grid/chrome borders `#E0E0E0` on white = **1.32:1** (cells nearly invisible); dark tile/table strokes 1.34–1.45:1; resize handle 1.86:1. The grid is the product's core metaphor. | Both (worse light) | 3/6 (U6 high; U4 med; U5 low) | High (high–low) | WCAG 1.4.11; strokes carry structural meaning | Low–Med | Use `colorNeutralStrokeAccessible`/`Stroke1` (or a bg-fill / `shadow2` separation) for meaningful cell, table-column, and resize boundaries; keep decorative dividers subtle. | ⚠️ |

### MEDIUM

| # | Issue | Theme | Agree | Severity (range) | Principle / standard | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 3 | **Brand blue is overloaded** — it signals primary, active filter pills, active toggles, selection, focus, the logo, AND per-cell status (**muted icon**) + the **mirror-leader ring**; the persistent leader ring is visually a focus ring. Source comments intend brand "reserved for the leader signal." | Both | 6/6 (U2 U3 U6 med; U1 U4 U5 low) | Medium (med–low) | Brand reserved for one meaning; token consistency | Low–Med | Drop brand from the muted icon (shape already encodes it) → neutral; demote "N of M" count to `Foreground2`; differentiate the leader ring (non-brand / solid-thicker) from focus; unify on one brand token. *(Active filter pills as `appearance="primary"` is the same root cause — give them a non-brand "selected" treatment.)* | — |
| 4 | **Crashed cell is under-emphasized vs a proxy failure** — proxy-dead paints the whole strip red; a renderer crash gets a small dismiss dot + a *neutral* Relaunch on a normal strip, with the stale green verified IP beside it. Emphasis is inverted relative to severity. | Both | 2/6 (U2 U4) | Medium | Emphasis must match importance; color semantics | Low–Med | Give the crashed state a danger-weight strip (or distinct crashed token) + a toolbar "N crashed" count; neutralize the IP badge while crashed. *(Cross-listed with the UX doc.)* | — |
| 5 | **View-menu toggles use plain `MenuItem` + a hand-rolled opacity checkmark, not `MenuItemCheckbox`** — emits `role="menuitem"` with no `aria-checked`; inconsistent with the sibling Table-columns submenu. | Both | 3/6 (U2 U3 U6) | Medium | Fluent component semantics; WCAG 4.1.2 Name/Role/Value | Low | Convert the three toggles to `MenuItemCheckbox` (same visual gutter, correct role + `aria-checked`). | ⚔️ |
| 6 | **Menu-bar dropdowns are occluded by the launch-bar input** — the File/View/Workspaces dropdown's first item renders behind the URL `Input`'s border/value and is half-legible. | Both (shown dark) | 2/6 (U2 U4 — both High) | Medium (both rated High) | Elevation/layering; Fluent `MenuPopover` must be opaque + above chrome | Low–Med | Portal the popover above the launch bar (raise z-index / add vertical offset); ensure an opaque elevated surface so no control bleeds through the first item. | ⚠️ |
| 7 | **Exit-IP badge — the stated "headline datum" — disappears at high density (5×6)** while ~6 secondary controls survive; ~16px hit targets. | Both | 3/6 (U3 U6 med; U2 low-med) | Medium (med–low-med) | Hierarchy/density; hit-target ≥24px | Med | Below a width threshold, collapse secondary controls (back/fwd/re-verify/mute) into ⋯ and keep **status dot + truncated IP + close**. *(Cross-listed with UX doc.)* | — |
| 8 | **Verified IP badge uses inconsistent leading glyphs / a misleading "Wifi" metaphor**, and proxy-health icons blur action vs status (shield-check re-verify reads like a third health indicator). | Both | 3/6 (U6 med; U3 U5 low) | Medium (med–low) | One metaphor per concept; status vs command distinguishable | Low | One verified glyph (globe/location-pin or shield-check) for every verified cell; give re-verify a distinct (shield-refresh) glyph or label. | — |
| 9 | **Config-toolbar action menus and filter menus are visually identical and ungrouped** — six chevron buttons with only a tiny "Filter:" label, no divider; "URLs" (action) sits beside "URL" (filter). | Both | 1/6 (U4) | Medium | Proximity/grouping (Gestalt); distinct affordances | Low | Insert a vertical `Divider` between action and filter clusters; consider filter-chip styling for the four filters. | 🔸 |
| 10 | **Mirror "follower" ring fails 3:1 non-text contrast** — dashed `colorNeutralStroke1`: dark `#666` on `#292929` = **2.53:1**; light `#d1d1d1` ≈ **1.3–1.5:1 (≈ invisible)**. | Both (worse light) | 1/6 (U3) | Medium | WCAG 1.4.11; emphasis matches importance | Low | Use `colorNeutralStrokeAccessible`/`colorBrandStroke2` for the follower outline; keep dashed (shape) to stay distinct from the solid leader ring. (Mitigated by the visible "Lead" button.) | 🔸 |
| 11 | **Light-theme low-emphasis icon states are too faint where they signal availability** — idle cell arrows ~1.21:1, low-emphasis toolbar glyphs ~2.57:1. | Light | 1/6 (U6) | Medium | WCAG 1.4.11 for meaningful icons/states | Small | Keep truly-disabled controls quiet, but raise *meaningful* inactive-state glyphs to ≥3:1 against the light strip. | 🔸 |

### LOW

| # | Issue | Theme | Agree | Severity (range) | Principle / standard | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 12 | **Parked-drawer "Destroy" has no destructive affordance** — same neutral weight as "Remount", though it discards a preserved session. | Both | 3/6 (U6 med; U3 U4 low–low-med) | Low (med–low) | Consistency; destructive treatment matches consequence | Low | Danger foreground/icon tokens or a danger menu item; keep undo toast; keep Remount as the primary row action. *(Cross-listed with UX/IA.)* | — |
| 13 | **Grid-presets popover: active layout has no selected indicator**, and the shortcut column mixes real accelerators with redundant dimension echoes ("1×2","2×2"…). | Both (shown dark) | 3/6 (U2 U4 low; U5 low-med) | Low (low–low-med) | Visibility of status; signifier honesty; `MenuItemRadio` | Low | Mark the active preset (radio/check); show accelerators only, blank otherwise. *(Cross-listed with UX doc.)* | — |
| 14 | **Spacing/sizing/type bypass the Fluent token ramp** — orphan px (gap 2/4/6, height 22px, icon `fontSize` 16/11px) in the dense cell components. Mostly coincide with token values today → drift risk. | Both | 3/6 (U1 low-med; U3 U6 low) | Low (low–low-med) | Design-token discipline | Med | Map literals to `spacing*` tokens + sized icon variants; local semantic aliases for the few fixed Electron-alignment dimensions. | — |
| 15 | **Status uses different visual encodings across surfaces meant to match** — chrome has shape glyphs; the table Browser column a uniform dot; the table Proxy-Status column bare colored text (no icon). | Both | 2/6 (U1 med; U3 low) | Low (med–low) | Consistency / single status language | Low–Med | Render the `STATUS_ICON` glyph set in the table columns so grid and table speak one language. | — |
| 16 | **Verification Settings tab is sparse / the dialog action bar jumps between tabs** (tab heights differ; vertically-centered surface re-centers, moving Save/Cancel). | Both | 3/6 (U1 U4 U5 low) | Low | Layout stability / balance | Low | Set a `min-height` on the tab panel (size to the tallest tab) so chrome + footer stay put. | — |
| 17 | **Toolbar row 1 is a long run of equal-weight ~20px glyphs**, and mixes toggle metaphors (icon toggles, text "Auto", icon+text "Location") at one weight; always-on emulation controls add clutter. | Both | 2/6 (U6 med; U3 low) | Low (med–low) | Density/grouping; consistent selected-state | Med | Fold phone/desktop/viewport/location into one segmented/menu control (`MenuItemRadio`, active-tinted); separate command buttons from mode selectors. *(Overlaps the UX "unlabeled cluster" finding; here it's about visual grouping/weight.)* | — |
| 18 | **Two proxy-entry popovers have inconsistent line→cell affordance** — Advanced uses the `NumberedTextarea` gutter; the launch-bar "Quick proxies" uses a plain `Textarea` (loses the teaching cue). | Both | 1/6 (U1) | Low (low-med) | Consistency of a repeated mental model | Low | Reuse `NumberedTextarea` in both (or drop the gutter from both). *(Cross-listed with UX doc.)* | 🔸 |
| 19 | **Light-theme "N loading" warning badge under-contrasts** — stock `Badge appearance="tint" color="warning"` = `#da3b01` on `#fdf6f3` = **4.27:1**. | Light | 1/6 (U3) | Low | WCAG 1.4.3 | Low | Use `appearance="filled"` (white on `#f7630c`) or override fg to `colorStatusWarningForeground2`. | 🔸 |
| 20 | **Table "Verified" green dips below AA on the row-hover background** — `#54b054` on `#383838` = **4.31:1** (resting row passes at 5.34). | Dark | 1/6 (U2) | Low | WCAG 1.4.3 (all states incl. hover) | Low | Darken the row-hover bg one step, or bump success text to `Foreground2`/`3` on hovered rows. | 🔸 |
| 21 | **`idle` vs `empty` status dots are color-only and near-identical** — same `Circle12Regular`, ~imperceptible color delta (violates the spec's own "distinct shape per state"). | Both | 1/6 (U4) | Low | WCAG 1.4.1; shape-per-status | Low | Give `empty` a distinct glyph (hollow/dashed ring) or merge the two states. | 🔸 |
| 22 | **Toolbar count badges have no leading icon; the two red badges differ only by fill + word** ("dead" tint vs "proxy-dead" filled) — subtle at the 30-cell health-wall scale. | Both | 1/6 (U1) | Low | Glanceability | Low | Add a leading `STATUS_ICON` glyph per badge state (also advances #15's one-status-language). | 🔸 |
| 23 | **MissingCredsDialog gives "Skip" more visual weight than "Save passwords"** (the affirmative path) — with nothing typed, the only emphasized button abandons the task; Enter leans to Skip. | Dark | 1/6 (U2) | Low | Button hierarchy: primary = affirmative | Low | Make "Save passwords" `primary` (enables on input); "Skip" `secondary`/`subtle`; focus the first field. *(Note: UX dark-pattern audits judged Skip's copy honest — this is purely button hierarchy.)* | 🔸 |
| 24 | **Onboarding empty-cell hint uses `colorNeutralForeground4`** (watermark/disabled tier) for essential instructional copy — passes AA but signals "non-essential." | Both (esp. light) | 1/6 (U1) | Low | Semantically-correct neutral ramp step | Low | Use `colorNeutralForeground3`. | 🔸 |
| 25 | **Light theme leaves the top menu/status bar dark** while the body turns light. | Light | 1/6 (U4) | Low | Theme consistency | Med | Confirm intent; theme the bar, or treat as deliberate fixed chrome with theme-aware edges. *(Cross-listed with UX doc.)* | 🔸 |
| 26 | **Dense 5×6 table has too many same-weight controls/status elements for fast scanning** (each row repeats URL chrome + two statuses + six action glyphs at equal weight). | Dark | 1/6 (U6) | Low (med per U6) | Fluent DataGrid hierarchy/density | L | Consider Fluent `DataGrid`; keep status columns always visible, move secondary row actions into one overflow / reveal on hover; strengthen group separators. | 🔸 |

---

## Flags for review

### Measurement / severity disagreements (⚠️) — reconcile with a sampled re-check
- **#1 danger strip** — the crux is whether the *label text* fails AA. U5: `#c50f1f`→2.86:1 (fail). U3/U4: glyph core `#dc626d`/`#e57e85`→4.96–6.32 (pass), with 2.86 belonging to the **border/icon**. U6 brackets it as the "red edge" at 2.86 (icon/border). U4 explicitly notes it *first* mis-measured the label at 2.86 by catching the `#c50f1f` border. **Likely reality:** text passes (thinly), the **icon/border** is the sub-3:1 element — but the fix (lighter danger foreground for text+icon, or darken strip) satisfies all readings. Re-sample the de-fringed glyph core to settle it.
- **#2 structure strokes** — High (U6) to Low (U5); all agree the light cell border is ~1.3:1. **Call:** Medium-High — it's load-bearing structure, worst in light.
- **#6 menu occlusion** — only 2/6 raised it, but **both rated it High** and it's reproduced across File/View/Workspaces. **Call:** Medium (functional legibility defect; low agreement only because not every pass zoomed the menu edge).

### Disputed finding — "N live" success badge contrast
- **U5 (alone)** measured the toolbar **"N live"** tint badge as **failing** AA (dark `#107c10` on `#052505` = 3.08:1; light ≈ 2.6:1) and using the *wrong* green token. But **U2, U3, U4 all measured the "live" badge passing** (glyph core `#54a32b`/`#9fd89f`/`#54b054` → 5.03–10.05:1) — U2/U5 both warn that sampling the badge **border ring** vs the **glyph core** yields very different numbers. **Net: 1 fail vs 3 pass — a sampling conflict, not a settled defect.** *(Not given a ranked row.)* **Recommendation:** re-sample the de-fringed glyph core of the live badge in both themes before acting; if it truly uses `#107c10` on a dark tint, drive it from the same success token the cell/table green use (U5's underlying point is a token-consistency one and is sound regardless).

### Contested (⚔️)
- **#5 View toggles → MenuItemCheckbox** — **U5 explicitly culled** this, reading the empty gutter as *correct* `MenuItemCheckbox` (unchecked) behavior. U2/U3/U6 inspected the source and found hand-rolled `MenuItem` + opacity checkmark with no `aria-checked`. **Net: 3 raise / 1 cull on a factual point — source check favors the 3.** Convert to `MenuItemCheckbox`.

### Lone-wolf findings (🔸) — one pass only
#9 toolbar action/filter grouping · #10 follower-ring contrast · #11 light faint icons · #18 proxy popover gutter · #19 loading-badge light contrast · #20 verified-green on hover · #21 idle vs empty dots · #22 count-badge icons · #23 creds button hierarchy · #24 hint neutral tier · #25 light-theme top bar · #26 dense-table hierarchy.

### Verified-good (culled across passes — don't re-raise)
Status is never color-alone (color + shape glyph + word); most contrast clears AA in both themes
(verified IP, "Auth failed" on the red strip via the `#E57E85` override, "Checking…" amber, most
badges); components are the right Fluent primitives (`SplitButton`, `MenuItemRadio`/`MenuItemCheckbox`
in filters & viewport, `Switch`, `SpinButton`, `Badge` tint/filled, danger-token "Close All",
modal scrim present). Several "blue Relaunch items"/"amber Auto label"/"missing scrim" candidates were
**false positives from ClearType subpixel fringe** and were dropped. Brand is **blue, not gold**.
