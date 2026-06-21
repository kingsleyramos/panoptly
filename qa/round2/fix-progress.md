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
| **C4** | Workspace persistence model (D2) | FIX | M9, M10, N38 | ⬜ not started ← **NEXT** |
| **C5** | Throttle removal (D7) | FIX (removal) | M14, N18, N39 | ⬜ not started |
| **C6** | Settings & menu structure | FIX | N5, N10, N12 (D5), N11, N13, N30, N31, N45 | ⬜ not started |
| **C7** | Terminology & naming | FIX | M13, N28, N29, N32, N33, N34, N36, N37 | ⬜ not started |
| **C8** | Launch bar, proxy entry & batch scope | FIX | M2 (D11), M3, N6, N7, N8, N43 | ⬜ not started |
| **C9** | Dense grid & cell-chrome | FIX | M11 (D4), N35, N40, N44, P12, P16 | ⬜ not started |
| **C10** | A11y semantics & keyboard | FIX | M18, M19, N4, N15, N16, N27 | ⬜ not started |
| **C11** | Contrast & color | FIX | M15, M16, N3, N14, N41, N42 | ⬜ not started |
| **C12** | Grid keyboard nav (D10) | FEATURE (design-first) | N25, N26 | ⬜ not started |
| **C13** | Memory governor (D6) | FEATURE (design-first, phased) | N20 | ⬜ not started |
| **C14** | Crash auto-recovery (D8) | FEATURE | N17 (pairs with M4) | ⬜ not started |
| **C15** | Parked bulk actions (D9) | FEATURE | N24 (+ N9 prereq) | ⬜ not started |
| **C16** | Perf polish | FIX | N1, P1, P2, P3 | ⬜ not started |
| **C17** | Theming & visual polish | FIX | P4, P5, P6 (D12), P7, P8, P9, P10, P11, P13, P14, P15, P17, P18 | ⬜ not started |
| **C18** | Stale docs (D13) | FIX | DOC1, DOC2 | ⬜ not started |

Phase order: **C1–C3** regressions+hardening → **C4–C9** workspace/IA → **C10–C11** a11y →
**C12–C15** features → **C16–C18** polish.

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
- **Branch:** `qa-round2-fix-failure-truth` (tip `49fcccf`). **Chained off `85d7b2f`** (the handoff-doc
  commit, which sits on `qa-round2-fix-security` @ `8f89b57`). This is the current chain-tip.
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
- **N2 — investigated, NO code change (recommend accepting / optional follow-up).** The symptom only
  bites when a cell routes through a proxy that returns an *error page* (502/504) for a dead target —
  which Chromium *loads successfully*, so there's no failure to flag (and the cell legitimately shows
  a page). Direct dead URLs already surface as `dead` (real error codes via `wireLoadErrorCapture`).
  A `loadURL.catch` fix proved unreliable (no rejection in the proxy-error-page case) and a robust
  nav-lifecycle fix risks false "dead" flags on redirects — beyond a minimal FIX. Left documented as
  a known limitation in `resilience.spec.ts` (records + flags it).
- **Verified:** unit **354/354**; functional E2E **97/97** (95 passes + the 2 documented `test.fail`
  sentinels N15/M18 failing-as-expected). Zero new tsc errors introduced (see open items).
- **⚠️ Visual baselines NOT regenerated** — this session ran on **Linux**; the `visual` suite is
  Windows-baselined (`-win32`) and can't be validated here. C3 changed UI (crashed badge, dead-cell
  recovery buttons, edited-row Relaunch, StarterDialog proxy textarea, MissingCreds warning line), so
  the baselines need `npm run test:visual:update` **on Windows** + committing the regenerated PNGs.

## Current chain-tip & next

- **Chain-tip branch:** `qa-round2-fix-failure-truth` @ `49fcccf` (chained off `85d7b2f`).
- **Next cluster:** **C4 — Workspace persistence model (D2, FIX)** → M9, M10, N38. Branch it as
  `qa-round2-fix-<slug>` **off `qa-round2-fix-failure-truth`** (the chain-tip).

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
5. **Testing/commits:** write or update the test first, make it pass, **keep the whole suite green**,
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
  `qa-round2-fix-failure-truth`; C4 branches off it.
- **N2 needs a product call:** accept the documented no-fix (recommended) OR commission a heavier
  nav-lifecycle fix as a standalone follow-up (see the C3 detail above for why a quick fix is unsafe).
- **Visual baselines stale for C3's UI changes** — regenerate on Windows (`npm run test:visual:update`)
  and commit the PNGs. Cannot be done on this Linux box.
- **Pre-existing tsc errors at the tip (NOT introduced by C3):** `tsc --noEmit` reports 1 in
  `tsconfig.web.json` (`CellChrome.tsx` reload `onContextMenu (e)` implicit-any) and 4 in
  `tsconfig.node.json` (`index.ts` `screenScaleFactor` ×2, `clearStorageData 'caches'` ×2). tsc is
  **not** in the test pipeline (vitest transpiles, build uses esbuild), so these never gated the suite.
  All confirmed present on the clean chain tip via stash+tsc. Optional one-pass cleanup if desired.
- **Pending design proposals:** none written yet. **C12 (grid keyboard nav) and C13 (memory governor)
  each need a short design proposal sent to the user for OK *before* building** (Phase 4).
- **Standing user agreement:** if a better solution than the planned direction turns up for any item,
  flag it with reasoning for a quick approve/deny before diverging (applied to N2 this cluster).
- **Unpushed branches:** none expected — `qa-round2-fix-failure-truth` pushed at C3 end.
- **Working tree:** clean at `49fcccf`. Build is current; `out/` reflects the chain-tip.

## Pointers

- [CLAUDE.md](../../CLAUDE.md) — architecture, test commands, E2E harness, visual-regression rules.
- [backlog.md](backlog.md) — every finding (B/M/N/P/DOC) with severity + fix-vs-decision.
- [decisions.md](decisions.md) — the resolved direction for every decision item + the B1/governor specs.
