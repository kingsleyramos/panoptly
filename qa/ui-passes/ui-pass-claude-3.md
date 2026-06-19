# Panoptly UI visual pass — Claude 3

Scope read first: `CLAUDE.md`, the E2E/harness notes, `qa/ux-screens/manifest.md`, the prior
UI passes (`ui-pass-claude-1.md`, `ui-pass-claude-2.md`, `ui-pass-codex-1.md`), and the UX
severity scale in `qa/ux-findings.md`. Visual layer only, judged against Fluent UI v9 / Griffel
conventions — separate from the UX passes. Blank live-cell BODIES are out of scope (documented
`WebContentsView` capture limit); only Panoptly's own chrome is reviewed. Audience is technical
(QA / proxy testers), so density is flagged only where it costs legibility or state-distinction.

Severity = UX scale: **blocker > major > minor > polish**. Effort **S/M/L**. Confidence
**high/med/low**.

**What's different in this pass:** every contrast claim below is **measured from the actual
screenshots** (pixel-sampled glyph cores + WCAG math, `System.Drawing`), not token arithmetic —
see the Measured Contrast appendix. One prior-suspected issue (warm/gold toolbar labels) was
**disproved** by pixel sampling and moved to the red-team cull. The toolbar-cluster and
status-dot close-ups the audit asks for **do not exist** in the set, so I cropped/upscaled them
from the full shots to review (`qa/_crops/`, regenerable; safe to delete).

---

## 1. Coverage audit (UI states not captured)

Leading with the two the brief calls out:

- **Top app-toolbar icon cluster — no close-up at all.** `happy-01b-config-toolbar-closeup.png`
  is the **Advanced-panel** toolbar, not the app cluster (mirror / mobile / desktop / viewport /
  location / verify / reload / settings / window caption). No tight crop, and **no
  hover / focus / active / disabled matrix**. I had to crop it from `happy-01` / `theme-01` to
  judge icon distinction (`qa/_crops/toolbar-cluster-*.png`). The only *active*-state shot that
  exists is Mirror-on (`happy-12`); Mobile/Desktop `checked`, Viewport/Location `primary`, and
  the disabled Mirror glyph are uncaptured.
