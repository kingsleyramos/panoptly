# Panoptly UI visual pass — Claude 4

Scope: visual-layer review of Panoptly's renderer chrome in [qa/ux-screens/](../ux-screens/) (+ the
[`_crops/`](../_crops/) toolbar close-ups), judged against the Fluent UI v9 / Griffel design system,
plus a source pass over the `makeStyles` token usage. Live-cell page bodies are excluded (documented
`WebContentsView` capture limitation) — only Panoptly's own chrome is reviewed. Audience is technical
(QA / proxy testers), so density is flagged only where it blocks legibility or state distinction.

Severity uses the UX-pass scale: **blocker / major / minor / polish**. Effort: S / M / L.
Confidence: high / med / low. Token hex values below were resolved from `@fluentui/tokens` (dark
`Foreground1 = mappedStatusColors.<x>.tint30`, light `= shade10`; `grey[16]=#292929` etc.) and
contrasts computed against the actual surface each color renders on.

---

## Coverage audit (states not captured / undercaptured)

The set is broad and the new `_crops/toolbar-cluster-{dark,light}.png` close-ups close last pass's
biggest gap. Remaining holes, ranked by what they'd change in this review:

- **Status-dot matrix is missing.** Every shot shows the dot in **green/live** only (even the failed
  cells in `fail-01` keep a green dot). No close-up of loading-**amber**, error-**red**, idle-**blue**,
  or any dot in light theme. The single most consequential comparison for this review — **green-live
  vs red-error dot side by side, and in grayscale** — has no capture at all. (Drives finding 1.)
- **Toolbar cluster is only shown inactive.** The crops show the default run; no shot of an **active**
  mirror (brand-filled), a checked mobile/desktop toggle, an active Viewport (`1280px` blue pill) or
  Location (`San Francisco` blue pill), or the bulk-action buttons disabled in light theme.
- **No page-load-error live cell.** All failure shots are *proxy* errors. The red `errorBadge` chip
  (`CellTile.tsx:187`) at `top:6px; left:50%` over the chrome strip is never captured — its overlap
  with the URL bar is *needs-live-verification*.
- **Light-theme failure states absent.** Auth-failed / timed-out / checking / invalid-proxy in light
  theme were checked from tokens only, not pixels.
- **Settings ▸ Verification tab** not captured (only General + Privacy).
- **Open emulation pickers** (Viewport menu, Location list) and **keyboard focus rings** on the icon-only
  toolbar/cell-strip/table controls — not captured (source has `:focus-visible` handling;
  *needs-live-verification*).
- **No scaled / narrow-window captures.** All shots are 1600×1000; toolbar-run reflow, the 30-slot
  table, and popovers at <1280px are unverified.
- **Muted-cell** close-up and a **populated proxy-label badge** (`labelText`, 9px) close-up not captured.

---

## Prioritized findings

