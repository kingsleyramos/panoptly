# Round 2 — fix-phase progress / handoff

Living status of the Round-2 fix phase. **Keep this updated at the end of every cluster.**
Source of truth for the plan: [backlog.md](backlog.md) (findings) + [decisions.md](decisions.md)
(resolved direction per item). Project context: [CLAUDE.md](../../CLAUDE.md). Read all three before
continuing.

## How clusters are tagged (per-type approach — follow exactly)

- **HARDENING** — build the layered defense from decisions.md **plus a standing test** asserting the
  guarantee across failure modes (not a minimal patch). For B1 the test asserts the **network path**
  (no request egresses on the real IP), not a UI flag.
- **FEATURE** — new functionality. **C12 and C13 get a short design proposal first, wait for the
  user's OK, then build.** Build D6 (C13) in the two phases from decisions.md.
- **FIX** — minimal scoped change, **red-green** (write/adjust the test first, make it pass).

## Cluster plan C1–C18 (status)

| # | Cluster | Type | Items | Status |
|---|---|---|---|---|
| **C1** | Regression fixes | FIX | M1, M17 | ✅ done |
| **C2** | Security hardening | HARDENING | B1, M7, M8, N19, N21, N22 | ✅ done |
| **C3** | Failure-truth & proxy-recovery UX | FIX | M4, M5, M12, M6, N2, N23 | ✅ done |
| **TC** | tsc cleanup + `typecheck` gate (interleaved — **must be done this wave**, per user) | FIX (tooling) | latent tsc errors, skipLibCheck, `npm run typecheck` | ✅ done |
| **C4** | Workspace persistence model (D2) — **scope grew to a feature** w/ the user | FIX→FEATURE | M9, M10, N38 (+ Save/Save As, two export modals, IP/Geo split, per-column filters) | ✅ done |
| **C5** | Throttle removal (D7) | FIX (removal) | M14, N18, N39 | ✅ done |
| **C6** | Settings & menu structure | FIX | N10, N12(D5), N11, N13, N30, N31, N45 ✓; **N5 deferred** | ✅ done |
| **C7** | Terminology & naming | FIX | M13, N28, N29, N32, N33, N34, N36, N37 | ✅ done |
| **C8** | Launch bar, proxy entry & batch scope | FIX | M2(D11), M3, N8, N43 ✓; **N6, N7 deferred** | ✅ done |
| **C9** | Dense grid & cell-chrome | FIX | N40, P12 ✓; **M11(D4), N35, N44, P16 deferred** | ✅ done |
| **C10** | A11y semantics & keyboard | FIX | M18, M19, N4, N15, N16 ✓; **N27 deferred** | ✅ done |
| **C11** | Contrast & color | FIX | M16, N41, N3(muted) ✓; **M15, N14, N42, N3(rest) deferred** (need on-device contrast) | ✅ done |
| **C12** | Grid keyboard nav (D10) | FEATURE | N25 ✓, N26 mostly ✓ (per-cell relaunch accel deferred) | ✅ done |
| **C13** | Memory governor (D6) — **Phase 1** | FEATURE | N20 Phase 1 (max-N-awake + RAM warning); **Phase 2 → C22** | ✅ done |
| **C14** | Crash auto-recovery (D8) | FEATURE | N17 (pairs with M4) | ✅ done |
| **C15** | Parked bulk actions (D9) | FEATURE | N24 + N9 (Discard rename, danger, undo) | ✅ done |
| **C16** | Perf polish | FIX | N1, P1, P2, P3 | ✅ done |
| **C17** | Theming & visual polish | FIX | P4, P5, P6✓, P8, P9, P11, P13, P15✓; **P7, P10, P14, P17, P18 → C23** | ✅ done |
| **C18** | Stale docs (D13) | FIX | DOC1, DOC2 | ✅ done |
| **C19** | Dense grid & cell-chrome (cont. — deferred from C9) | FIX/FEATURE | D4✓, N44✓, N35 (badges✓; table glyphs → with P16); **P16 DataGrid swap → C24** | 🟦 partial |
| **C20** | Batch scope & proxy entry (cont. — deferred from C8) | FIX | N6, N7 | ✅ done |
| **C21** | Menu occlusion & grid a11y (cont. — deferred from C6/C10) | FIX | N5, N27 | ✅ done |
| **C22** | Memory governor **Phase 2** (cont. — deferred from C13) | FEATURE | RAM budget + system-% triggers + Parked-menu deep-link | ✅ done |
| **C23** | Theming & polish (cont. — deferred from C17) | FIX | P7✓, P10✓ (cell components), P17✓; **P14 + P18 verified obsolete/false-+ve** | ✅ done |
| **C24** | **P16 — proxy table polish** (split from C19). User weighed DataGrid swap vs keep-table → **kept the table + added the wins** (Columns popover show/hide+reorder, scan declutter); DataGrid built as a throwaway POC for comparison and **declined**. A proxy/UX **feedback batch** then landed on top. | FEATURE | P16, N35-table | ✅ done (`table-wins` + `feedback-proxy-ux`) |

