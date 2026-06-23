# Panoptly — Round 2 consolidated backlog

Single deduplicated backlog built **only** from the current state's Round-2 findings:

| Source tag | Document |
|---|---|
| **UX#** | [ux-findings.md](ux-findings.md) (merge of 7 UX passes) |
| **IA#** | [ia-microcopy-findings.md](ia-microcopy-findings.md) (merge of 6 IA/microcopy passes) + trademark scan |
| **UI#** | [ui-findings.md](ui-findings.md) (merge of 6 UI/visual passes) |
| **REG** | [regression-report.md](regression-report.md) (full suite re-run) |
| **NF#** | [new-feature-findings.md](new-feature-findings.md) (new-feature E2E coverage) |
| **PERF R#** | [perf-findings.md](perf-findings.md) (perf & resilience analysis) |
| **SEC S#/H#** | [security-findings.md](security-findings.md) (security/isolation/privacy) |
| **A11Y A#/E#** | [a11y-findings.md](a11y-findings.md) (accessibility analysis) |

**Method.** One row per underlying issue; the same problem raised in several docs is merged and
all sources are cited. Ranked **severity, then effort** (S < M < L). The **Fix vs Decision** column
marks each item as a **🔧 clear fix** (direction is settled — implement it) or a **🟡 product
decision** (needs your call before building — collected in [§ Decisions needed](#decisions-you-need-to-make) below).
Severity floor maps the source scales: UX major / IA·UI·SEC·PERF "high" / A11Y high·major → **Major**;
"medium"/"low" → **Minor**; "polish"/"low-low" → **Polish**. **Blocker** is reserved for
data-safety/correctness items that should gate a release.

---

## Decisions you need to make

These can't be cleanly implemented until you pick a direction. Everything else (the 🔧 rows) is an
unambiguous fix.

| # | Decision | Tied to |
|---|---|---|
| D1 | **Invalid-proxy live cell** (see B1): hard-**block** navigation until a proxy resolves, or allow it but paint an unmistakable "UNPROTECTED · direct IP" danger state? (First, confirm the leak is real — 🔬.) | B1 |
| D2 | **One workspace-persistence model.** Collapse Save Workspace (file) + Workspaces▸Save current as… + Export/Share into a single model: named **Workspaces** (Save/Open/Save As) vs one **Share/Export to file…**. Pick the model; the rename (M-cluster) follows. | M9, M10 |
| D3 | **StarterDialog proxy on-ramp** — should the primary "Same URL across tabs" card expose proxy entry so a proxy-armed user can't launch real-IP traffic before discovering Proxies? Changes the cold-start flow. | M6 |
| D4 | **Dense-grid cell label** — auto-truncate to keep favicon+host legible, or add a **View ▸ Cell label: URL / Exit IP / Both** toggle? | M11 |
| D5 | **Cookie persistence precedence** — General "Fresh session mode" vs Privacy "Clear cookies on every launch": define which wins, or make clear-cookies a sub-option of mode. | N12 |
| D6 | **Cap / auto-park live cells** (new "max N live, rest parked" mode) to bound peak RSS at large grids. New feature, not a fix. | N20 |
| D7 | **Throttle-inactive: keep or drop.** Three runs show no CPU win (this one renderer CPU *rose*). Re-measure idle-box; if still no benefit, drop the per-cell CDP debugger attach. | N18 |
| D8 | **Auto-recover crashed cells / failed page loads** — add one-shot auto-reload (with backoff), or keep recovery manual? | N17, N19 |
| D9 | **Bulk actions in the parked drawer** (Remount all / Destroy all + multi-select) — worth building for 8–30-cell batches? | N24 |
| D10 | **Grid keyboard nav (A11Y E2)** — add a grid landmark + roving tabindex/arrow-nav + "focus cell N"? Largest a11y payoff for keyboard/SR batch operators, but L effort. | P-a11y / E2 |
| D11 | **Contested labels — keep or change:** "Launch / Navigate All" (IA culled as honest dual-behavior) and export preset names "Share-safe / Whole setup / Proxies only" (2 passes praised them). | M2, P-tail |
| D12 | **Light-theme top menu/status bar stays dark** — deliberate fixed brand chrome, or a theming bug to fix? | P6 |
| D13 | **Stale docs** — OK to delete the **CLAUDE.md "Known-failing by design"** section (auto-restore was fixed in #13) and correct the **QA_PLAN 2.2.1 "off by default"** line? Left untouched pending your go-ahead. | DOC1, DOC2 |

---

## Blocker (pending live verification)

| # | Issue | Sources | Effort | Fix/Decision | Notes |
|---|---|---|---|---|---|
| B1 | **Invalid/unparseable proxy → cell still reads "live"** — a green "live" dot beside a red "Invalid format" proxy; possible silent **real-IP leak**, the one thing a proxy tool must never get wrong. | UX#8 | M | 🟡 D1 | 🔬 **Verify the actual network path first** (lone-wolf, one pass). If confirmed: hard-block nav or an unmistakable "UNPROTECTED · direct IP" danger state + toolbar tag. Highest-stakes item in the backlog. |

---

## Major

| # | Issue | Sources | Effort | Fix/Decision | Recommended direction |
|---|---|---|---|---|---|
| M1 | **Per-launch session-object RSS leak (unbounded)** — non-reuse launch mints `cell-<slot>-<Date.now()>`; the `Session` object is never reclaimed (+1.8 MB/launch, never plateaus). **Fails 2 perf tests.** | PERF R1/§1a, REG | M | 🔧 | Reuse a bounded `cell-<slot>` partition + `clearStorageData()` for isolation; cap live sessions at grid size. The single highest-value perf fix (only measured *unbounded* leak). |
| M2 | **Primary Launch vanishes when Advanced opens** — relocates into the panel, renamed "Launch / Navigate All"; destroys the muscle-memory target, creates a hidden mode; the slash label also reads as two verbs. | UX#2, IA#16 | M | 🟡 D11 (label) | Keep an enabled **Launch** in its fixed launch-bar slot in every state; panel button is a secondary duplicate. Label: "Launch all" + tooltip (IA passes split on whether the slash is a defect). |
| M3 | **Unlabeled icon-only top-bar cluster; Mirror has no non-icon entry point** — mirror ▷, device, verify-all ✓, reload-all ↻ jammed beside the OS window buttons; emulation "Auto"/"Location" understate scope. | UX#3, UI#17, IA#21 | M | 🔧 | Labeled segmented "Viewport: Auto/Phone/Desktop", labeled "Verify all"/"Reload all"; give Mirror a label + **View ▸ Mirror mode**; separate app icons from OS controls; raise inactive-icon contrast in light. |
| M4 | **Crashed cells under-emphasized & misleading** — no headline/toolbar count (invisible in a 20–30-cell batch), a live-looking Reload that can't recover, and a stale green verified-IP badge; emphasis is inverted vs a proxy failure (which paints the whole strip). | UX#4, UX#12, UI#4 | M | 🔧 | Danger-weight crashed strip + a "**N crashed**" toolbar badge (tooltipped, click-to-locate); disable/grey Reload on crashed cells; demote the IP badge to "last verified"/neutral. |
| M5 | **Dead-proxy recovery isn't actionable in place** — relaunch buried in overflow; no way to edit a cell's proxy from the grid; an auth fix forces a trip to the Advanced table. | UX#5 | M | 🔧 | Inline **Relaunch + Re-verify + Edit proxy…** on the failed cell and its table row; keep advanced reload variants in the menu. |
| M6 | **StarterDialog primary on-ramp exposes no proxy entry** — a proxy-armed cold user can launch direct (real-IP) traffic before discovering Proxies. | UX#6 | M | 🟡 D3 | Add proxy entry to the primary card; make direct-vs-proxied explicit before launch. |
| M7 | **Pool "Export file" (.txt/.csv) writes credentials verbatim, unredacted, no warning** — the one path that opts out of the keychain/redaction model; a pasted `user:pass@host:port` list lands on disk in cleartext. | UX#7, NF#3 | S–M | 🔧 | Redact on this path too (reuse `redactRaw`), or gate behind a "this will write credentials" confirm (default-off). |
| M8 | **Imported workspace `url` not scheme-validated** — `file://` / `chrome://` and other non-web schemes load verbatim on remount (sandbox limits blast radius → defense-in-depth, not RCE). | SEC S1, H1 | S | 🔧 | Allow-list `http:`/`https:`/`about:blank` in `isValidSessionFile`/`restoreSessionFile`; normalize at every `loadURL` choke point. Sentinel `import-url-scheme.spec.ts` (`test.fail`) flags on fix. |
| M9 | **Overlapping workspace-persistence paths** — Save Workspace (file) + Workspaces▸Save current as… + Export/Share all compete; two saves, two opens for one object; user can't predict outcomes. | UX#1, IA#7 | M | 🟡 D2 | Make **Workspaces** the single home for named save/open; exactly one "to a file" command. |
| M10 | **Half-finished Session→Workspace rename + duplicate "Export" labels** — File menu/export say *Workspace*; Settings, per-cell Relaunch, onboarding, OS save dialog, native menu still say *Session*; "session" is also the cookie store; two menu items both named "Export". | IA#1, IA#5, IA#6, IA#14, IA#15, UX#36 | M | 🔧 (after D2) | Reserve **Workspace** for the saved arrangement, keep "session" only for the cookie store; name Export by object ("Share Workspace…" vs "Export Data/Results…"); retitle the OS dialog/extension; one shared label source for the native menu; add the missing "…" ellipsis. |
| M11 | **Dense-grid cell chrome shows the wrong datum** — at ≥3×4 the chrome drops the URL and shows only the exit IP (UX), while the "headline" exit-IP badge itself disappears at 5×6 as ~6 secondary controls survive (UI). Bodies are blank, so you can't tell which site a cell holds. | UX#10, UI#7 | M | 🟡 D4 | Below a width threshold, collapse secondary controls into ⋯ and keep **status dot + favicon/host + truncated IP + close**; or a View ▸ Cell label toggle. 🔬 hover-reveal behavior unverified. |
| M12 | **Editing a live cell's proxy/URL is a silent pending state** (table value ≠ running value) with no "relaunch to apply" cue; the Proxy Status column conflates live health with unsaved-edit validation. | UX#11 | M | 🔧 | Mark edited live rows "**pending — relaunch to apply**" + inline relaunch; separate edit-validity from live health. 🔬 |
| M13 | **One unit, many names** — tab / cell / slot / browser / "live", sometimes in one surface; "tabs" imports the wrong single-window model. | UX#9, IA#17 | M | 🔧 | Standardize on "**cell**"; drop "tabs"; reserve "slot" for an empty position. |
| M14 | **Throttle *setting* lives under the View menu** — a CPU/GPU perf control in a presentation menu, absent from Settings ▸ Privacy & perf. (Brief's worked example.) | IA#2 | S | 🔧 | Move the setting to **Settings ▸ Privacy & perf**; keep the toolbar toggle as the live control; remove from View. (Distinct from N18, which is whether throttle *works*.) |
| M15 | **Danger failed-cell strip: red text/icon contrast is marginal-to-failing** — "Auth failed/Timed out" on `#3b0509`; passes disagree (text ~2.86–6.32:1), but the icon/border is the sub-3:1 element. | UI#1 | S | 🔧 | Use a lighter danger foreground for **text + icon** on the tinted strip (or darken the strip); treat 4.5:1 as a floor. ⚠️ re-sample the de-fringed glyph core to settle. |
| M16 | **Cell/table structure strokes fall below 3:1 non-text** — light grid/chrome borders `#E0E0E0` on white = **1.32:1** (cells nearly invisible); dark strokes 1.34–1.45:1. The grid is the core metaphor. | UI#2 | S–M | 🔧 | Use `colorNeutralStrokeAccessible`/`Stroke1` (or bg-fill / `shadow2`) for meaningful cell, column, and resize boundaries; keep decorative dividers subtle. Worst in light. |
| M17 | **A1 — table-column resize separators omit `aria-valuenow`** (critical axe, 20 occ) — *regression introduced by the #40 fix*; sibling panel divider did it correctly. | A11Y A1, E7 | S | 🔧 | Add `aria-valuenow`/`min`/`max` (+ `aria-valuetext` like "URL column, 240px") in the same handler that nudges width. Folds in E7. **Fix first.** Guard `test.fail` in place. |
| M18 | **A2 — Help dialog scroll region not keyboard-focusable** (serious axe) — a keyboard-only user can't scroll the guide (WCAG 2.1.1). New surface. | A11Y A2 | S | 🔧 | Give the scroll container `tabIndex={0}` + an accessible name, or ensure a focusable child inside. Guard `test.fail` in place. |
| M19 | **E1 — no `aria-live` for dynamic status** — cells flipping live→dead→crashed only mutate the dot's `aria-label` in place; crash overlay, filtered-to-zero swap, and proxy Test results are all silent. A SR user watching a 30-cell batch gets no signal when cells die. | A11Y E1 | M–L | 🔧 | Add `aria-live` (polite for verify/results, assertive for crash/dead) for per-cell status + the Test panel. Highest SR user value. |

---

## Minor

| # | Issue | Sources | Effort | Fix/Decision | Recommended direction |
|---|---|---|---|---|---|
| N1 | **Large credentialed import freezes the UI ~3.75 s / 1000 lines** — `rememberCred` calls `persist()` per credential → ~1000 sync encrypt+writes over a growing blob (≈O(n²)), all on the main thread. | PERF R4/§2 | M | 🔧 | Collect creds, `persist()` once after the loop (and/or off-thread). |
| N2 | **Surface failed page loads** — `did-fail-load` drops client-nav failures (ERR_ABORTED −3), so a cell navigated to a dead URL still shows `live` (pre-existing). | PERF R5/§4 | M | 🔧 | Distinguish a real nav failure from a benign redirect abort and flag it. |
| N3 | **Brand blue is overloaded** — signals primary, active filter pills, active toggles, selection, focus, the logo, *and* per-cell muted-icon + the mirror-leader ring (which reads as a focus ring). | UI#3 | S–M | 🔧 | Drop brand from the muted icon (shape already encodes it); differentiate the leader ring from focus; give active filter pills a non-brand "selected" treatment; unify on one brand token. (Brand is **blue, not gold** — the gold memory is stale.) |
| N4 | **View-menu toggles use plain `MenuItem` + a hand-rolled checkmark, not `MenuItemCheckbox`** — `role="menuitem"` with no `aria-checked` (WCAG 4.1.2). | UI#5 | S | 🔧 | Convert the three toggles to `MenuItemCheckbox` (same visual gutter, correct role). Source check favors this 3-to-1 over the cull. |
| N5 | **Menu-bar dropdowns occluded by the launch-bar input** — File/View/Workspaces first item renders behind the URL `Input`'s border/value. | UI#6 | S–M | 🔧 | Portal the popover above the launch bar (z-index / vertical offset); opaque elevated surface. (2/6 raised it but both rated High.) |
| N6 | **Batch/all-scope actions ignore the active table filter** — at "0 of 12 slots" Mute/Verify/Reload/Close-All stay enabled and target hidden cells (Confirm Close shows the *all* count). | UX#15 | M | 🔧 | Scope batch actions to the filter and reflect it in the label ("Close 3 filtered" / "Close All 12"); disable row-scoped actions at zero results. 🔬 |
| N7 | **Two proxy-entry surfaces, inconsistent affordance** — launch-bar "Quick proxies" (plain `Textarea`, "applies to all") vs Advanced import (`NumberedTextarea` gutter, "Line 1 → cell 1"); unclear which wins, and the gutter teaching cue is lost. | UX#14, UI#18 | M | 🔧 | One source of truth; reuse `NumberedTextarea` in both; explicit scope labels ("apply to all" vs "map 1→N"). The *existence* of two surfaces is fine (same component) — the **contradictory pairing copy** is the defect. |
| N8 | **Advanced/table never teaches proxy credential syntax** — popover shows `user:pass@host:port` but the table placeholder is `host:port…`; import errors say "invalid format" with no pattern. | UX#22, IA#22 | S | 🔧 | Reuse the `user:pass@host:port` hint in the table; per-line error reason + example. |
| N9 | **Destructive-action protection is uneven** — parked "Destroy" (discards a preserved session) and per-cell close are one-click with no confirm/danger styling, while Close All gets a two-click arm; Destroy sits beside Remount and uses a harsh dev verb. | UX#16, IA#13, UI#12 | S | 🔧 | Arm-to-confirm or undo toast on Destroy; danger foreground/icon tokens; visually separate from Remount; rename "**Discard**/Delete saved session". |
| N10 | **Settings IA scatters privacy / session / performance** across tabs (concurrency & delay under General; session mode away from clear-cookies). | IA#9 | M | 🟡 (overlaps D5) | Tabs: General / Sessions & Privacy / Performance / Verification; group cookie+session+WebRTC and concurrency/delay/throttle. (Lone-wolf but the structural root under N12.) |
| N11 | **Bulk cell actions live under the "Grid" menu** — Verify/Reload/Hard-Reload All sit with layout presets; "Grid" promises arrangement. | IA#4 | M | 🔧 | Keep presets+reset under Grid (or rename "Layout"); move bulk actions to a "Cells"/"Actions" menu or rely on the toolbar. |
| N12 | **Cookie persistence split across two Settings tabs** — General "Fresh session mode" vs Privacy "Clear cookies on every launch"; precedence unstated, contradictory combos possible. | UX#13 | M | 🟡 D5 | Co-locate in one "Session" group; state precedence / make clear-cookies a sub-option of mode. |
| N13 | **"Edit" menu contains only "Settings…"** — nothing editable; breaks Jakob's Law both ways. | IA#3 | S | 🔧 | Drop the Edit menu; move "Settings…" to File (above Exit) or Tools; keep the gear + Ctrl+,. |
| N14 | **A3 — light-theme selected-row status glyph contrast 4.42:1** (serious axe, 1 occ) — `#707070` on the `#ebf3fc` selection tint, 0.08 under AA. | A11Y A3 | S | 🔧 | Bump the on-selection glyph to `Foreground2`/`1`, or darken the selected-row tint a step. |
| N15 | **E3 — cell-chrome status dot is still a tab stop** — `tabIndex={0}` on a `role="img"` dot, per live cell (30 wasted stops at scale); the same tedium #30 removed from the table. | A11Y E3 | S | 🔧 | Drop `tabIndex={0}`. One line; biggest cheap win on keyboard nav. |
| N16 | **E5 — placeholder-only name inputs** — "Save current as…" workspace input and "Pool name" input rely on `placeholder` as their only name; it vanishes on type, SR support inconsistent. | A11Y E5, UX#23 | S | 🔧 | Real `aria-label`s; also move naming into a stable dialog so a stray click can't discard the typed name (UX#23). 🔬 |
| N17 | **No auto-recovery after a crash** — cell stays crashed until the user relaunches. | PERF R6/§4 | S | 🟡 D8 | One-shot auto-reload on first `render-process-gone`, with backoff to avoid a crash loop. |
| N18 | **Throttle-inactive shows no measurable CPU win** — three runs, zero reductions; this run renderer CPU *rose* with throttle on. Mechanism wired but value unproven. | PERF R3/§3-D | M | 🟡 D7 | Re-measure idle-box in isolation + measure active-cell smoothness; if no benefit, drop the per-cell CDP debugger attach. As much a measurement-quality gap as a perf one. |
| N19 | **`ipEchoUrl`/`defaultUrl` accept any scheme** — a `file://` value reads a local file; an arbitrary `http(s)` value is a call-home with the exit IP. Local-only settings ⇒ lower priority than M8. | SEC S4, H4 | S | 🔧 | Validate scheme = http/https in `sanitizeSettings`. |
| N20 | **30-cell grid is ~3 GB (~90 MB/cell), no graceful degradation** — intrinsic one-renderer-per-cell cost; no auto-park under pressure. | PERF R2/§3-A, §4 | L | 🟡 D6 | "Max N live, rest parked" mode (parked ≈ 0 cost) to bound peak RSS; soft warning past ~20 live cells. |
| N21 | **Imported `partition` trusted verbatim** — a shared file can set `partition: "persist:cell-0"`, forcing a disk-backed session the user never opted into. | SEC S3, H2 | S | 🔧 | Reject a `persist:` prefix from imported files, or remint/namespace partitions on import. Part of deeper import validation (type-check proxy host/port/user, clamp grid counts). |
| N22 | **Uncaught main-process exception on teardown** — a queued WebContents event → `getSlotRects` → `getContentSize()` after the window is destroyed (`TypeError: Object has been destroyed`); the `!mainWindow` guard catches null, not destroyed. | SEC S2 | S | 🔧 | `if (!mainWindow || mainWindow.isDestroyed()) return []`; bail the dom-ready/load handlers if the view/window is gone. |
| N23 | **Notify on silent store reset / no-keychain** — corrupt-file reset and keychain-absent are both silent; user may think they lost data or expect creds to persist. | PERF R9/§4, SEC H5 | S | 🔧 | One-line toast: "settings file was unreadable, starting fresh" / "passwords won't persist — no OS keychain". |
| N24 | **No bulk actions in the parked drawer** — 8–30 parked cells must be Remounted/Destroyed one row at a time; no select-all/multi-select. | UX#20 | M | 🟡 D9 | Drawer-header Remount all / Destroy all + row multi-select. |
| N25 | **E2 — reaching one dead cell costs a 100+-stop Tab walk** — ~6–8 tab stops per live cell, no grid landmark, no roving tabindex/arrow-nav, no "focus cell N". | A11Y E2 | L | 🟡 D10 | Grid landmark + roving tabindex / arrow-nav between tiles + "focus cell N" accelerator. Largest a11y payoff for keyboard/SR batch operators. |
| N26 | **E6 — power-user accelerator gaps** — no relaunch-all-dead/crashed, no per-cell focus/relaunch key, no Mute-All accel, no Launch key. | A11Y E6 | M | 🔧 | Add the batch-recovery accelerators (pairs with N25). |
| N27 | **E4 — grid cell dividers are pointer-only** — bare `<div onPointerDown>`, no `role="separator"`/keyboard, unlike the #40-fixed table columns. | A11Y E4 | M | 🔧 | Mirror #40's separator pattern. Lower priority — R×C presets (Ctrl+1/2/3/6) are already keyboard-reachable. |
| N28 | **"proxy-dead" / "Relaunch dead proxies" failure language** — internal jargon; you relaunch *cells*, not proxies; "dead" sounds permanent for recoverable auth/timeout. | IA#10 | S | 🔧 | "N proxy failures" / "Relaunch cells with failed proxies". |
| N29 | **Parked-drawer "Partition" column** exposes Electron jargon + raw partition IDs as a primary column; "Remount" is filesystem jargon (the manifest calls it "restore"). | IA#11, IA#19 | S | 🔧 | Rename column "Profile"/"Saved session" (id on hover); "Remount" → "**Restore**". |
| N30 | **Reload-menu labels inconsistent** — joiners (`+` vs `&`), vague "Clear all", page-reload mixed with relaunch/session-identity commands. | IA#18 | S–M | 🔧 | One joiner + named scope ("Reload + clear cookies"); move Relaunch/session items to a Session group. |
| N31 | **"Advanced" toggle label is vague** — reveals the per-cell setup table, not a difficulty level. | IA#20 | S | 🔧 | "Per-cell setup" / "Cell table" + tooltip. |
| N32 | **"IP/GEO" filter vs "IP / Geo" column** caps/spacing inconsistent; "IP Echo URL" exposes dev jargon. | IA#22, IA#23 | S | 🔧 | "Exit IP & location" (consistent); "Proxy verification URL" / "Exit IP check URL" with a rewritten hint. |
| N33 | **Missing-creds dialog buttons don't name outcomes** ("Skip"/"Save passwords"), omit the credential-store destination, and "Skip" outweighs the affirmative path; creds dialog also has no reveal toggle. | IA#24, UX#24, UI#23 | S | 🔧 | "Keep cells parked" / "Save to the system credential store" + a storage line; per-field show/hide; make "Save passwords" primary on input. **⚠ Trademark:** do **not** use "keychain" (Apple mark; wrong on Windows = Credential Manager) — say "system credential store". |
| N34 | **Global device/location/throttle scope is ambiguous** vs per-cell overrides — does the global toggle retro-apply or only seed new launches? | UX#21 | M | 🔧 | Label the cluster's scope ("New-cell default" / "Applies to all live cells"); show per-cell overrides as visibly distinct. |
| N35 | **Status uses different encodings across surfaces** — chrome shape glyphs vs table Browser uniform dot vs Proxy-Status bare colored text; count badges have no leading icon. | UI#15, UI#22 | S–M | 🔧 | Render the `STATUS_ICON` glyph set in the table columns and on count badges so grid and table speak one language. |
| N36 | **Mirror "Lead" (action) vs "LEADER" (status) differ by one letter** — the pill reads as a label, not a button. | UX#19, IA#25 | S | 🔧 | Action verb "Make leader"/"Take lead"; keep **LEADER** as status-only. |
| N37 | **"Mirror / Co-pilot mode" slash synonyms** — "Co-pilot" appears nowhere else and collides with Microsoft Copilot. | IA#12 | S | 🔧 | "**Mirror mode**" everywhere; retire "Co-pilot" (do not re-adopt — brand collision). |
| N38 | **Stale/divergent native application menu** (Save Session/Load Session, no Workspaces/Throttle) drifts from the renderer menu yet owns the accelerators. | IA#14 | M | 🔧 | One shared label source; reduce the native menu to accelerator-only or regenerate from the same set. (Folds into M10.) |
| N39 | **"Throttle inactive" is undefined for an all-visible grid**, and no cell shows it's currently throttled. | UX#26 | M | 🔧 | Define "inactive" in the tooltip (off-screen/unfocused) + a subtle per-cell throttled indicator. (Lone-wolf.) |
| N40 | **Expanded/solo cell exits only via the overflow menu** — no visible collapse affordance; "(solo)" is mixing-desk jargon. | UX#27, IA#32 | S | 🔧 | Add a visible collapse button + bind Esc; relabel "Expand to fill" / "Exit expanded view". 🔬 Esc unverified. |
| N41 | **Mirror "follower" ring fails 3:1 non-text contrast** — dashed `#666` on `#292929` = 2.53:1; light ≈ invisible. | UI#10 | S | 🔧 | `colorNeutralStrokeAccessible`/`colorBrandStroke2`; keep dashed to stay distinct from the solid leader ring. |
| N42 | **Light-theme low-emphasis icons too faint where they signal availability** — idle cell arrows ~1.21:1, low-emphasis toolbar glyphs ~2.57:1; dark cell-chrome back/fwd/reload also grey-on-near-black. | UI#11, UX#34 | S | 🔧 | Raise *meaningful* inactive-state glyphs to ≥3:1; keep truly-disabled controls quiet. |
| N43 | **Surprising dedup count** — 2 entered lines → "Save 1"; launch bar reads "2 proxies", saved pool reads "1"; status counts also terse ("10 ok", "12 live"). | UX#28, UX#25, UI#22 | S | 🔧 | Show "2 lines · 1 unique"; labeled counts ("10 valid proxies", "12 loaded"). (Dedup count contested — 2 passes culled it.) |
| N44 | **Verified IP badge — inconsistent leading glyphs / misleading "Wifi" metaphor**; re-verify shield blurs action vs status. | UI#8, UX#32 | S | 🔧 | One verified glyph for every verified cell; give re-verify a distinct (shield-refresh) glyph or label. |
| N45 | **Config-toolbar action menus and filter menus are visually identical and ungrouped** — six chevron buttons, only a tiny "Filter:" label, no divider; "URLs" (action) beside "URL" (filter). | UI#9 | S | 🔧 | Insert a vertical `Divider` between action and filter clusters; consider filter-chip styling. (Lone-wolf.) |

---

## Polish

| # | Issue | Sources | Effort | Fix/Decision | Recommended direction |
|---|---|---|---|---|---|
| P1 | **Cheaper resize at large grids** — `layoutAllCells` re-runs `syncCellEmulation` for all 30 cells on each 8 ms resize tick. | PERF R7 | M | 🔧 | Skip re-sync when a cell's size class is unchanged, or debounce the emulation re-sync separately. |
| P2 | **Idle-suspend the 50 ms hover poll** — 20 Hz cursor poll runs even when unfocused/minimised. | PERF R8 | S | 🔧 | Pause on `blur`/`hide`, resume on `focus`/`show`; coalesce with the stats tick. |
| P3 | **Instrument cold launch** — not currently timed; can't tell if it's a problem. | PERF R10 | S | 🔧 | Add `t0→firstWindow→API-ready` timing to the perf spec. |
| P4 | **Export downloads immediately — no destination chooser or success feedback** — user can't choose where or see where it landed. | UX#29 | S | 🔧 | Save dialog, or a success toast with the path + "Show in folder". (Sharper because exported endpoints are sensitive.) |
| P5 | **Grid-preset shortcut column mixes accelerators with redundant dimension echoes** ("1×2","2×2"…); active layout has no selected indicator; Ctrl+N maps irregularly. | UX#17, UI#13 | S | 🔧 | Show only true accelerators (blank otherwise); mark the active preset (`MenuItemRadio`/check). |
| P6 | **Light theme leaves the top menu/status bar dark** while the rest switches. | UX#33, UI#25 | M | 🟡 D12 | Confirm intent; theme the bar, or treat as deliberate fixed brand chrome. |
| P7 | **Mirror mode reflows the toolbar** — broadcast ←/→ insert between controls, shoving the device cluster right; per-cell close drops off the strip (survives only in ⋯). | UX#30 | S–M | 🔧 | Reserve disabled slots for broadcast controls; keep per-cell close visible in Mirror. |
| P8 | **Actionable text styled as labels** — "Start blank"/"Reset to default" read as captions; onboarding lacks a visible dismiss (X); empty-cell hint uses watermark-tier `Foreground4`. | UX#31, UI#24 | S | 🔧 | Render as secondary/link buttons; add an X + Esc; lift the hint to `Foreground3`. |
| P9 | **StarterDialog "no proxy needed" tag on only one card** implies the others require a proxy (contradicts "proxies optional"). | UX#18 | S | 🔧 | Drop the per-card tag, or apply "proxy optional" uniformly. |
| P10 | **Spacing/sizing/type bypass the Fluent token ramp** — orphan px in the dense cell components; mostly coincide with token values today → drift risk. | UI#14 | M | 🔧 | Map literals to `spacing*` tokens + sized icon variants; local aliases for the few fixed Electron-alignment dimensions. |
| P11 | **Verification Settings tab is sparse / the dialog action bar jumps between tabs** (tab heights differ; Save/Cancel re-center). | UI#16 | S | 🔧 | `min-height` on the tab panel (size to the tallest tab). |
| P12 | **`idle` vs `empty` status dots are color-only and near-identical** — same glyph, imperceptible color delta (violates the spec's own shape-per-state rule). | UI#21 | S | 🔧 | Give `empty` a distinct glyph (hollow/dashed ring) or merge the two states. |
| P13 | **Table "Verified" green dips below AA on row-hover** — `#54b054` on `#383838` = 4.31:1 (resting passes at 5.34); **light "N loading" warning badge** under-contrasts at 4.27:1. | UI#20, UI#19 | S | 🔧 | Darken hover-row bg a step / bump success text on hover; use `appearance="filled"` for the warning badge. |
| P14 | **Inconsistent modal scrim** — UX pass saw Settings/Starter barely dim vs MissingCreds heavy. | UX#35 | S | 🔧 (low conf) | One scrim token for all dialogs. ⚠️ UI passes culled "missing scrim" as a subpixel false positive — verify before acting. |
| P15 | **Slot vs partition off-by-one in the parked drawer** (Slot 3 ↔ `cell-2`). | UX#37 | S | 🔧 (verify) | 1-index the label / show the slot index. ⚠️ A11Y notes the slot-numbering mismatch (#12) was **already resolved** — confirm it's still live before fixing. |
| P16 | **Dense 5×6 table — too many same-weight controls for fast scanning**; toolbar row 1 is a long run of equal-weight ~20px glyphs mixing toggle metaphors. | UI#26, UI#17 | L | 🔧 | Consider Fluent `DataGrid`; keep status columns always visible, move secondary row actions into one overflow; fold emulation controls into a segmented/menu control. |
| P17 | **Microcopy long-tail** — "Cell Browser Bars" (View) vague; Title-vs-sentence-case inconsistent; "Privacy & perf" shorthand; parked badge "persist/fresh" ≠ Settings "Persistent/Fresh"; "Proxy Status" vs bare "Browser" filter; "Cell viewport…/Cell zoom…" redundant prefix; "Toggle Fullscreen" + spelling drift; "Mute all" two homes; Help copy says "Quick Launch"/"Config"; "Quit" on Windows (convention "Exit"); StarterDialog title "Welcome…" reused on re-summon. | IA#26-30, #33-39, #36 | S each | 🔧 | Batch microcopy pass: sentence case app-wide; "Cell address bars"; "Privacy & performance"; align persist/fresh; parallel filter labels; drop redundant "Cell" prefix; "Full screen"; one home for global Mute; align Help text; "Exit" on Windows; context-aware StarterDialog title. |
| P18 | **Export preset names are product-internal** ("Share-safe"/"Whole setup"/"Proxies only"). | IA#31 | S | 🟡 D11 | Contested: 1 pass wants outcome-first relabels, 2 praised the existing names. At most add an outcome subtitle rather than renaming. |

---

## Out of scope / no-action (recorded so they aren't re-raised)

- **NF#1** — no "advanced pick" export preset (3 of 4 planned). Missing nice-to-have, not a defect; the 3 presets cover common cases. `workspace-roundtrip.spec.ts` locks the set.
- **NF#2** — no distinct `dns` proxy-error category (collapses into `network`/"Unreachable"). Message still actionable; a UX refinement at most.
- **NF#4 / SEC** — there is **no credentialed export path** at all (redacted-only by design). A safe default; recorded only because the plan assumed an opt-in that isn't there.
- **A11Y A0 / #11** — `aria-hidden-focus` on Tabster sentinels: third-party false positive, deferred by design; a `tabindex=-1` "fix" would break focus trapping.
- **REG perf "Throttle −316%/−294%"** — a noisy measurement artifact on a loaded box, **not** an assertion failure (the throttle e2e test passed). Re-measure idle (see N18); not a regression.
- **UI verified-good** — status is never color-alone; most contrast clears AA both themes; components are the right Fluent primitives; "blue Relaunch / amber Auto / missing scrim" were ClearType subpixel false positives. **Brand is blue, not gold.**

### Stale-doc follow-ups (need your go-ahead — D13)

| # | Item | Where |
|---|---|---|
| DOC1 | **CLAUDE.md "Known-failing by design"** note describes auto-restore as `test.fail()` / "probable regression" — false since #13 fixed it; it misleads every session (CLAUDE.md loads into context). | `CLAUDE.md` |
| DOC2 | **QA_PLAN 2.2.1 "off by default"** line is stale — README + code say on by default. | `QA_PLAN.md` |