- **Status-dot matrix — only green `live` exists.** Every live shot shows green dots. No
  isolated **amber `loading`** (which is the *only* dot with a non-color cue — a pulse that a
  static frame can't show), **red `error`/`dead` browser dot**, **blue `idle`**, or
  **grey `empty`** — and none side-by-side in dark vs light, or as a mono/colorblind
  simulation. The red browser-error dot (the half of the red-green pair that matters most) is in
  **no screenshot** — it had to be read from source.

Other gaps:
- **Light theme has only happy states.** Red failed-strip, danger table text, invalid-proxy red,
  and mirror rings are reviewed in dark only. A color that passes one theme can fail the other
  (the danger-text finding below is dark-specific) — light versions are unverified.
- **Browser load-error badge** (`errorBadge`, the `Warning16Filled` chip, `CellTile.tsx:187`),
  **muted cell** (`chromeMuted` tint + `mutedIcon`), and a **populated proxy-label badge**
  (`labelText`) — none captured.
- **Settings ▸ Verification tab** — uncaptured (General + Privacy only).
- **Solo / expanded cell**, **Throttle-active**, **toasts** (`Toaster.tsx`) — uncaptured.
- **Submenus / pickers open:** Grid / Edit / Help menus, Workspaces / Export / Table-columns
  submenus, and the Viewport / Location picker popovers — uncaptured.
- **Reflow:** every frame is fixed 1600×1000. No narrow/scaled/high-DPI capture; the cell chrome
  strip at 4×5–5×6 *live* density (≈310px cells, ~10 controls) is never shown — the densest
  live strip captured is 3×4.
- **Keyboard focus rings** can't appear in static shots — `:focus-visible` *is* implemented in
  source (see §4), so this is needs-live-verification, not a finding.

---

## 2. Findings (prioritized)

| # | finding | area | severity | effort | confidence | concrete fix |
|---|---|---|---:|---:|---:|---|
| 1 | **Cell-strip browser status is conveyed by color alone.** The strip's status mark is one 8px circle whose colour is the only signal; the *sole* non-colour cue is a pulse, and it exists **only for `loading`**. So `live` (green) and `error`/`dead` (red) are the same static dot — the classic red-green confusion, on the two states that matter most. The table adds the word (`live`/`Verified`/…); the strip does not. Grounding: `happy-09b-cell-chrome-verified-closeup.png`; source [CellChrome.tsx:108-116](../../src/renderer/src/CellChrome.tsx#L108-L116), [CellChrome.tsx:222-233](../../src/renderer/src/CellChrome.tsx#L222-L233). | Status system / a11y | major | M | high | Give each browser state a shape/icon **and** colour: filled check = live, ring/spinner = loading, octagon-bang = error, hollow ring = idle, dash = empty. Render a one-word token where strip width allows. Fluent `PresenceBadge`-style marks already encode this. |
| 2 | **Auth-failed and timed-out cells are pixel-identical** — same red strip, same `ShieldProhibited` glyph, no inline reason. `ipLabel` is *computed* for the dead case (line 154) but `{!isDead && <span>…</span>}` never renders it, so the cause lives only in the hover tooltip. `fail-01b` (auth) and `fail-01c` (timeout) differ only by the URL `/cell1` vs `/cell2`. Triaging one bad proxy among 30 forces a hover per red cell. Grounding: `fail-01b-auth-chrome-closeup.png`, `fail-01c-timeout-chrome-closeup.png`, `fail-02-ip-badge-error-tooltip.png`; source [CellChrome.tsx:151-155](../../src/renderer/src/CellChrome.tsx#L151-L155), [CellChrome.tsx:264-269](../../src/renderer/src/CellChrome.tsx#L264-L269). | Status system / cell chrome | major | S | high | Render the computed short label beside the shield (`Auth 407` / `Timeout` / `DNS`), truncate after it's readable; distinct icons for auth (shield-lock) vs timeout (clock). The shield itself is legible (~4.3:1 on its strip — see appendix); the defect is differentiation, not visibility. |
| 3 | **Dark-theme danger text fails WCAG AA for normal text — measured 4.16:1.** `colorStatusDangerForeground1` renders `#DC626D`; on the table row bg `#292929` that is **4.16:1** (AA normal needs 4.5:1; it only clears the 3:1 large/icon bar). Hits small red text: table `Auth failed`/`Timed out`, invalid-proxy input text, and the `✗N` invalid count. By contrast `Verified` green measured **5.34:1** and `Checking…` amber **7.14:1** — both pass; danger is the lone failure. Grounding (measured, §3 Appendix): `fail-03-proxy-status-table.png`, `fail-07b-table-invalid-proxies.png`; source [cellStatus.ts:36-37](../../src/renderer/src/lib/cellStatus.ts#L36-L37), [ConfigToolbar.tsx:149](../../src/renderer/src/config/ConfigToolbar.tsx#L149), [CellChrome.tsx:104](../../src/renderer/src/CellChrome.tsx#L104). Light theme uncaptured → **needs-live-verification** (Fluent light danger fg is darker, likely passes). | Color & contrast | major | S | high | For small danger text on dark surfaces use a higher-contrast danger fg (a lighter tint reaching ≥4.5:1) **or** render danger as a filled badge with `colorNeutralForegroundOnBrand`. Re-measure both themes against the real row/header surfaces. |
| 4 | **IP/geo badge hard-capped at 110px — truncates even with a near-empty strip.** The exit geo (the headline datum for a proxy tester) clips to `203.0.113.7 · …` at 1×1 where ~1500px of strip is unused, because the URL `Input` flex-grows and the badge is fixed. The table's `IP / Geo` column likewise clips `California → Califor…` at 5×6. Grounding: `happy-16-grid-1x1.png`, `happy-09b-…closeup.png`, `happy-15b-slot-table-closeup.png`; source [CellChrome.tsx:90](../../src/renderer/src/CellChrome.tsx#L90). | Spacing / hierarchy | minor | S | high | Let the badge flex up to a responsive cap (`min(40%, 320px)`) and make the URL field yield first; two-step truncation (keep IP, then city, then country). Widen the table column basis. |
| 5 | **Two app toolbars use different grouping languages.** The top action cluster packs 8–10 `subtle` icon controls (mirror / mobile / desktop / viewport / location / verify / reload / settings) at `gap:2px` with **no dividers** — the only separator is the border before the window caption group. The Advanced toolbar, same app, **does** separate its groups with `vdiv` rules. So mode-toggles, emulation, bulk-actions, and settings read as one undifferentiated row up top but a tidy grouped row below. Grounding: `qa/_crops/toolbar-cluster-dark.png`, `happy-01b-config-toolbar-closeup.png`; source [AppShell.tsx:191-197](../../src/renderer/src/shell/AppShell.tsx#L191-L197) & [AppShell.tsx:620-671](../../src/renderer/src/shell/AppShell.tsx#L620-L671) vs [ConfigToolbar.tsx:104-109](../../src/renderer/src/config/ConfigToolbar.tsx#L104-L109). Hover/active/focus **needs-live-verification** (uncaptured). | Iconography / spacing | minor | M | med | Insert `vdiv`-style dividers between mode / emulation / bulk / settings groups to match the Advanced toolbar; keep active toggles' `primary` tint (Viewport/Location already do this — extend a persistent active cue to Mobile/Desktop). |
| 6 | **Mirror LEADER/Lead pill overlaps the Back/Forward buttons in every live cell.** `mirrorBadge` is `position:absolute; top:6px; left:6px` over the strip's left edge; in `happy-12` all 12 cells' `< >` controls sit under a pill. Unlike the `badges` lane, `mirrorBadge` has **no `pointerEvents:none`**, so the `LEADER` `<span>` / `Lead` `<button>` likely *intercept* clicks on the nav buttons. Grounding: `happy-12-mirror-mode.png`, `happy-12b-mirror-rings-closeup.png`; source [CellTile.tsx:77-86](../../src/renderer/src/cells/CellTile.tsx#L77-L86), [CellTile.tsx:251-263](../../src/renderer/src/cells/CellTile.tsx#L251-L263). Visual overlap = high confidence; click interception = **needs-live-verification**. | Mirror / alignment | minor | S | high (visual) | Move the pill to a lane clear of the button row (right-align, or below the strip), or hide per-cell Back/Forward while mirroring (nav is broadcast from the toolbar). |
| 7 | **Armed "Confirm Close" is styled brand-primary (blue), not danger, and shows no count.** The two-click arm is good, but the destructive second click reads as a normal primary action — `appearance:'primary'` + a warning glyph on the brand-blue fill. Grounding: `fail-04b-close-all-confirm-closeup.png`; source [ConfigToolbar.tsx:340-343](../../src/renderer/src/config/ConfigToolbar.tsx#L340-L343). | Semantic colour / states | minor | S | high | Style the armed state with danger tokens and include the count — `Confirm Close (12)`. Keep the two-step. |
| 8 | **Hover/selection ring is visually identical to the mirror-leader ring**, and they collide on hover. `selected` (table-row/mouse hover) and `mirrorLeader` are both `2px solid colorBrandStroke1` (only `shadow8` vs `shadow16` differs), so a hovered cell looks like the leader. In mirror mode a hovered follower gets **both** `selected` (solid) and `mirrorFollower` (dashed) `outline` declarations, so the documented solid-vs-dashed leader cue can break on hover. Grounding: `hover-06-row-to-cell-glow.png`, `fail-02-ip-badge-error-tooltip.png` (focus ring), `happy-12b`; source [CellTile.tsx:59-76](../../src/renderer/src/cells/CellTile.tsx#L59-L76), [CellTile.tsx:235-236](../../src/renderer/src/cells/CellTile.tsx#L235-L236). Resolved hover appearance **needs-live-verification**. | Hierarchy / consistency | minor | S | med | Differentiate the hover-sync ring from the leader ring (e.g. leader = solid brand, hover = brand *glow/shadow* only or a different stroke), and suppress `selected` while a cell is a mirror follower so the dashed ring always wins. |
| 9 | **Grid-preset rows collide the description into the right tag.** `presetBtn` is `justify-content:space-between` with no protected gap, so the longest label runs straight into its tag — `…focused testing1×1`. Grounding: `happy-04-grid-popover.png`; source [AppShell.tsx:255](../../src/renderer/src/shell/AppShell.tsx#L255). | Spacing / popover | polish | S | high | Two-column row (label ellipsis left, fixed-width tag right with a token `marginInlineStart`), or drop the tag when the label already starts with the dimensions. |
| 10 | **Orphan type sizes off the Fluent ramp in dense chrome.** Hardcoded `9px` on the mirror pills, cell `labelText`, and `errorBadge` (below Fluent's 10px `fontSizeBase100` floor) is the weakest hierarchy point; `11px` on the URL input and import monospace, and `13px` on the logo, also sit between ramp steps. Grounding: `happy-12b`, `happy-15b`; source [CellTile.tsx:88](../../src/renderer/src/cells/CellTile.tsx#L88),[97](../../src/renderer/src/cells/CellTile.tsx#L97),[177](../../src/renderer/src/cells/CellTile.tsx#L177),[199](../../src/renderer/src/cells/CellTile.tsx#L199); [CellChrome.tsx:246](../../src/renderer/src/CellChrome.tsx#L246); [ConfigToolbar.tsx:121](../../src/renderer/src/config/ConfigToolbar.tsx#L121). | Typography | polish | S–M | high | Snap to `fontSizeBase100/200` + matching line-height tokens; reserve fixed px only for physical hit targets. |
| 11 | **Menu icon usage is inconsistent.** File ▸ `Workspaces` carries a folder icon but `Export` (also a submenu, same altitude) carries none; the cell `Reload` and overflow menus have **no** item icons, while the Advanced compact "Actions" menu gives every item one. So the same menu vocabulary is icon-led in some surfaces and text-only in others. Grounding: `happy-07-file-menu.png`, `happy-10b`, `happy-11b`; source [ConfigToolbar.tsx:302-313](../../src/renderer/src/config/ConfigToolbar.tsx#L302-L313). | Iconography / consistency | polish | S | med | Pick one rule (icons on all actionable items, or none) per menu family; at minimum match the two File submenus. |
| 12 | **Parked-drawer rows mix affordance weights:** `Remount` is icon+label, `Destroy` is an icon-only trash in the same row — the *destructive* action is the less-labelled one, and the partition IDs are raw monospace. Grounding: `happy-14-parked-drawer.png`; source [ParkedTray.tsx](../../src/renderer/src/ParkedTray.tsx). | Component states | polish | S | med | Give Destroy a label (or a tooltip + danger tint) to match Remount; de-emphasize/shorten partition IDs. |

---

## 3. Measured contrast (appendix — sampled from the screenshots)

Glyph-core pixels (brightest hue-matching pixel = opaque text colour) vs the sampled local
background, WCAG relative-luminance math. Dark theme, row bg sampled `#292929` (41,41,41).

| element | sampled colour | background | ratio | AA normal (4.5) | AA large/icon (3.0) |
|---|---|---|---:|:--:|:--:|
| `Verified` (success green) | `#54B054` | `#292929` | **5.34:1** | pass | pass |
| `Checking…` (warning amber) | `~#FAA06B` | `#292929` | **7.14:1** | pass | pass |
| `Auth failed` (danger red) | `#DC626D` | `#292929` | **4.16:1** | **fail** | pass |
| dead-cell shield (icon) | `#DC626D` | strip `#4A1418` (`…DangerBackground1`) | **~4.3:1** | n/a | pass |

Takeaways: only **danger red text** misses AA-normal (finding 3); success/warning pass; the dead
shield is *visible* on its strip, so finding 2 is about differentiation, not contrast. Toolbar
foreground was also sampled (see red-team): all neutral grey, R≈G≈B.

---

## 4. Source pass: token drift

Overall, live renderer `makeStyles` is largely tokenized (semantic status, neutral, brand,
shadow, radius, spacing). Exceptions below — **hardcoded colours first** (they bypass theme
adaptation, so they render wrong in one theme), then spacing/type one-offs.

### Hardcoded colours (ranked)

| source | value | assessment |
|---|---|---|
| [AppShell.tsx:234](../../src/renderer/src/shell/AppShell.tsx#L234) | `#c42b1c`, `#ffffff` (window-close hover) | **High.** Component hex bypassing tokens; won't track light/high-contrast theming. White-on-red measures ~5.66:1 so contrast is fine, but it's the standard drift class. (No Fluent "close-red" token exists — document if kept.) |
| [cellStatus.ts:44-49](../../src/renderer/src/lib/cellStatus.ts#L44-L49) | `STATUS_COLOR` `#22c55e/#f59e0b/#dc2626/#3b82f6`; `STATUS_BG` `'bg-destructive/[0.04]'` | **High.** Confirmed **unused** (defined only; `STATUS_TOKEN` drives both the dot and the table). A parallel literal palette that fails in one theme if ever reused — and `STATUS_BG` holds a **Tailwind utility-class string in a Griffel/Fluent app with no Tailwind** (dead). Delete both, or derive from `tokens.*`. |
| [index.css:13,20](../../src/renderer/src/index.css#L13) | `--pano-body-bg #141414 / #f5f5f5` | **Medium.** Outside `FluentProvider`, paired to `data-theme` — acceptable as a *documented* global exception, but still a non-token source. |
| [theme.ts:19-34](../../src/renderer/src/theme/theme.ts#L19-L34) | brand ramp hex | **Not a defect.** These seed `createDark/LightTheme` — they *create* the brand tokens. |

### Spacing / type / dimension one-offs (below colours)

- **Orphan font sizes** (finding 10): `9px` (CellTile pills/label/error), `11px` (CellChrome URL
  input, ConfigToolbar import monospace), `13px` (AppShell logo). The most visible ramp drift.
- **Cell strip** [CellChrome.tsx:52-117](../../src/renderer/src/CellChrome.tsx#L52-L117): IP badge
  `maxWidth:110px` (finding 4) + `height:22px`, `statusDot 8px`, `2px/4px` gaps. The 110px cap is
  the visible one; the rest are structural.
- **Top toolbar** [AppShell.tsx:124-259](../../src/renderer/src/shell/AppShell.tsx#L124-L259):
  `actions gap:2px` (finding 5), `spin 64px`, `urlInput minWidth:160px`, `captionBtn 46px`,
  `divider 16px`, popover `minWidth 240/340px`, textarea `minWidth 320px`, logo `letterSpacing
  -0.01em`. Scattered rather than centralized toolbar constants.
- **Cell tile** [CellTile.tsx:77-205](../../src/renderer/src/cells/CellTile.tsx#L77-L205): `6px`
  absolute badge offsets, `44px` add-tile, `1px 6px` pill padding.
- **Table / import** [ConfigToolbar.tsx:111-147](../../src/renderer/src/config/ConfigToolbar.tsx#L111-L147)
  & [ProxyTable.tsx](../../src/renderer/src/config/ProxyTable.tsx): `600px` import surface, `176px`
  textarea, `28px` gutter, `18px` line-height, `32px` rows, `8px` dots. Reasonable density
  decisions; centralize and re-test at scaled widths.
- **Structural geometry** `shared/constants.ts` (`CHROME_HEIGHT`, `TOOLBAR_ROW_HEIGHT`,
  `CELL_CHROME_HEIGHT`): correctly **centralized** and shared with the main process for native
  `WebContentsView` bounds — keep as px constants, not a defect.

Note in credit: `:focus-visible` rings **are** implemented on the custom (non-Fluent) controls
using `colorStrokeFocus2` — menuTrigger [AppShell.tsx:174](../../src/renderer/src/shell/AppShell.tsx#L174),
captionBtn [:228](../../src/renderer/src/shell/AppShell.tsx#L228), ipBtn
[CellChrome.tsx:94](../../src/renderer/src/CellChrome.tsx#L94), launchButton
[CellTile.tsx:133](../../src/renderer/src/cells/CellTile.tsx#L133). So "focus rings absent" is
**not** a finding; only their *rendering* needs live verification.

---

## 5. Red-team cull: considered, dropped

- **"Auto"/"Location" toolbar labels render warm/gold (brand-inconsistent).** *Disproved by
  measurement.* On the 3× crop they read warm, so I pixel-sampled the toolbar row: every
  foreground run is neutral grey — "Auto" (178,185,171), "Location" (181,181,172), icons
  (~173,173,173), R≈G≈B throughout. The warmth was an upscaling/AA perception artifact. Source
  agrees: both are `subtle` Buttons that flip to `primary` (blue) only when active
  ([AppShell.tsx:328](../../src/renderer/src/shell/AppShell.tsx#L328),[389](../../src/renderer/src/shell/AppShell.tsx#L389)).
  Dropped.
- **Blank live-cell bodies.** Documented `WebContentsView` capture limit; chrome only.
- **"App is too dense."** Audience is QA/proxy testers; the 32px strip and 5×6 table stay
  scannable (`happy-15b`). Density flagged only where it caused color-only state, overlap, or
  truncation.
- **Light-theme blanket contrast failure.** Measured light samples weren't available for the
  failure states, but visible light chrome inverts cleanly (`theme-01/03/04`); the *only*
  measured AA miss is dark danger text (finding 3). No basis for a blanket light failure — the
  light failure states remain a coverage gap, not a finding.
- **Success-green vs error-red in the *table* as color-only.** The table carries text
  (`Verified`/`Auth failed`/`Timed out`/`live`), so it isn't color-only — that defect is
  specific to the *cell strip* dot (finding 1) and the dead-cell shield (finding 2).
- **Dead shield invisible on its red strip.** Measured ~4.3:1 (icon ≥3:1) — visible. The issue is
  auth-vs-timeout sameness, not visibility.
- **Disabled toolbar controls fail contrast.** Disabled controls are WCAG-exempt; the dim Mirror
  glyph (no live cells) is recognizability-only and needs live verification, not a contrast fail.
- **Popovers/menus/dialogs use different visual languages.** They share Fluent surfaces
  consistently (`happy-03/04/05/06/07/08`, StarterDialog, ParkedTray). Issues found are local
  (spacing, icon-consistency), not a global mismatch.
- **Leader-vs-follower distinction unreadable.** Solid brand ring vs dashed neutral ring + pills
  read at a glance (`happy-12`). The real problems are the pill *overlap* (finding 6) and the
  hover-ring *collision* (finding 8), not the core distinction.
- **Empty/no-results table body has no placeholder** (`edge-05`). Real, but it's a
  recovery/empty-state issue already tracked as **UX finding #15**, not a Fluent visual-system
  inconsistency — leaving it to the UX pass (both prior UI passes did the same).
- **Brand ramp hex in `theme.ts`.** Those hexes feed `createDark/LightTheme`; that's how a Fluent
  brand is defined, not a component token bypass.