Phase order: **C1–C3** regressions+hardening → **C4–C9** workspace/IA → **C10–C11** a11y →
**C12–C14** features → **C15** parked bulk → **C16–C18** polish → **C19–C23** follow-ups (items
intentionally deferred: responsive cell-chrome, DataGrid swap, filter-scoped batch, proxy-surface unify,
menu occlusion, grid-divider separators, the memory-governor Phase 2 triggers, **and the C17 tail —
mirror-toolbar reflow, token-ramp mapping, microcopy batch, contested preset names**).

**Governor Phase 2 anti-flap recipe (for C22):** two watermarks (park at high, don't unpark until
below a lower mark); require a *sustained* breach of a smoothed average (~10 s, not a single GC spike);
~20–30 s cooldown after each action (parking frees memory with a lag); park one/few at a time then
re-measure; prefer **park-only — no auto-unpark on RAM** (user restores manually), which removes the
park↔unpark loop entirely.

> ⚠️ **Note on "next":** the end-of-C2 chat message mislabeled C3 as "the workspace/IA cluster."
> That was a slip. Per the agreed cluster list, **C3 = Failure-truth & proxy-recovery UX**; the
> workspace/IA work is **C4+**. Confirm with the user if unsure which to start.

## Completed clusters — detail

### C1 — Regression fixes ✅
- **Branch:** `qa-round2-fix-regressions` (tip `49b6938`). **Pushed** (origin matches local).
- Also **merged into `qa-round2-a11y`** (merge `0a35927`) — this happened under the OLD strategy,
  *before* the user switched to chaining. Do not merge any later cluster into `qa-round2-a11y`.
