# Panoptly — QA Log

The single running record of QA work on Panoptly: what's queued, where we are right now,
and everything that's been done (newest first). This replaces the old `qa/` findings tree
and `QA_PLAN.md`, both of which predated the design refresh.

How to use it: add new items to the top of **Done** as they land, and move the
**▶ YOU ARE HERE** marker down to the current point so the boundary between future and
past stays easy to scroll to.

---

## Up next / backlog

Worked top-down in this priority order.

- **Electron upgrade (security)** — the 10 high-severity `npm audit` findings are all in
  Electron `^36.9.5`; the fix is `electron@42` (a 6-major-version jump). Needs a dedicated
  branch: handle WebContentsView/session API changes, re-run the full suite, regenerate visual
  baselines. The production runtime audit (`npm audit --omit=dev`) is otherwise clean.
- **Build-tooling deprecation warnings** — the `npm install` warnings (inflight, npmlog, glob,
  rimraf, tar, gauge…) are transitive deps of `electron-builder@25`; cosmetic (dev-only, not
  vulnerabilities). Bumping electron-builder to the latest major would clear most.
- **Typecheck failures** — `npm run typecheck` reports ~121 errors, almost all in `src/main/**`
  and `src/preload/**`: `electron` resolves with no declaration file (the stale local Electron
  install — its `path.txt` is stale), which cascades into ~113 follow-on errors in
  `src/main/index.ts`, plus a stray implicit-`any` param. The build (electron-vite) and the
  unit suite pass regardless, so this isn't caught by CI today. Fix the electron-types
  resolution (and the implicit-`any`) so `typecheck` is green and usable as a gate again.
- **Parking rework** — parked cells stay in the grid in a "Parked" state (never removed);
  add the Parked cell screen; drop the rail's Parked section; Launch-button dropdown becomes
  a menu (Activate parked / Delete parked / Reset, Reset kept as the red button). _Planned._
- **E2E reconciliation** — the Playwright suite still reflects the pre-redesign UI; needs a
  pass to match the current app (selectors, flows, states).
- **Visual-baseline regen** — accumulated within-tolerance drift plus the changes this round
  (import-sheet column swap, governor panel, select-mode placeholder fix, settings cred/guide
  sections). Do one clean regen pass together.
- **macOS packaging** — the app runs on macOS, but there's no `mac` electron-builder target /
  signing pipeline yet.

## ▶ YOU ARE HERE — 2026-06 · `design-refresh/10.0-qa-round3`

Everything below this line is done. Everything above is queued.

---

## Done (newest first)

### qa-round3 — current branch
- **Test co-location** — moved the Vitest unit/component suite from `src/test/**` into
  co-located `__tests__/` folders next to the code under test (the RTL/Jest convention);
  `setup.ts` → `src/test-setup.ts`. Updated the vitest include/setup globs and the docs.
  All 394 tests still green from the new layout.
- **QA-docs cleanup** — deleted the stale `qa/` tree (now `.gitignore`d so the deferred E2E
  collectors don't re-track regenerated artifacts) + `QA_PLAN.md`; started this log; full
  comment readability pass across the source incl. the CSS modules (stripped every remaining
  plan-code prefix, rewrote terse/stale comments, dropped dead Fluent-token references).
- **Status bar / memory governor** — clearer, consistent copy: "running"/"parked" instead of
  "awake"; fixed the inverted WebRTC label; the governor panel no longer shows invented
  values when disabled; tooltips for Fail-closed and the WebRTC guard.
- **Parked-cell UX** — optimistic discard, a "Restoring…" spinner, staggered restore so the
  UI stays responsive, and an undo toast for both restore and discard.
- **Launch modal + Exit IP** — removed the duplicate-row flagging; swapped Proxy/URL column
  order; reliable direct-cell Exit IP (fetched once and reused); the inspector always lists
  Exit IP.
- **Credential store** — moved its status out of the workspace rail into Settings, with a
  detailed section in the F1 guide.
- **User guide** — moved out of the view bar to a link at the bottom of Settings (separate
  modal, not merged).
- **Toolbar** — icon-only Verify/Reload/Mute-all with "all cells" tooltips; Reload-all becomes
  a cancel (X) while cells load; full-screen moved out of the window-control cluster into the
  toolbar; Settings/full-screen order.
- **Icons** — replaced the remaining Unicode glyphs with lucide; centralized every icon in a
  semantic `ui/icons` registry (swap any icon in one place).
- **DR-3** — rewrote the F1 user guide to match the redesigned UI.
- **`dev:devtools`** — cross-platform env var (now opens devtools on macOS).
- **BEM stage 6** — split mixed `noDrag` styles, converged the bordered icon buttons, and
  finished BEM coverage (toast module); regenerated visual baselines for the seeded states.

### qa-round2 — merged to `main`
- The design-gap / fidelity backlog: Launch "Launch from list" sheet, grid-sizing steppers +
  scroll direction, inspector nav, settings defaults, editable placeholder names, reorderable
  Columns modal, table add-row, hover/selection visuals, unified bulk bar, light-mode table
  surfaces, native-view inset off the cell border, and the inline-styles → BEM rename.

### qa-round1 — merged to `main`
- First post-redesign QA round: scope-bar visibility, toolbar styling, grid-sizing menu, table
  edits, import sheet, collapsed rail/inspector, Settings, search, resizable panels, split view.

### Design refresh (stages 0–9, 8.5, 8.6, 8.9) — merged to `main`
- The Fluent → custom design-system migration: tokens + theme bridge, the primitive component
  kit, app shell / rail / inspector / table / dialogs, de-Fluent, the 3-mode N-decoupled grid
  layout, split view, and the token refresh.
