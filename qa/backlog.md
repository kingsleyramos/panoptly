# Panoptly — consolidated QA backlog (triage)

Single deduped backlog merged from every findings doc in `qa/`. **Triage only — nothing here is
fixed.** Rank order is **severity, then effort** (smaller effort first within a tier).

## Sources merged

| Source | File | What it covers |
|---|---|---|
| **UX** | [ux-findings.md](ux-findings.md) | 28 issues already deduped from 5 UX passes (`ux-findings-pass1..5`); agreement scored N/5 |
| **UI** | [ui-passes/](ui-passes/) (`ui-pass-claude-1..4`, `ui-pass-codex-1`) | 5 visual/Fluent-token passes — **never consolidated** (no `qa/ui-findings.md` exists; deduped here for the first time, agreement scored N/5) |
| **Perf** | [perf-findings.md](perf-findings.md) | memory/leak + throttle (`perf.spec.ts`) |
| **Resilience** | [perf-findings.md](perf-findings.md) → Resilience section | fault-injection (`resilience.spec.ts`) |
| **Security** | [security-findings.md](security-findings.md) | session isolation, credential safety, Electron audit, outbound/privacy |
| **A11y** | [a11y-findings.md](a11y-findings.md) | axe-core WCAG 2.1 AA |
| **Discrepancy** | [coverage-map.md](coverage-map.md) → Disc. 2 | QA-2.2.2 auto-restore live-vs-parked |

> **Note on the UI source.** The prompt named `qa/ui-findings.md`; that file does not exist. The
> UI work lives as five **raw, un-consolidated** passes under [ui-passes/](ui-passes/). I deduped
> them here. The UX doc was already consolidated, so its 28 rows are carried in as-is.

## Severity rubric (cross-scale normalization)

The sources use three different severity vocabularies. Normalized to one ladder:

- **High** — data loss · credential exposure · resource leak · undetected-dead-state · a11y-critical. *(= perf/resilience/security "high", axe "critical".)*
- **Major** — real friction / error-risk / correctness gap, not a dead end. *(= UX/UI "major", axe "serious", and trust/correctness items the sources rated "medium" — renderer-side secret, silent save, dead-page-shows-live.)*
- **Minor** — smaller friction or defense-in-depth hardening. *(= UX/UI "minor", plus hardening items rated "medium": CSP, permission handler, throttle, reflow.)*
- **Polish** — cosmetic / consistency. *(= UX/UI "polish".)*

Effort **S/M/L**, confidence **H/M/L**. The **Source** column keeps each item's original severity in
parentheses where it differs from the normalized tier, so provenance is auditable. Cross-source merges
and disagreements are called out in **Flags** after the table.

## Counts

54 deduped issues: **5 High · 18 Major · 23 Minor · 8 Polish**. (No blocker found by any pass; session
isolation, outbound/privacy, and Electron runtime-isolation passes were **clean** — see *Verified clean*.)

---

## Backlog (ranked: severity ▸ effort)