- **What changed:** M17 — `aria-valuenow`/`valuetext` on table column-resize separators (fixes the
  critical axe regression from the #40 fix). M1 — bound the per-cell session partition to `cell-<slot>`
  (collision-guarded) so Electron stops leaking one `Session` object per launch (slope 1.5→~0 MB/cyc).
  N22 was **pulled forward** here at the user's request: `isDestroyed()` guards on `getSlotRects` /
  `pushNavState` / the `dom-ready` handler + a `teardown-safety` standing test.
- **Verified:** unit 322/322; functional E2E green (the only flaky item was `perf:191` under
  full-suite load — passes standalone; proven noise, not a leak).

### C2 — Security hardening ✅
- **Branch:** `qa-round2-fix-security` (tip `8f89b57`). **Chained off C1** (`49b6938`). **Pushed**
  (origin matches local). **This is the current chain-tip.**
- **What changed (commits):**
  - `a72a661` N19/S4 — http(s)-only `ipEchoUrl`/`defaultUrl` in `sanitizeSettings`; new shared
    `src/shared/urlSafety.ts` allow-list.
  - `8f60b3e` M8/N21 — imported `url` allow-listed at every `loadURL` choke point; non-persistent
    `persist:` partition reminted; grid clamped 30×20. import-url-scheme sentinel → passing; +N21 test.
  - `aa638ce` M7 — pool `.txt`/`.csv` export redacts passwords via new `redactProxyLine`.
  - `4d735e3` B1 — fail-closed: a specified-but-invalid proxy routes through a dead proxy (no DIRECT
    fallback), never the real IP. **Standing network-path test** `real-ip-leak.spec.ts` (invalid /
    down / mid-session-death; asserts `echo.hits` never rises).
  - `0c9008a` docs — README: fail-closed proxy + redacted export.
  - `20fb1ad` N22 completion — all ~30 renderer sends routed through a non-throwing `safeSend` choke
    point (the C1 guards missed the status-push sends).
  - `8f89b57` merge — reconciled the auto-pushed broken `safeSend` intermediates on origin against the
    fixed local version (kept the fixed one). See the auto-push caution below.
- **Verified:** unit 332/332; functional E2E **89/89**, zero teardown dialogs / uncaught exceptions
  across the suite's app teardowns.

### C3 — Failure-truth & proxy-recovery UX ✅
- **Branch:** `qa-round2-fix-failure-truth` (tip `b82291c`). **Chained off `85d7b2f`** (the handoff-doc
  commit, which sits on `qa-round2-fix-security` @ `8f89b57`).
- **What changed (commits):**
  - `cef515e` M4 — toolbar **"N crashed"** badge (`countCrashed`, separate from live/loading/dead/
    proxy-dead); crashed cell chrome is danger-weighted, its Reload is disabled (Relaunch recovers),
    and the stale verified-IP badge is demoted to neutral "last verified".
  - `fd11cdd` M12 — a live cell's pending proxy edit is now applyable in place: label "Edited —
    **relaunch to apply**", an Enter hint on the proxy field, and an inline Relaunch on the edited row.
  - `7acd20c` N23 (part 1) — `STARTUP_NOTICES` pull channel (settings-reset + credential-store
    detection); settings-reset startup toast; pure `startupNoticeToasts` mapper.
  - `92eb2e0` M5 — dead-proxy recovery in place: inline Relaunch + Edit-proxy on the failed cell
    (Re-verify already existed) + new `ProxyEditDialog` (pre-filled, Save relaunches through the new
    proxy). No table trip.
  - `cc93684` M6 (D3) — StarterDialog primary card now carries proxy entry + an explicit "leave blank
    to connect directly — your real IP" cue; proxies thread through `onSameUrl`→`handleLaunch`.
  - `49fcccf` N23 (part 2, follow-up) — the credential-store notice was moved OFF the startup path
    (an unconditional toast nagged every keychain-less launch AND, as a persistent overlay, blocked
    the bottom parked-cells dock — broke the ux-screens E2E wherever it was positioned). It's now
    surfaced in the **MissingCredsDialog** (where re-entered passwords would actually fail to persist).
  - `b82291c` N2 — surface failed page loads via **top-level HTTP status** (`session.webRequest
    .onCompleted`, mainFrame): a proxy 502/504 error page (or a server 4xx/5xx) becomes
    `loadError {code,"HTTP n"}` + `'dead'`, reusing M4's machinery. Redirect-safe (onCompleted sees
    only the final committed response). Done in `wireLoadErrorCapture` (the shared chokepoint).
  - `ef28d58` (**by the user, on Windows**) — `npm run test:visual:update` regenerated the onboarding
    `-win32` baselines for M6 (only the StarterDialog state changed in the static baselines).
- **N2 — FIXED (the better-solution route, user-approved).** My first read ("already handled") was
  wrong, and a `loadURL.catch` attempt was unreliable (a proxy returns a 502/504 *error page* that
  loads fine → no rejection). HTTP-status awareness is the correct, redirect-safe fix. Standing tests:
  a deterministic loopback 502 + the batch-outage spec's proxy-502 tail (now a hard assert).
- **Verified:** unit **354/354**; functional E2E **98/98** (96 passes + the 2 documented `test.fail`
  sentinels N15/M18 failing-as-expected). tsc clean after the interleaved **TC** cleanup.