| # | finding | area | severity | effort | confidence | concrete fix |
|---|---|---|---|---|---|---|
| 1 | **Cell-chrome browser-status is conveyed by color alone.** The strip's status dot is a plain 8px circle colored by `STATUS_TOKEN` — green=live, amber=loading, red=error, blue=idle — with no shape or text; only `loading` adds a differentiator (a pulse). So **green-live and red-error are one shape, separated only by hue** — the classic red/green colorblind failure, on the two most consequential states. The table's Browser column pairs the same dot with a "live"/"error" word ([ProxyTable.tsx:698](../../src/renderer/src/config/ProxyTable.tsx#L698)); the chrome does not. Evidence: [happy-09b](../ux-screens/happy-09b-cell-chrome-verified-closeup.png); [CellChrome.tsx:222-233](../../src/renderer/src/CellChrome.tsx#L222-L233), [cellStatus.ts:33-40](../../src/renderer/src/lib/cellStatus.ts#L33-L40). | Color / status / iconography | major | M | high | Give each state a distinct glyph as well as color: filled check (live), spinner/pulsing ring (loading), filled octagon or ✕ (error), hollow ring (idle). Keep color as reinforcement, not the sole channel. In wider strips add a 1–2-char text token. |
| 2 | **Failed cells are mutually indistinguishable, and a green dot contradicts the red strip.** In the grid chrome, auth-failed and timed-out cells render a **pixel-identical** red strip + `ShieldProhibited` icon — the error label is computed then suppressed (`{!isDead && <span>…}`), so auth-vs-timeout lives only in a hover tooltip. Meanwhile the browser dot stays **bright green** on the dead cell, i.e. the most saturated element on a danger surface reads as "good." Evidence: [fail-01b](../ux-screens/fail-01b-auth-chrome-closeup.png) vs [fail-01c](../ux-screens/fail-01c-timeout-chrome-closeup.png) (identical), [fail-01](../ux-screens/fail-01-proxy-status-grid.png); [CellChrome.tsx:151-156](../../src/renderer/src/CellChrome.tsx#L151-L156), [CellChrome.tsx:264-269](../../src/renderer/src/CellChrome.tsx#L264-L269). | Cell chrome / status | major | S | high | Render the short failure label beside the shield (truncate only after it's readable) with a distinct glyph per cause (shield-lock vs clock). Re-evaluate showing a green browser dot on a dead-proxy cell — mute it or fold proxy-dead state into it. |
| 3 | **Dark-theme danger text misses WCAG AA.** `colorStatusDangerForeground1` = cranberry `tint30` `#dc626d`; on the table surface `colorNeutralBackground1` `#292929` ([ProxyTable.tsx:116](../../src/renderer/src/config/ProxyTable.tsx#L116)) that is **4.16:1** (< 4.5:1 normal text). Its siblings pass — success `#54b054` = 5.3:1, warning `#faa06b` = 7.1:1 — so the **error** state is the lone failure. Used for "Auth failed"/"Timed out" ([:689](../../src/renderer/src/config/ProxyTable.tsx#L689)), invalid-proxy input text ([:820](../../src/renderer/src/config/ProxyTable.tsx#L820)), and the Test "✗ invalid format" rows. Light danger (`shade10` `#b10e1c`) clears AA (7.1:1). Evidence: [fail-03](../ux-screens/fail-03-proxy-status-table.png), [fail-07](../ux-screens/fail-07-import-malformed-test.png), [fail-07b](../ux-screens/fail-07b-table-invalid-proxies.png). | Color / contrast | major | S | high | On dark, raise danger text one step (e.g. `tint40` `#e9959c` ≈ 5.2:1) or render danger states as a filled tinted badge with `colorNeutralForegroundOnBrand`. Re-test against the row surface, not just `bg1`. |
| 4 | **IP/geo badge hard-capped at 110px even with empty space.** `ipBtn maxWidth: 110px` while the URL `Input` is `flex:1` and absorbs all slack, so even at **1×1 / full-window** the proxy exit geo truncates to "203.0.113.7 · …" beside a URL bar with hundreds of px to spare — and the exit IP/geo is the core datum for this audience. Evidence: [happy-16-grid-1x1](../ux-screens/happy-16-grid-1x1.png), [happy-09b](../ux-screens/happy-09b-cell-chrome-verified-closeup.png); [CellChrome.tsx:70](../../src/renderer/src/CellChrome.tsx#L70), [CellChrome.tsx:79-90](../../src/renderer/src/CellChrome.tsx#L79-L90). | Spacing / hierarchy | minor | S | high | Let the IP badge flex with a higher responsive max and make the URL yield first; staged truncation (keep IP, then city, then region). |
| 5 | **Toolbar action run has no grouping; window controls blend into it.** Eight functional controls (mirror, mobile, desktop, viewport, location, verify, reload, settings) sit in one flat row at `gap:2px` with **no dividers between semantic groups**, then a single 1px divider before **46px-wide** caption buttons sharing the same `subtle` styling. The width jump (small icon buttons → 46px caption) + shared look make app actions and OS window controls read as one continuous strip. Evidence: [toolbar-cluster-dark](../_crops/toolbar-cluster-dark.png), [toolbar-cluster-light](../_crops/toolbar-cluster-light.png); [AppShell.tsx:191-197](../../src/renderer/src/shell/AppShell.tsx#L191-L197), [AppShell.tsx:207-235](../../src/renderer/src/shell/AppShell.tsx#L207-L235), [AppShell.tsx:632-686](../../src/renderer/src/shell/AppShell.tsx#L632-L686). | Spacing / hierarchy / states | minor | M | med | Group with token-spaced dividers (modes ∣ emulation ∣ bulk ∣ settings) and separate the caption group more strongly (distinct surface or larger gap). |
| 6 | **One glyph, two meanings: `Globe20Regular` is both Location and Proxies.** The emulation "Location" button ([AppShell.tsx:390](../../src/renderer/src/shell/AppShell.tsx#L390)) and the row-2 "Proxies" button ([AppShell.tsx:740](../../src/renderer/src/shell/AppShell.tsx#L740)) use the identical globe icon for unrelated concepts (geo spoofing vs proxy list). Evidence: [toolbar-cluster-dark](../_crops/toolbar-cluster-dark.png), [happy-03](../ux-screens/happy-03-proxies-popover.png). | Iconography | minor | S | high | Give Proxies a distinct icon (server / plug / shield) and reserve the globe for geo/location. |
| 7 | **Two reload glyphs for the same action.** Cell chrome reload = `ArrowClockwise16Regular` (single arrow, [CellChrome.tsx:198](../../src/renderer/src/CellChrome.tsx#L198)); toolbar "Reload all" = `ArrowSync20Regular` (double-arrow sync, [AppShell.tsx:666](../../src/renderer/src/shell/AppShell.tsx#L666)). Same concept, different icon. Evidence: [happy-09b](../ux-screens/happy-09b-cell-chrome-verified-closeup.png) vs [toolbar-cluster-dark](../_crops/toolbar-cluster-dark.png). | Iconography | polish | S | high | Standardize on one reload glyph across chrome and toolbar. |
| 8 | **Destructive "Confirm Close" styled as primary brand, not danger.** Both the toolbar button and menu item flip to `appearance="primary"` (brand blue) + a warning triangle when armed, so the destructive second step looks like a normal primary action — counter to Fluent's semantic color language. Evidence: [fail-04b](../ux-screens/fail-04b-close-all-confirm-closeup.png); [ConfigToolbar.tsx:340-344](../../src/renderer/src/config/ConfigToolbar.tsx#L340-L344), [:313](../../src/renderer/src/config/ConfigToolbar.tsx#L313). | Component states / semantic color | minor | S | high | Style the armed state with danger tokens and add the count, e.g. "Confirm Close (12)". |
| 9 | **Mirror leader/follower pills overlap the chrome controls and use orphan 9px type.** `mirrorBadge` is `top:6px; left:6px; z-index:11`, sitting directly over the chrome strip's Back/Forward/reload; "LEADER"/"Lead" are **9px** — below Fluent's smallest `fontSizeBase100` (10px). The same orphan 9px recurs in `labelText` and `errorBadge`. Evidence: [happy-12b](../ux-screens/happy-12b-mirror-rings-closeup.png); [CellTile.tsx:77-107](../../src/renderer/src/cells/CellTile.tsx#L77-L107), [CellTile.tsx:176-206](../../src/renderer/src/cells/CellTile.tsx#L176-L206). Interaction (does the pill block the back button?) is *needs-live-verification*. | Typography / hierarchy | minor | S/M | high (visual) | Reserve a badge lane that doesn't overlap the strip (or right-align the leader control) and use `fontSizeBase100/200`. |
| 10 | **Grid-preset rows collide the description into the right tag.** `presetBtn` is `justify:space-between`, so a long row ("…focused testing" + "1×1") leaves no gap → renders "focused testing1×1"; shorter rows look fine, making the defect inconsistent. Evidence: [happy-04-grid-popover](../ux-screens/happy-04-grid-popover.png); [AppShell.tsx:718-730](../../src/renderer/src/shell/AppShell.tsx#L718-L730). | Spacing / popovers | polish | S | high | Two-column layout or a min token gap; drop the redundant dimension tag where the label already begins with it. |
| 11 | **Redundant launch iconography in the empty cell.** The empty slot stacks an `Add24Regular` "+" tile directly above a `Rocket20Regular` + "Launch" — two different icons for the same act, vertically adjacent. Evidence: [happy-02b-empty-cell](../ux-screens/happy-02b-empty-cell-closeup.png); [CellTile.tsx:294-298](../../src/renderer/src/cells/CellTile.tsx#L294-L298). | Iconography | polish | S | med | Keep one (the + tile, or rocket+label), not both. |

---

## Source pass — token usage

Most renderer `makeStyles` color/border/shadow/type uses Fluent `tokens.*` correctly, and the brand is
a single identity: [theme.ts](../../src/renderer/src/theme/theme.ts) defines a blue communication ramp
(`#0F6CBD…`), and the logo accent, primary buttons, radios, tab indicator, focus rings, hover-sync ring,
and mirror-leader ring all derive from it — **no split-brand defect** (see cull). The exceptions:

### Hardcoded colors (ranked above spacing — these bypass the theme and break in one mode)

| source | value | status |
|---|---|---|
| [AppShell.tsx:234](../../src/renderer/src/shell/AppShell.tsx#L234) | `#c42b1c` bg, `#ffffff` text (caption-close hover) | **Bypasses tokens.** White-on-red is ~5.7:1 so it reads, but it won't track theme or high-contrast and is the only hardcoded color in the rendered toolbar. Replace with danger tokens. |
| [cellStatus.ts:43-49](../../src/renderer/src/lib/cellStatus.ts#L43-L49) | `STATUS_COLOR` `#22c55e/#f59e0b/#dc2626/#3b82f6` | **Dead parallel palette.** Only [cellStatus.test.ts](../../src/test/renderer/lib/cellStatus.test.ts) references it; `STATUS_TOKEN` drives the actual dot + table. These literals also *differ* from the Fluent tokens that render (e.g. `#22c55e` vs `#54b054`), so reusing them would visibly drift and fail in one theme. Delete or derive from `tokens.*`. |
| [cellStatus.ts:52-54](../../src/renderer/src/lib/cellStatus.ts#L52-L54) | `STATUS_BG = 'bg-destructive/[0.04]'` | A **Tailwind utility-class string in a Griffel/Fluent app with no Tailwind** — dead. Remove. |
| [index.css:13-22](../../src/renderer/src/index.css#L13-L22) | `#141414`, `#f5f5f5`, scrollbar `rgba(…)` | Outside the `FluentProvider` scope, paired to `data-theme` — acceptable as a *documented* global exception, but still not a token source. |
| [theme.ts:18-35](../../src/renderer/src/theme/theme.ts#L18-L35) | brand ramp hex | **Not drift** — these *create* the brand tokens. Leave. |

### Type / spacing one-offs (lower priority; mostly adapt fine but drift from the ramp)

- **Orphan 9px font** ×4: `leaderPill`, `leadButton`, `labelText`, `errorBadge` ([CellTile.tsx:88,97,177,199](../../src/renderer/src/cells/CellTile.tsx#L88)) — below `fontSizeBase100`.
- **11px font**: URL input ([CellChrome.tsx:246](../../src/renderer/src/CellChrome.tsx#L246)) and the import/result monospace text — off the type ramp.
- **13px logo** + `letterSpacing:-0.01em` ([AppShell.tsx:153-154](../../src/renderer/src/shell/AppShell.tsx#L153-L154)).
- **Fixed px** in the toolbar/strip/cell: `actions gap 2px`, `rowTwo/statusRow 6px`, `captionBtn 46px`, `spin 64px`, `urlInput minWidth 160px`, popovers `240/340/320px`, `divider 16px` ([AppShell.tsx:140-259](../../src/renderer/src/shell/AppShell.tsx#L140-L259)); `chrome gap 2px / pad 4px`, `ipBtn 110px max / 22px h`, `statusDot 8px`, icon `16px` ([CellChrome.tsx:52-117](../../src/renderer/src/CellChrome.tsx#L52-L117)); `addCircle 44px`, badge offsets `6px` ([CellTile.tsx:138-205](../../src/renderer/src/cells/CellTile.tsx#L138-L205)).
- **Structural geometry** in [constants](../../src/shared/constants.ts) (`CHROME_HEIGHT`, `CELL_CHROME_HEIGHT`, …) is intentional — it must match native `WebContentsView` bounds. Keep centralized; not a finding.

---

## Red-team cull — considered, dropped

- **Blank cell bodies** — out of scope (documented `WebContentsView` capture limitation).
- **Split-brand (gold vs blue)** — *initially suspected* from the warm cast of the inactive "Auto"/"Location" labels in the toolbar crop, **dropped after reading source**: [theme.ts](../../src/renderer/src/theme/theme.ts) brand is blue, `logoAccent = colorBrandForeground1`, and Viewport/Location turn `appearance="primary"` (blue) when active. The warm cast is `subtle`-button neutral text, not a second accent. No defect.
- **Mirror leader-vs-follower indistinguishable** — dropped: solid-brand vs dashed-neutral ring + LEADER/Lead labels read clearly ([happy-12b](../ux-screens/happy-12b-mirror-rings-closeup.png)). The real issue is overlap + micro-type (finding 9), not the distinction.
- **"App is too dense"** — dropped; audience is technical, the 32px table rows stay legible with stable rhythm ([happy-15b](../ux-screens/happy-15b-slot-table-closeup.png)). Density was only flagged where it blocks state distinction (finding 1).
- **Light-theme blanket contrast failure** — dropped; light success/danger/warning/brand all clear 4.5:1 by token math. Only **dark danger** is marginal (finding 3).
- **Popovers/menus/dialogs use different visual languages** — dropped; all consistent Fluent surfaces ([happy-04/05/07/08/10b/11b/14](../ux-screens/)). Issues found are local (grid-row gap, Confirm-Close color), not systemic.
- **Focus rings absent** — dropped as a *finding*; source has `:focus-visible` handling (`colorStrokeFocus2`) on custom buttons and Fluent components ship their own. Static shots can't confirm — logged as a coverage gap (*needs-live-verification*).
- **No-results table has no in-body "no matches" message** — dropped from the UI pass as UX/recovery feedback; the header's "0 of 12 slots" + "clear" carries the state ([edge-05](../ux-screens/edge-05-table-no-results.png)). Not a visual-system inconsistency.
- **Three blue rings overload** (hover-sync == mirror-leader == focus, all `colorBrandStroke1`) — considered: a hovered cell during mirror mode could show ambiguous blue rings ([hover-06](../ux-screens/hover-06-row-to-cell-glow.png)). Dropped to a note, not ranked — contexts differ and consistent token use is otherwise correct; only the rare hover-during-mirror overlap is ambiguous (*needs-live-verification*).
- **"no proxy needed" link-styled label** in the StarterDialog ([onboarding-01b](../ux-screens/onboarding-01b-starter-cards-closeup.png)) reads as a clickable link but isn't — considered, dropped as borderline UX, not a visual-system defect.
