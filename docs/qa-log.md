# Panoptly — QA Log

The single running record of QA work on Panoptly: what's queued, where we are right now,
and everything that's been done (newest first). This replaces the old `qa/` findings tree
and `QA_PLAN.md`, both of which predated the design refresh.

How to use it: add new items to the top of **Done** as they land, and move the
**▶ YOU ARE HERE** marker down to the current point so the boundary between future and
past stays easy to scroll to.

---

## Up next / backlog

- **E2E reconciliation** — the Playwright suite still reflects the pre-redesign UI; needs a
  pass to match the current app (selectors, flows, states).
- **Visual-baseline regen** — accumulated within-tolerance drift plus the changes this round
  (import-sheet column swap, governor panel, select-mode placeholder fix, settings cred/guide
  sections) AND the new parking UI (the in-grid parked card + the Launch dropdown menu). Do one
  clean regen pass together.
- **macOS packaging** — the app runs on macOS, but there's no `mac` electron-builder target /
  signing pipeline yet.
- **`baseUrl` deprecation (TS 7.0)** — `tsconfig.web.json:11` still uses `compilerOptions.baseUrl`,
  which TypeScript 5.5+ flags as deprecated ("will stop functioning in TypeScript 7.0"). The
  `@/*` and `@renderer/*` path aliases depend on it. Real fix: drop `baseUrl` and make the
  `paths` self-contained (they resolve relative to the tsconfig in modern TS), so the aliases
  keep working without the deprecated option; `"ignoreDeprecations": "6.0"` is only a stopgap.

## ▶ YOU ARE HERE — 2026-06 · `design-refresh/10.0-qa-parking-rework` (off main; the electron upgrade is merged)

Everything below this line is done. Everything above is queued.

---

## Done (newest first)

### design-refresh/10.0-qa-parking-rework — current branch
- **Parking rework** — parked cells now stay in the grid (keep-in-place) instead of vanishing
  into the rail. Built and verified in phases:
  - Park **reason** captured end-to-end (manual / governor cap / governor pressure / restored).
  - **Keep-in-place** slot model — `cellOrder` / `cellCount` / `nextSlotIndex` / `buildGridState`
    treat a parked cell as holding its slot; grid-state emits a `parked` tile with label, host,
    last URL, reason, and partition.
  - In-grid **parked card** — icon + name + host + "why parked" line + Activate / Delete.
    Activate remounts the cell into its slot; Delete drops the session after an Undo window.
  - The Launch split-button dropdown is now a **menu**: Activate parked (N) / Delete parked (N) /
    Reset grid… (kept red, behind the confirm).
  - **Inspector** parked view (SLOT + PARKED + reason + proxy + Activate / Delete).
  - **Removed** the workspace rail's PARKED section and its restore/discard/undo machinery.
  Verified: typecheck green, build clean, 394 unit tests pass (swapped the obsolete rail test for
  a parked-card test), and runtime smokes confirm park holds the slot (`state:'parked'`) and
  Activate remounts to live. _Pending:_ visual-baseline regen for the parked states + Launch menu
  (needs a display) — folded into the Visual-baseline-regen backlog item.

### design-refresh/10.0-qa-electron-42-upgrade — merged to main
- **Electron upgrade (security)** — bumped `electron` 36.9.5 → 42.5.0 and `electron-builder`
  25 → 26.15.3, clearing all 10 high-severity `npm audit` findings (the Electron advisories
  and the `tar`/`cacache`/`node-gyp` chain under electron-builder); `npm audit` now reports 0
  and the install deprecation warnings collapse to one. Compile-verified: typecheck green,
  build succeeds, 394 unit tests pass. **Runtime smoke-test passed** — the built app boots
  under electron 42 and the renderer window loads (CDP shows the page target, no crash, clean
  stderr). _Still pending:_ full cell-lifecycle exercise (launching proxied WebContentsView
  cells) + visual-baseline regen — folds into E2E reconciliation (needs a display).
  - **Known issue — "Electron uninstall" on `npm run dev`/launch.** Bumping electron can leave
    the binary un-downloaded: if the app is running during `npm install` the binary copy fails
    `EBUSY` and a retry "succeeds" without re-running electron's postinstall, so there's no
    `node_modules/electron/dist/electron.exe` or `path.txt`. The build still works (it only
    bundles), but electron-vite's `getElectronPath` throws `Error: Electron uninstall` at launch.
    **Fix:** close any running app, then `node node_modules/electron/install.js` (or reinstall
    with the app closed) to fetch the binary. Verify with `electron --version` → `v42.5.0`.
- **Typecheck failures (fixed)** — the ~121 errors were the stale electron-36 install shipping
  no `electron.d.ts`; the upgrade restores the types. Also fixed a real latent bug (App.tsx
  redeclared a stale `MenuId` that diverged from `AppShell.MenuId` post-redesign — now imports
  it) and excluded `__tests__`/`test-setup` from the production tsconfigs (co-location had
  pulled them in). `npm run typecheck` is green again and usable as a gate.

### qa-round3 — design-refresh/10.0-qa-round3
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