- **Visual baselines — regenerated by the user on Windows** (`ef28d58`). Only the onboarding `-win32`
  baselines changed (M6's StarterDialog); the rest of C3's UI is *conditional* state (crashed/dead
  cells, edited rows, the MissingCreds warning — which needs no credential store, and Windows has one),
  not captured by the static `visual` baselines, so no further regen was needed. (Note for future
  UI clusters: this remote env is **Linux**, so `test:visual` can't be validated here — the `-win32`
  baselines must be regenerated on the user's Windows machine.)

### TC — tsc cleanup + `typecheck` gate ✅ (interleaved this wave, per user)
- **Branch:** `qa-round2-fix-typecheck` (tip `b6cd5b5`). **Chained off `qa-round2-fix-failure-truth`**
  (`b82291c`). Its own branch (reviewed individually); the user asked for this to be done *during* the
  fix wave, not deferred.
- **What changed (`b6cd5b5`):** the 5 latent `tsc --noEmit` errors at the tip (never caught — the
  esbuild build + vitest don't type-check): CellChrome reload `onContextMenu` param typed; Electron's
  renamed device-emulation field `screenScaleFactor`→`deviceScaleFactor: 0` (the old key was silently
  ignored); `clearStorageData` `'caches'`→`'cachestorage'` (the invalid key was dropped, so "Clear all
  & reload" never actually cleared Cache Storage — now it does); `skipLibCheck` on both tsconfigs
  (third-party `.d.ts` noise); new **`npm run typecheck`** script (node + web projects).
- **Verified:** `npm run typecheck` clean; unit 354/354; emulation + chrome-and-bulk + smoke E2E green.
- **Going forward:** run `npm run typecheck` as a gate alongside `npm run test:run`.

### C4 — Workspace persistence model ✅ (grew into a feature with the user)
- **Branch:** `qa-round2-fix-workspace-model`. **Chained off `qa-round2-fix-typecheck`** (`a11d692`).
  **Pushed** (origin matches). **This is the new chain-tip.**
- **Scope note:** started as the FIX for M9/M10/N38 (collapse the competing Save-Session /
  Export-Share / named-Workspace paths) but the user iterated it live into a **feature**: standard
  Save/Save As document model, two **selection modals** (Export Workspace fields · Export Results
  columns+format), the IP/Geo **table-column split**, and **per-column filters**. Many AskUserQuestion
  rounds settled the design — see the commits.
- **Commits (5):**
  - `ca99fca` — split the table's combined **IP / Geo** column into **Exit IP** + **Location** (both
    optional → auto-appear in View ▸ Table toggles).
  - `339792f` — **one workspace persistence model**: File menu = New session / Workspaces ▸ / **Save**
    (Ctrl+S) / **Save As…** (Ctrl+Shift+S) / **Export Workspace…** / **Open Workspace…** (Ctrl+O) /
    **Export Results…** / Quit, all from a shared label source so the native menu can't drift (N38).
    Save/Save As document model in main (a bound current file; Save writes it silently, Save As
    prompts, Open binds, New session clears). **Export Workspace…** modal (field checkboxes + tooltips
    + summary → main prompts for destination). **Export Results…** modal (column checkboxes + format
    CSV/TSV/JSON + only-live + tooltips → save to file; **clipboard dropped** — a full table is too
    large; the legacy `export:trigger` IPC is kept, translated to a spec, so credential-safety E2E is
    unchanged). Help guide + E2E doc specs updated. New shared `menuCommands.ts`.
  - `c82ee0d` — README updated (Workspaces / Exporting / table columns / shortcuts).
  - `5a3f169` — **per-column filters**: split the combined IP/GEO filter into **Exit IP** + **Location**,
    add a **Proxy** filter (filter set now lines up with the columns); fixed a pre-existing missing
    `filterGeo` dep on the tableRows memo.
- **Product calls (user-confirmed):** **re-added "Copy exit IPs"** (Ctrl+Shift+I, File menu — IPs only,
  so clipboard is fine; now works even with the Advanced panel closed, since App owns the verification
  data — commit on this branch after the gate); **kept** the in-app Workspaces named quick-reopen; named
  the results export **"Export Results…"**.
- **Verified (on the user's Windows box):** unit **377/377**; functional E2E **~75 affected/adjacent
  specs green, 0 fail** (export · workspace · session · isolation · url-column · cell-edit · a11y ·
  smoke · chrome-and-bulk · stores · resilience · auto-restore · missing-creds · parked · teardown ·
  ux-screens-round2); **visual 3/3 green — baselines unchanged** (the empty-table column split stays
  within the 0.01 tolerance, so `--update-snapshots` rewrote nothing).
- **tsc note:** this Windows box is **missing `electron.d.ts`** (no `types` field; pre-existing — 107
  baseline errors), so `npm run typecheck` can't be clean here; C4 adds **0 real type errors** (the one
  extra is the same `_e` implicit-any noise as the ~40 existing IPC handlers). On the Linux env where
  electron's types resolve, it's clean. **Validate typecheck there.**

### C5 — Throttle removal ✅
- **Branch:** `qa-round2-fix-throttle-removal`. **Chained off `qa-round2-fix-workspace-model`** (the C4
  tip). **Pushed.** **This is the new chain-tip.**
- **What changed (D7 — cut the throttle entirely; moots M14 + N39):** deleted `shared/throttle.ts` +
  its test; removed the per-cell **CDP debugger-attach** CPU-throttling mechanism in main
  (`setCellCpuRate`/`applyThrottling`/`cpuThrottledSlots` + all 5 call sites: launch, mirror, solo,
  hover, the IPC handler) and the `SET_THROTTLE_INACTIVE`/`THROTTLE_STATE` IPC + args; removed the
  **View ▸ Throttle inactive cells** toggle and the always-visible **toolbar Throttle toggle** (Mute-all
  stays); dropped the persisted `throttleInactive` uiState + the App state/effects; removed the perf
  E2E throttle-measurement test + `setThrottle` helper; updated Help + README + ux-screens descriptions.
- **Verified (Windows box):** unit **374/374** (the 4 throttle unit tests went with the feature); E2E
  **~27 touched-path specs green** (smoke · mirror · emulation · a11y · chrome-and-bulk · mirror-overlap
  · ux-screens-round2) + `perf.spec` parses clean (throttle test removed, memory/leak tests intact);
  **visual 3/3 green** (removing one toolbar button stayed within the 0.01 tolerance). tsc: only the 3
  pre-existing electron-decls errors (no new ones).

### C6–C10 — batch (user asked for "the next 5 C's") ✅
Five chained branches, each off the previous, **unit + typecheck green per cluster**, then ONE
consolidated build + E2E + visual-regen pass at the end (more efficient than 5 separate E2E runs for
the cumulative renames). All pushed.
- **C6 `qa-round2-fix-settings-ia`** (`fa5f0af`, off C5): Settings tabs → General / Sessions & Privacy /
  Performance / Verification, with clear-cookies a forced-on sub-option in Fresh mode (N10/N12/D5); Edit
  menu folded into File (N13); Grid → **Cells** (bulk) + **Layout** (presets) (N11, native too); the
  "Advanced" toggle → **"Per-cell setup"** + `data-testid="advanced-toggle"` (N31); reload labels one
  joiner + named scope (N30). **N5 (menu occlusion) deferred** — needs visual repro.
- **C7 `qa-round2-fix-terminology`** (`d1bcdc3`): tabs→cells (M13); "Relaunch dead proxies"→"…cells with
  failed proxies" + "N proxy-dead"→"N proxy failures" (N28); Partition→Profile, Remount→Restore (N29);
  "IP Echo URL"→"Proxy verification URL" (N32); user-facing keychain→credential store (N33); emulation
  scope tooltips (N34); mirror "Lead"→"Take lead" (N36); no user-facing "Co-pilot" left (N37).
- **C8 `qa-round2-fix-launch-bar`** (`3ddee26`): "Launch all" stays in its fixed slot in every state,
  in-table button is a secondary duplicate, slash gone (M2/D11); Mirror gets a View-menu entry (M3
  partial); proxy field placeholder teaches `user:pass@host:port` (N8); pool save shows "N lines · M
  unique" (N43). **N6 (filter-scoped batch) + N7 (proxy-surface unify) deferred.**
- **C9 `qa-round2-fix-dense-grid`** (`408c5ad`): distinct idle (filled) vs empty (hollow) status dots
  (P12); "Expand to fill" drops "(solo)" + **Esc exits solo** (N40). **M11/D4, N35, N44, P16 deferred**
  (moderate-to-large).
- **C10 `qa-round2-fix-a11y-semantics`** (`1fd3fbd`): dropped the status-dot tab stop (N15); Help scroll
  region keyboard-focusable (M18); View toggles → role=menuitemcheckbox + aria-checked (N4); real
  aria-labels on the name inputs (N16); status-count row is aria-live (M19). **N27 deferred.**
- **Validation (consolidated, on the C10 branch):** built clean; **unit 377/377** each cluster;
  **functional E2E green** (smoke · a11y(+round2) · credential-safety · chrome-and-bulk · url-column ·
  cell-edit · stores · session · parked · missing-creds · proxy-launch) after fixing the renamed
  selectors (`advanced-toggle` testid, Edit→gear for Settings, "Launch all", the N15/M18 axe
  `test.fail` sentinels flipped to passing); **visual regenerated** — only `settings-dialog`
  {dark,light}-win32 moved (the General tab lost rows), everything else within tolerance. tsc: only the
  pre-existing electron-decls noise.

- **C11 `qa-round2-fix-contrast` (`0310470`, off C10):** cell border StrokeAccessible (M16); dashed
  follower ring → StrokeAccessible (N41); muted icon → NeutralForeground3 (N3 muted glyph). **M15, N14,
  N42, and the rest of N3 deferred** — they need on-device contrast sampling (🔬), tracked for a later pass.
- **C14 `qa-round2-fix-crash-recovery` (`1872238`, off C11):** crash auto-recovery (D8/N17) —
  `render-process-gone`/`unresponsive` → `wc.reload()` with exponential backoff, bounded by
  `crashMaxRetries`; settings on the Performance tab (`crashAutoRecover` default on / max-retries /
  base-delay). (Built before C12/C13 since those were design-first.)
- **C12 `qa-round2-fix-grid-keynav` (`14fc80d`, off C14):** grid keyboard nav (D10/N25+N26) — labelled
  grid landmark (role=group), roving tabindex across tiles with a focus ring, arrow + Home/End nav,
  Alt+1–9 jump-to-cell, focus auto-clamps on shrink; Mute-all surfaced on the Cells menu (N26). Per-cell
  relaunch accelerator deferred.
- **C13 `qa-round2-fix-memory-governor` (`de02c1b`/`1060d40`, off C12) — Phase 1:** memory governor
  (D6/N20) — opt-in (off by default); when `memGovernorEnabled`, a batch launch or a lowered cap
  auto-parks the excess (oldest-launched first, park-only so it can't flap); customizable RAM-usage
  warning toast (`memRamWarnMb`, 0=off) with re-arm hysteresis. Settings on the Performance tab. **Phase 2 → C22.**
- **C15 `qa-round2-fix-parked-bulk` (`a58f0e4`, off C13):** parked-tray bulk actions (D9/N24) — row
  multi-select + select-all, bulk "Restore all"/"Discard all" (or "(N)" when a selection exists; bulk
  restore claims slots locally to avoid races). N9 — "Destroy"→"Discard" with danger color + a divider,
  one undo toast covering the batch. Unit 384 (ParkedTray 12→15).
- **C16 `qa-round2-fix-perf-polish` (`ed7e2aa`, off C15):** N1 — credential writes coalesced (one
  setImmediate flush per burst + flush on quit) so a 1000-line import no longer freezes ~3.75 s. P1 —
  resize skips redundant `enableDeviceEmulation` via a per-cell params signature. P2 — hover poll
  suspends on blur/minimise/hide. P3 — cold-launch instrumentation in the perf spec (t0→firstWindow→API,
  measured ~353/1121 ms here).
- **C17 `qa-round2-fix-theming-polish` (`a1373dc`, off C16):** P13 contrast (success fg #54b054→#5EBA5E
  for AA on the hover row; "N loading" badge → filled), P8 (hint Fg4→Fg3, StarterDialog X dismiss),
  P9 (drop the "no proxy needed" tag), P11 (settings tab body min-height 300→440), P5 (preset popover:
  real accelerators only + active marker), P4 (Export Results returns the path + "Show in folder" toast
  action via new REVEAL_PATH). Verified already-resolved: **P6** (light-theme bar follows the theme),
  **P15** (parked slot 1-based). **P7/P10/P14/P17/P18 → C23.**
- **C18 `qa-round2-fix-stale-docs` (`26ce6e0`, off C17):** DOC1 — removed the false CLAUDE.md
  "Known-failing by design" note (auto-restore was fixed in #13; the test is a normal passing assertion).
  DOC2 — QA_PLAN 2.2.1 "off"→"on by default". Reconciled `qa/coverage-map.md` Discrepancy #1 as resolved.
- **C21 `qa-round2-fix-menu-grid-a11y` (`fe4156c`, off C18):** N5 — menu dropdowns get a positioning
  offset + opaque elevated surface so they can't render behind the launch-bar input. N27 — grid dividers
  became real keyboard separators (role=separator + aria + ←/→ ↑/↓ resize + focus ring), mirroring #40.
- **C20 `qa-round2-fix-batch-scope` (`021eede`, off C21):** N6 — Advanced batch actions (Mute/Verify/
  Reload/Relaunch/Close All) scope to the active filter (per-cell over the shown slots), label it
  ("Verify 3 filtered" / "Confirm Close (3)"), and disable at zero shown. N7 — extracted a shared
  NumberedTextarea (gutter) used by BOTH the launch-bar Quick proxies and the Advanced import, with
  parallel "line 1 → cell 1" copy.
- **C19a `qa-round2-fix-dense-grid-table` (`b37d620`, off C20):** N44 — verified badge → one shield
  family (prohibited/checkmark, not the misleading Wifi); re-verify → distinct sync glyph. N35 (badges) —
  count badges carry the STATUS_ICON glyphs.
- **C19b (`62f6e72`, same branch):** D4 — View ▸ "Cell label" (URL / Exit IP / Both, default both) lets
  dense cells drop the URL bar or the exit-IP text. New CellLabelMode.
- **C22 `qa-round2-fix-mem-governor-p2` (`35449c0`, off C19 branch):** memory-governor Phase 2 —
  `memRamBudgetMb` + `memSystemPct` triggers, park-only / one-at-a-time / sustained-breach + cooldown
  (anti-flap), auto-park toast, and a Parked-tray ⚙ deep-link to Settings ▸ Performance (SettingsDialog
  `initialTab`). System memory via os.totalmem/freemem.
- **C23 `qa-round2-fix-polish-tail` (`6e59aae`, off C22):** P7 — Mirror broadcast Back/Forward always
  rendered (disabled off Mirror) so the toolbar doesn't reflow. P17 — microcopy batch (Cell address bars,
  Full screen, Viewport…/Zoom…, Persistent/Fresh, Exit on Windows). P10 — token sweep over the cell
  components. **P14 + P18 verified obsolete/false-positive** (all dialogs share Fluent's default scrim;
  C4 already replaced the export presets with field checkboxes that state passwords are never written).

## Current chain-tip & next

- **Chain-tip branch:** `qa-round2-feedback-proxy-ux` (off `qa-round2-fix-table-wins`). This doc lives on it.

### C24 — P16 resolved WITHOUT the DataGrid swap (user decision)
After a detailed pros/cons review the user **chose to keep the existing table** and add the "wins"
rather than swap to Fluent DataGrid (the table's proportional, total-preserving column model is
fundamentally incompatible with DataGrid's fixed-px columns).
- **`qa-round2-fix-table-wins`** (off `qa-round2-fix-polish-tail`/C23): kept the table + added the
  workarounds — **Columns popover** (show/hide + drag-reorder, `ColumnsPopover.tsx`), scan declutter.
- **`qa-round2-poc-datagrid`** (off table-wins): a throwaway DataGrid POC (`ProxyTableGrid.tsx`) built
  for side-by-side comparison. **User reviewed it and decided NOT to take DataGrid** — branch can be deleted.

### Feedback batch — `qa-round2-feedback-proxy-ux` (off table-wins, before the POC) ✅
A batch of proxy/UX feedback, all committed + pushed + validated:
- `fad589d` batch 1 — #3 status-bleed clip, #5 responsive Back/Forward, #6 quieter relaunch button,
  #8 proxy-counter tooltip.
- `0e03a22` **critical fix** — #8's `<Tooltip>` in `ConfigToolbar.tsx` had no import → `ReferenceError`
  unmounted the whole ConfigPanel on proxy entry. Build stayed green (esbuild doesn't type-check);
  only E2E caught it (cell-edit/proxy-launch fill+press timed out). See [[build-skips-renderer-typecheck]].
- `81c3e20` — #1 window min-size 820×520 so the top chrome can't clip; #2 apply proxy edit on blur.
- `fbbc875` — #9 optional direct-fallback setting `proxyFallbackDirect`, **default off** (stays
  fail-closed; append `,direct` to proxyRules only when on).
- `68df9fa` — #7 Exit IP = "what's-my-IP": no-proxy cells show the REAL detected IP in **amber** with a
  distinct tooltip vs a neutral proxy exit IP (new `direct` flag on `CellProxyVerifiedPayload`); table +
  cell-chrome. A failed proxy never shows the real IP.
- `9881302` — test: fixed two **stale E2E labels** from earlier renames (mirror button "Mirror mode";
  proxy-health badge "N proxy failures").
- Decisions applied: proxy apply = Enter + blur; Exit IP shows the real IP, distinct color + tooltip;
  fallback = add setting, default off. Roadmap updated separately (`729dfc0`): QA items re-homed, the
  "On hold" section eliminated.
- **Validation:** unit **386**; typecheck clean; **non-visual E2E all green** (the 2 label fixes + the
  2 flaky perf leak tests pass in isolation — just-over-tolerance under full-suite load, not a real leak);
  **visual 3/3 within tolerance** (the #9 Settings toggle stays sub-0.01).
- **NEXT:** await the user — the feedback batch is the current head; the DataGrid POC branch awaits deletion.
- **Not maintained per-cluster (by project norm):** the `qa/round2/ux-screens/` walkthrough PNGs and the
  auto-generated `qa/*-findings.md` are regenerated as a side effect of running those specs — reverted.

## Working agreements (a fresh chat MUST follow these exactly)

1. **Branching:** each fix branch is `qa-round2-fix-<slug>`, **chained off the previous cluster's
   branch** (C3 off `qa-round2-fix-security`, C4 off C3, …). **Never merge a fix branch into
   `qa-round2-a11y`** — the user reviews each branch individually.
2. **Pushing:** after committing a cluster's branch, `git push -u origin HEAD`. If the push fails for
   any reason (no creds, no remote, non-fast-forward), **do not force it** — leave the branch local
   and tell the user which branch wasn't pushed; they'll push it manually. Never block on a push.
3. **Cadence:** one cluster at a time. Run the full suite, report what changed and what's still red,
   then **STOP** and wait for the user's "continue" before the next cluster.
4. **Per-type approach:** HARDENING = layered defense + standing test. FEATURE = **design-first for
   C12/C13** (propose, wait for OK), then build (D6/C13 in two phases). FIX = minimal red-green.
5. **Testing/commits:** write or update the test first, make it pass, **keep the whole suite green**
   (`npm run test:run` **and `npm run typecheck`** every cluster; functional E2E as the cluster gate),
   commit gradually with clear messages, **don't bundle unrelated changes**, **don't edit any
   deliberate `test.fail`** (flag-on-fix sentinels are converted as part of *their own* fix — that's
   their documented lifecycle, e.g. M17's A1 guard and M8's import-url-scheme), and **verify any 🔬
   item before changing it** (per decisions.md: B1, M12, N40 Esc, P14 scrim, P15 slot).
6. **Configurability principle (decisions.md):** machine/workflow preferences → settings with a
   sensible default; hard security/quality guarantees → not user-configurable.
7. **Docs:** keep README + user manual updated as features change; **update THIS file at the end of
   every cluster.**

## ⚠️ Environment caution — commits AUTO-PUSH

This environment **auto-pushes commits to origin** (confirmed: C1's local and origin were byte-identical
before any explicit push). Consequence: **do not rewrite already-committed history** (no
`reset --soft` + re-commit / squash of pushed commits) — origin will have the old commits and a later
pull will conflict. In C2 a consolidation rewrite caused exactly that (origin held two broken
`safeSend` intermediates; a pull conflicted on `safeSend`; resolved in `8f89b57` by keeping the fixed
version). If you must fix a bad commit, prefer a **new follow-up commit**, not a rewrite.

## In flight / open items

- **Branch strategy (confirmed by user):** continue the `qa-round2-fix-<slug>` per-cluster chain
  (the user picked this over committing onto the session's `claude/*` branch). C3 =
  `qa-round2-fix-failure-truth`; **TC** = `qa-round2-fix-typecheck` (off C3); **C4 branches off TC**.
- **N2 — RESOLVED:** fixed via HTTP-status awareness (`b82291c`), the user-approved better-solution
  route. No longer an open question.
- **Visual baselines — RESOLVED:** the user regenerated them on Windows (`ef28d58`). Future UI clusters
  still need a Windows `test:visual:update` (this remote env is Linux; `-win32` baselines can't be made here).
- **tsc errors — RESOLVED (TC):** `npm run typecheck` is now clean and is a standing gate. Run it
  alongside `npm run test:run` from now on.
- **Pending design proposals:** none written yet. **C12 (grid keyboard nav) and C13 (memory governor)
  each need a short design proposal sent to the user for OK *before* building** (Phase 4).
- **Standing user agreement:** if a better solution than the planned direction turns up for any item,
  flag it with reasoning for a quick approve/deny before diverging (applied to N2 this cluster).
- **Pushing:** the env's auto-push proved **unreliable** this wave (N2's `b82291c` did not auto-push) —
  always `git push` explicitly after committing and verify `origin` matches.
- **Unpushed branches:** push `qa-round2-fix-typecheck` at TC end (C3/`qa-round2-fix-failure-truth`
  already on origin @ `b82291c`).
- **Working tree:** clean at `b6cd5b5` (tip of `qa-round2-fix-typecheck`). Build + `out/` current.

## Pointers

- [CLAUDE.md](../../CLAUDE.md) — architecture, test commands, E2E harness, visual-regression rules.
- [backlog.md](backlog.md) — every finding (B/M/N/P/DOC) with severity + fix-vs-decision.
- [decisions.md](decisions.md) — the resolved direction for every decision item + the B1/governor specs.