| # | Finding | Source | Area | Sev | Eff | Conf | Proposed fix |
|---|---------|--------|------|-----|-----|------|--------------|
| 1 | **Form controls lack programmatic labels** — launch-bar grid SpinButton (+ URL/proxy/import inputs) have no accessible name; axe `label` critical, 14 occ across 7 states. | a11y (critical); ux #10 (2/5) | A11y | High | S | H | Add `aria-label`/Fluent `Field` to the SpinButton, launch/starter URL, quick-proxy & import textareas, per-row proxy/URL. |
| 2 | **Malformed session restore destroys the working grid (data loss).** `restoreSessionFile()` calls `destroyAllActive()` + clears parked/creds *before* dereferencing `layout.columnWeights`; a `{version:1, layout:null}` file wipes live cells then throws — no undo. | resilience (high) | Resilience / data | High | M | H | Validate + clone the file (version, layout, cells) *before* mutating live state; also wrap `loadSession()` `JSON.parse` (idx 1138) in try/catch. |
| 3 | **Proxy password persisted in cleartext at rest** — `buildSessionFile()` embeds `proxy.password`/`proxy.raw`; written both to the Save-Session `.json` and to the Workspaces `localStorage` snapshot. | security/cred (high ×2) | Security / secrets | High | M | H | Persist `host:port` + a reference; store the secret via OS keychain (`safeStorage`) or omit it — apply to both the session file and the workspace snapshot. |
| 4 | **Per-launch session leak → unbounded main RSS.** Each non-reuse launch mints `cell-<slot>-<ts>` (idx 1725-27); `CELL_CLOSE` (idx 2031-41) never disposes it. +18%/20 launch⇄close cycles (2.3 MB/cyc); rapid-action spam reaches +41.6%. Park/remount reuses the partition and leaks ~0. | perf (high ×2) | Perf / memory | High | M | H | Dispose the cell's session on `CELL_CLOSE` (or reuse the partition as the park path does). |
| 5 | **Renderer crash is undetected** — after a forced cell-renderer crash the cell still reports `status='live'`; no `render-process-gone`/`unresponsive` listener exists, so a dead cell looks healthy with no relaunch. | resilience (high) | Resilience / observ. | High | M | H | Add render-process-gone/unresponsive listeners → set a `crashed` status + error overlay + inline relaunch. |
| 6 | **Failed-proxy cell shows no reason and no recovery; auth-fail vs timeout are pixel-identical.** `ipLabel` is computed then suppressed (`{!isDead && …}`); only a red shield shows, reason is hover-only, no inline retry. | ux #2 (5/5); ui 5/5 | Status / cell chrome | Major | S | H | Render the short label (`Auth 407`/`Timeout`/`DNS`) beside the shield with distinct glyphs; add inline "Relaunch/Retry" on failed chrome + table rows. |
| 7 | **Two "launch all" controls, near-identical names, different data sources** — bar "Launch" (URL bar) vs config "Launch/Navigate All" (table); both primary-blue at once; wrong click overwrites per-row edits. | ux #1 (5/5) | Consistency / a11y | Major | S | H | Scope names/roles/aria-labels; only one primary at a time; hide bar Launch while Advanced is open. |
| 8 | **Dark-theme danger text fails WCAG AA** — `colorStatusDangerForeground1` `#dc626d` on row `#292929` = **4.16:1** (< 4.5). Hits red table statuses + invalid-proxy text; success/warning pass. | ui 4/5 (C1/C2/C3/C4) | Color / contrast | Major | S | H | Higher-contrast danger fg on dark (e.g. tint40 ≈5.2:1) or render danger as a filled tinted badge. **See Flag A (axe disagreement).** |
| 9 | **Failed Save fails silently** — `saveSession()` awaits `writeFile` with no try/catch / `showErrorBox`; on disk-full/read-only the invoke rejects and the user sees nothing. In-memory grid not mutated (no data loss). | resilience (med) | Resilience / data-trust | Major | S | H | Wrap the write in try/catch + surface an error dialog. |
| 10 | **Per-cell status DOT is a bare `<div aria-label>` with no role** — `aria-prohibited-attr` serious, 54 occ (status dots multiply across the table). | a11y (serious) | A11y | Major | S | H | Give the dot `role="img"` (or visually-hidden text). Same element as #16 — fix once with shape+text. |
| 11 | **Focusable Fluent `<i>` icons inside an `aria-hidden` container** — `aria-hidden-focus` serious, 8 occ (config panel / dense table). | a11y (serious) | A11y | Major | S | H | **ROOT CAUSE (located): these are Tabster focus-management dummy inputs** (`<i tabindex="0" role="none" aria-hidden="true">`) injected by Fluent v9's focus zones in menus/popovers/dialogs — NOT our icons. Confirmed on the latest Fluent (`@fluentui/react-components@9.74.1` / `tabster@8.8.0`). They are `aria-hidden` (never announced) and Tabster intercepts focus on them (never reachable by Tab), so practical a11y impact is nil. The backlog's `tabindex="-1"` "fix" would **break keyboard focus trapping** — do NOT apply. **Deferred** as a known third-party (Tabster) axe false-positive; real fix belongs to a future Fluent/Tabster release. The genuinely-fixable a11y findings from the same run (`label` on grid spinbuttons; `aria-prohibited-attr` on status indicators) were fixed in `fix/a11y-hidden-focus`. |
| 12 | **Slot numbering inconsistent** — table `#`/import are 0-based ("slot 0") but cell aria-names + mirror tooltip are 1-based ("cell 1"); cross-referencing maps to the wrong cell. | ux #11 (1/5) | Consistency / SR | Major | S | M | Pick one convention end-to-end (table, import, aria-names, mirror tooltip). Lone but code-certain. |
| 13 | **Auto-restore relaunches cells LIVE, but docs/help promise "parked/dormant — nothing auto-loads or burns proxy bandwidth."** Copy disclaims the exact harm that occurs. | coverage-map 2.2.2; ux #12 (1/5) | Behavior / docs | Major | S (copy) / M (code) | H | Product decision on live-vs-parked; at minimum fix the InfoLabel copy. **See Flag C — do NOT "fix" the `test.fail()`.** |
| 14 | **Status conflates browser-load with proxy-health** — green "live" dot persists on a red dead-proxy cell; top counts read "12 ok" while rows are failed/format-valid. | ux #3 (3/5); ui (C2/C4) | Status system | Major | M | H | Mute/neutralize the browser dot when `isDead`; keep browser-live vs proxy-verified separate; rename counts; add a proxy-health summary. |
| 15 | **Edited-but-invalid proxy keeps stale "Verified · IP" status** — a bad set reads as vetted; "invalid" and "verified" show at once. | ux #6 (3/5) | Visibility / err-prev | Major | M | H | Clear stale verification when the field no longer parses/diverges; show "Invalid format"/"Edited — not launched"; invalid-count before Launch. Sev disagreement (P3 minor). |
| 16 | **Cell-strip browser status is color-only** — one 8px dot, no shape/text; green-live vs red-error indistinguishable (only `loading` adds a pulse). | ui 5/5 | Status / a11y | Major | M | H | Shape/icon per state (check / spinner / octagon / hollow) + color + a text token where width allows. Pairs with #10. |
| 17 | **Per-cell reload/relaunch is a split control with no visible affordance** — no caret; hard-reload/clear-cookies/relaunch only on right-click; keyboard path unclear. | ux #4 (3/5) | Discoverability / a11y | Major | M | H | Real Fluent `SplitButton` (chevron + `aria-haspopup`); keep right-click; wire/document keyboard open. |
| 18 | **Two "Proxies" surfaces share one name, differ in power** — bar popover is a bare textarea; pool Save/Load/Import/Export/**Test** are Advanced-only. | ux #5 (3/5) | Consistency / flex | Major | M | H | Reuse pool/Test in the popover (or add Load/Save + "Open in Advanced"); scope the names. |
| 19 | **First-run starter sidelines the proxy tester / makes non-proxied launch too easy** — proxy-less hero card is dominant; the proxy on-ramp is the subtlest "Advanced" card. | ux #7 (3/5) | Onboarding / err-prev | Major | M | M | Add a proxy on-ramp to the primary path or warn on Launch when no proxies are set. Sev disagreement (P1 minor); contested (P5 dropped). |
| 20 | **Renderer receives the raw proxy password over IPC** — `getGridState`/`GRID_STATE_UPDATE` push the full `ProxyConfig` (incl. `password`/`raw`) into the renderer, widening the trust boundary. | security/cred (med) | Security / boundary | Major | M | H | Send `host:port` + label to the renderer; keep username/password/raw main-only. |
| 21 | **Navigating a live cell to a dead URL leaves it showing healthy (`live`)** — the `did-fail-load` 'dead' path doesn't fire for client-side nav failures (ERR_ABORTED -3 intentionally ignored); user sees the stale prior page. | resilience (med) | Resilience / observ. | Major | M | M | Surface client-side nav load failures distinctly from the intentionally-ignored aborts. |
| 22 | **Three persistence concepts undistinguished** — Proxy Pools (localStorage/proxies), Workspaces (localStorage/layout), Save Session (JSON file); user picks the wrong one. | ux #13 (1/5) | Consistency | Major | M | M | Name/scope each distinctly in-UI; cross-reference in Help; surface Pools outside Advanced. Lone. |
| 23 | **Throttle / bulk-audio controls buried from the 20–30-cell workflow** — Mute All is Advanced-only, Throttle-inactive is View-menu-only; no always-visible bulk cluster. | ux #9 (2/5) | Power workflow | Major | M | H | Add a compact always-visible bulk cluster near CPU/RAM. Cross-link #45 (throttle is also ineffective). |
| 24 | **Filtered-to-zero table shows a blank body, no empty-state** — only "0 of N slots" in the toolbar; reads as broken. | ux #14 (3/5) | Recovery / visibility | Minor | S | H | Render a centered "No slots match — Clear filters" row when `rows.length===0 && totalSlots>0`. Contested (P5 dropped). |
| 25 | **Batch/grid shortcuts not surfaced on their controls** — grid-popover presets omit Ctrl+1/2/3/6; Verify/Reload-all/Hard-Reload-All tooltips omit keys. | ux #15 (3/5) | Flexibility / consistency | Minor | S | M | Add `secondaryContent`/tooltip shortcut suffixes; mirror the menu hints onto popover presets. needs-live-verification. |
| 26 | **Confirm-Close armed state is brand-blue, not danger, and shows no count** — destructive second click looks like a normal primary. | ux #19 (2/5); ui 4/5 | Semantic color / states | Minor | S | H | Danger tokens for the armed state + count ("Confirm Close (12)"). Sev disagreement (P2 polish). |
| 27 | **No one-click per-cell re-verify (without relaunch)** — chrome/overflow lack a Verify item; docs claim a chrome ✓ that doesn't exist. | ux #17 (2/5); ui (C4) | Flexibility / docs | Minor | S | H | Add "Re-verify proxy" to the cell overflow; fix the docs. |
| 28 | **Parked "Destroy" is single-click destructive (no confirm/undo) + raw partition-ID noise**, and lighter-weight than Remount — yet parked cells are the vetted ones. | ux #18 (2/5); ui (C3 #12) | Err-prev / control | Minor | S | M | Confirm or undo-toast on parked Destroy; label it; shorten partition IDs. needs-live-verification. |
| 29 | **Active filter pills drop the column name** — show only the value ("verified"), so you can't tell which column the filter targets. | ux #23 (1/5) | Recognition | Minor | S | H | Prefix the field on active pills ("Status: verified"). Lone. |
| 30 | **Table adds ~60 non-action tab stops** — `tabIndex={0}` on every Proxy/Browser status label at 30 slots, before inputs/actions. | ux #24 (1/5) | A11y / minimalist | Minor | S | M | Expose status to AT without a tab stop (row details / `aria-describedby`). Lone; needs-live-verification. |
| 31 | **StarterDialog secondary on-ramps under-afford** — "A list of URLs"/"Advanced" cards expose no chevron; "Start blank" is plain text. | ux #25 (1/5) | Recognition / affordance | Minor | S | M | Give each card a visible affordance; render "Start blank" as a button. Lone; cross-link #54 (inverse). |
| 32 | **IP/geo badge hard-capped at 110px, truncates even with spare strip width** — the headline proxy datum clips while the URL input grows. | ux #8 (2/5); ui 5/5 | Spacing / hierarchy | Minor | S | H | Flex the badge to `min(40%, 320px)`; truncate the URL first; staged geo truncation (IP→city→country). Sev disagreement (UX P2 major; UX P3/P5 dropped — IP still shows). |
| 33 | **Hardcoded colors bypass tokens + dead `STATUS_COLOR`/`STATUS_BG` parallel palette** — window-close hover `#c42b1c`; unused `#22c55e/...` literals; a Tailwind class string in a Tailwind-free app. | ui 5/5 (source) | Source / color | Minor | S | H | Replace close-hover with danger tokens; delete/derive `STATUS_COLOR`; remove the `STATUS_BG` Tailwind string. |
| 34 | **"No proxy" em-dash placeholder uses the lowest-contrast neutral** (`colorNeutralForeground4`) — the "no proxy configured" signal is nearly invisible. | ui (C2 #12) | Color / hierarchy | Minor | S | M | Use `colorNeutralForeground3` to match other secondary strip text. needs-live-verification. |
| 35 | **Muted-cell chrome tint is imperceptible** — `Background3Hover` vs `Background3` are adjacent neutral steps; only the mute icon signals muted. | ui (C2 #9) | Component states | Minor | S | M | Drop the tint (rely on the working icon) or use a perceptibly different surface. needs-live-verification. |
| 36 | **One glyph, two meanings** — `Globe20Regular` is both the emulation "Location" and the row-2 "Proxies" button. | ui (C4 #6) | Iconography | Minor | S | H | Distinct icon for Proxies (server/plug/shield); reserve the globe for geo. |
| 37 | **Settings shortcut Ctrl+, is dead** — accelerator is `'CmdOrCtrl+'` (comma dropped); shown in the Edit menu + gear tooltip but never registers. | ux #22 (1/5) | Consistency / code | Minor | S | H | Fix to `'CmdOrCtrl+,'`. Lone; code-certain. |
| 38 | **No permission request handler for cell content** — cells load untrusted pages but geolocation/camera/mic/notifications fall back to Electron defaults. | security/electron (med) | Security / hardening | Minor | S | H | Register `setPermissionRequestHandler`/`Check` on cell sessions denying sensitive permissions by default. |
| 39 | **Right-side action-cluster icons are unlabeled, low-contrast, ungrouped** — same-weight glyphs at `gap:2px`, no dividers, no clear active state; caption buttons blend in. | ux #20 (2/5); ui 5/5 | Iconography / spacing | Minor | M | M | Group with dividers (modes∣emulation∣bulk∣settings∣window), raise contrast, persistent active tint/label; capture hover/focus/active close-ups. needs-live-verification. |
| 40 | **Resize/reorder affordances are pointer-only with weak names** — panel divider is a mouse-only `div`; table column resize/reorder use pointer + `title`. No keyboard semantics. | ux #21 (2/5) | A11y / flexibility | Minor | M | H | `role="separator"` + `aria-orientation`/`aria-label` + keyboard arrow resize; expose column move/reset in a menu. |
| 41 | **Two parallel cell-count models with no visible link** — bar "Tabs" spinner vs grid "R×C" popover. | ux #26 (1/5) | Consistency | Minor | M | M | Tie them visually ("Tabs 6 = 2×3") or fold Tabs into the grid popover. Lone; needs-live-verification. |
| 42 | **Brand blue is semantically overloaded** — hover/selection ring == mirror-leader ring (both `colorBrandStroke1`); idle dot is also brand. Hovering during mirror paints a leader-looking ring on a non-leader. | ui (C2 #5 / C3 #8) | Hierarchy / color | Minor | M | M | Leader = solid brand; transient hover/selection = neutral/low-emphasis; move the idle dot off the brand token. needs-live-verification. |
| 43 | **All three cell overlays share one `top:6px` lane** — mirror badge (left), error badge (center), muted/label (right) can collide over the strip; `mirrorBadge` lacks `pointerEvents:none`. | ui (C2 #7) | Spacing / alignment | Minor | M | M | Dedicated overlay row, or explicit non-overlapping left/center/right zones. needs-live-verification. |
| 44 | **No Content-Security-Policy** on the `file://` renderer (no meta CSP, no `onHeadersReceived`). Blast radius limited by contextIsolation+sandbox, but it's missing defense-in-depth. | security/electron (med) | Security / hardening | Minor | M | H | Add a restrictive CSP (e.g. `default-src 'self'`). |
| 45 | **Throttle-inactive does not measurably lower CPU/GPU** — throttle on vs off changed GPU+renderer CPU by only −1% over 6 animating cells; `setFrameRate`/`backgroundThrottling` appears ineffective on visible WebContentsViews. | perf (med) | Perf | Minor | M | M | Verify the frame-rate cap actually applies to visible (non-occluded) cells. Measurement caveat. Cross-link #23. |
| 46 | **Reflow at narrow/scaled widths unverified** — all captures are 1600×1000; many fixed-px toolbar/strip/table decisions. Not an observed break. | ui (C1 #10) | Reflow | Minor | M | M | Add 1280/1024/scaled-DPI captures; centralize toolbar constants; add toolbar overflow. needs-live-verification. |
| 47 | **Grid-preset rows collide the description into the size tag** — "focused testing1×1" with no min-gap on the longest rows. | ux #27 (3/5); ui 5/5 | Spacing / popover | Polish | S | H | `space-between` + min gap (or two-column), or drop the redundant dimension tag. |
| 48 | **View-menu checked vs unchecked items don't share a check gutter** — labels misalign ("Proxy Labels" sits left of "✓ Cell Browser Bars"). | ux #28 (1/5) | Consistency / aesthetic | Polish | S | L | Reserve the check gutter for all toggle items. Lone; needs-live-verification. |
| 49 | **Two reload glyphs for the same action** — cell `ArrowClockwise16` vs toolbar `ArrowSync20`. | ui (C4 #7) | Iconography | Polish | S | H | Standardize one reload glyph across chrome and toolbar. |
| 50 | **Redundant launch iconography in the empty cell** — an `Add24` "+" tile stacked directly above a `Rocket20` + "Launch". | ui (C4 #11) | Iconography | Polish | S | M | Keep one (the + tile or rocket+label), not both. |
| 51 | **Menu icon usage is inconsistent** — Workspaces has a folder icon, Export (same altitude) none; cell menus have none, the Advanced "Actions" menu icons every item. | ui (C3 #11) | Iconography / consistency | Polish | S | M | Pick one rule per menu family; at minimum match the two File submenus. |
| 52 | **StarterDialog "no proxy needed" annotation reads as a clickable link but isn't** — brand-blue right-aligned text that does nothing. | ui (C2) | Hierarchy | Polish | S | M | Neutral secondary color / caption / badge so only interactive elements carry brand blue. Cross-link #31. |
| 53 | **Orphan type sizes off the Fluent ramp** — 9px (mirror pills, label, error badge), 11px (URL input, import monospace), 13px (logo); 9px is below `fontSizeBase100` (10px). | ui (C3 #10 / C4 #9 / X1 #8) | Typography | Polish | M | H | Snap to `fontSizeBase100/200`; reserve raw px for physical hit targets + cross-process geometry. |
| 54 | **Mirror LEADER/Lead pill overlaps Back/Forward + 9px type** — at `top:6 left:6 z-11` over the strip's left controls; no `pointerEvents:none`, so it may intercept nav clicks. | ux #16 (3/5); ui 5/5 | Mirror / alignment | Polish | M | H (visual) / M (interaction) | Move the pill clear of the button row (right-align / below strip); Fluent `Badge` at `fontSizeBase100`; verify hit targets. |

---

## Cross-source flags (read before prioritizing)

- **Flag A — axe vs. manual contrast disagree (#8).** The a11y/axe pass reports **color-contrast CLEAN**;
  three UI passes **measured** dark danger text at **4.16:1 (fails AA-normal)** by sampling the real row
  surface, not token-vs-`bg1` math. The disagreement is the *surface* axe checked. Resolve by re-measuring
  danger text against the actual alternating-row token before deciding.
- **Flag B — throttle is two separate defects.** #23 (UX: the bulk/throttle controls are buried) and
  #45 (perf: throttle doesn't measurably lower CPU) are the *same feature, different problems* — surfacing
  the control (#23) does nothing if the mechanism (#45) is ineffective. Schedule together.
- **Flag C — auto-restore is a known, tracked regression (#13).** `auto-restore.spec.ts`'s parked/dormant
  test is deliberately `test.fail()` and asserts the **documented** behavior. **Do not "fix" the test to
  match the live behavior** — #13 needs a product decision (live vs parked), and the copy contradiction is
  the distinct, fixable-now half.
- **Status/health cluster (#5, #14, #16, #21).** Four independent "a dead/crashed cell still looks healthy"
  defects via different mechanisms (renderer crash, proxy-dead-but-dot-green, color-only dot, page-load-fail).
  Worth a single design pass on "what does an unhealthy cell look like."
- **Secrets cluster (#3, #20).** Same `ProxyConfig`-wide exposure, two boundaries (at-rest #3, IPC #20);
  a single "strip creds from the renderer/persistence payload" change addresses both.

## Verified clean (no backlog items)

- **Session isolation** (`session-isolation.spec.ts`): per-cell cookies/localStorage/cache isolated, incl.
  same-proxy and relaunch-residue — 0 leaks. (A leak here would be a blocker — the product's core promise.)
- **Outbound / privacy** (`outbound-traffic.spec.ts`): no call-home; only configured loopback destinations;
  no analytics/telemetry/crash/update SDKs.
- **Electron runtime isolation** (`electron-security.spec.ts`): contextIsolation/sandbox on, nodeIntegration
  off, webSecurity on; cell Node/IPC unreachable; `window.open`/navigation contained. (Remaining gaps are
  hardening → #38, #44.)
- **Sustained / staggered / close-all memory**: plateau stable, ~94% reclaimed on close-all, no orphan
  processes — the only memory defect is the per-launch session leak (#4).

## Out of scope (not product defects)

- **Capture gaps** flagged by the UI/UX passes (Settings ▸ Verification tab, status-dot matrix, light-theme
  failure chrome, open pickers, scaled-width shots, hover/focus/active close-ups) are **QA-process gaps**,
  not app defects — capture them before the next visual pass. Not ranked here.
- **Blank live-cell page bodies**: a `WebContentsView` screenshot limitation, excluded by every pass.

## Fix coverage (final verification)

Every numbered finding (1–54) is addressed or consciously deferred — no silent drops.

| Disposition | Items |
|-------------|-------|
| **Fixed — cluster B** `fix/cell-health` | #6, #15, #14, #16, #5, #21 |
| **Fixed — cluster C** `fix/ia-consistency` | #12, #7, #41 |
| **Fixed — cluster D** `fix/onboarding-discoverability` · `fix/a11y-keyboard` · `feat/bulk-throttle` | #24, #27, #25, #31, #17, #19, #28, #30, #40, #45, #23 |
| **Fixed — cluster E** `fix/visual-polish-2` | #32, #35, #42, #43, #39, #48, #51, #53 |
| **Fixed — cluster F** `fix/contrast-8` · `fix/a11y-hidden-focus` · `fix/csp` | #8, #44; plus the a11y-findings `label` (grid spin controls) + `aria-prohibited-attr` (status indicators role="img") |
| **Fixed earlier (already on `main`)** | #2, #9, #4, #33, #37, #38 |
| **Fixed — sibling PR `fix/a11y`** | #1, #10 |
| **Fixed — sibling PR `fix/ux-polish-pass`** | #26, #29, #34, #36, #47, #49, #50, #52, #54 |
| **Persistence redesign A (signed off — phased build)** | #3, #20 (creds at rest / over IPC), #22, #18 (unify + share) |
| **Deferred — needs product decision** | #13 (auto-restore live-vs-parked; the `test.fail` is left intact by design) |
| **Deferred — manual QA only** | #46 (narrow/scaled-width reflow; no observed break) |
| **Deferred — third-party false-positive** | #11 (axe `aria-hidden-focus` = Tabster focus sentinels; `tabindex=-1` would break focus trapping — see the #11 row) |
