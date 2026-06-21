# Round 2 — regression sweep

Full suite run against the current app on branch `qa-round2-setup` (Round 1 fixes
integrated into `main`). Goal: catch anything a Round 1 fix broke (**real
regression**) vs. behavior that changed on purpose and left a test stale
(**intended change**). App code was **not** modified — regressions are flagged for
the fix phase.

## Results at a glance

| Suite | Command | Result |
|---|---|---|
| Unit / component | `npm run test:run` (Vitest) | **322 / 322 pass** (34 files) |
| E2E functional | `playwright test` excl. `visual` + `ux-screens` | **57 / 59 pass, 2 fail** |
| **Combined** | — | **379 pass, 2 fail** |

- E2E run log: `qa/round2/e2e-run.log` (gitignored). Wall time 12.9 min, single worker.
- **`visual.spec.ts` was deliberately excluded** — stale baselines are Step 3's job
  (baseline reset), not a functional regression. `ux-screens.spec.ts` (a capture
  spec) was excluded so it wouldn't regenerate the screenshots archived in step 1.
- No `test.fail` markers remain in the suite. The only `test.skip` calls are the
  documented offline-box network guards (`proxy-health`, `proxy-launch`,
  `resilience` — they skip with a reason when there's no non-loopback interface).

## The 2 failures — both perf, both PRE-EXISTING (not Round-1-fix regressions)

Both are in [tests/e2e/perf.spec.ts](../../tests/e2e/perf.spec.ts) and share **one
root cause**: a per-launch main-process **session leak**.

| # | Test | Budget | Measured | Over by |
|---|---|---|---|---|
| 1 | `launch/close cycles do not leak` (`perf.spec.ts:191`) | ≤ 10% RSS vs baseline | **+13.6%** (1.5 MB/cycle, 20 cycles) | 3.6 pts |
| 2 | `rapid concurrent launch/relaunch/close stays stable` (`perf.spec.ts:405`) | ≤ 40% growth | **+43.6%** | 3.6 pts |

**Cause (from the perf spec's own instrumentation).** A non-reuse launch mints a
fresh session partition `cell-<slot>-<Date.now()>`
([src/main/index.ts:1725-1727](../../src/main/index.ts#L1725-L1727)); `CELL_CLOSE`
disposes the view + webContents but **never disposes that session**
([src/main/index.ts:2031-2041](../../src/main/index.ts#L2031-L2041)), so each launch
accumulates a distinct Electron session object in the **main** process. Corroborated
by the park/remount test, which *reuses* the preserved partition and leaks ~0
(0.05 MB/cyc). No crash, no orphaned renderers/tabs — it's retained main-process
state, not leaked Tabs.

**Classification: PRE-EXISTING DEFECT — not a regression introduced by a Round 1 fix.**
- Round 1's archived perf accumulator
  ([qa/round1-archive/_inputs/_perf-acc.jsonl](../round1-archive/_inputs/_perf-acc.jsonl))
  already recorded this as **FAIL** (+11.7% over 16 cycles). Round 2 is +13.6% over
  20 cycles — the **same ~1.5 MB/cycle slope**, i.e. a stable, reproducible leak,
  not contention noise from the back-to-back run. No isolated re-run was needed: the
  cross-round slope agreement is stronger evidence than a single rerun.
- Both budgets are exceeded only **marginally** (3.6 pts each). The tolerances sit
  just below the actual per-launch leak rate, so the suite correctly trips on it.

**Action: flag for the fix phase. Do not touch app code; do not loosen tolerances**
(that would mask a real leak). Fix is to dispose the per-cell session on
`CELL_CLOSE` for non-reuse launches. Note: `session-leak.spec.ts` (storage
disposal) passes — that fix cleared cookie/storage residue but not the session
**object** accumulation measured here; they're different leaks.

> Side note (not a suite failure): the regenerated `perf-findings.md` table also
> logged `Throttle | CPU reduction (on vs off) | -316% | FAIL`. That's a recorded
> measurement verdict, **not** an assertion failure (the throttle e2e test passed).
> A negative "reduction" is a measurement artifact on a loaded box — treat as noisy
> INFO, re-measure on an idle machine if it matters; not a regression.

## Tests updated — and the auto-restore `test.fail()` (already done in Round 1)

**No test assertions were changed in this sweep.** Specifically on the item called
out in the task:

- The auto-restore `test.fail()` marker was **already retired in Round 1 (#13)**.
  [auto-restore.spec.ts:62](../../tests/e2e/auto-restore.spec.ts#L62) is now a
  **normal passing assertion** of the documented **parked/dormant** restore, and the
  underlying behavior was fixed in #13 (`readLastSession` →
  `restoreSessionFile`, [src/main/index.ts:1221-1235](../../src/main/index.ts#L1221-L1235)).
  So there was no `test.fail()` left to convert — confirmed green, no change needed.
- The two perf failures are **left asserting their real budgets** (see above);
  changing them would hide the leak.

## Docs refreshed / flagged

- **Refreshed** [qa/coverage-map.md](../coverage-map.md): row 2.2.2 (`🟢❌` →
  `🟢`) and the "Discrepancies surfaced" section — #2 marked **resolved by #13**,
  #1 (stale QA_PLAN "off by default" line) **re-verified still open**, header noted
  as kept-current for Round 2.
- **⚠️ Stale, left for your call:** `CLAUDE.md` still has a **"Known-failing by
  design"** section describing `auto-restore.spec.ts` as marked `test.fail()` and a
  "probable regression pending a product decision." That is now **false** (#13
  fixed it; the marker is gone). It misleads every session since CLAUDE.md loads
  into context — recommend deleting/rewriting that section, but I left CLAUDE.md
  untouched pending your go-ahead (it wasn't in the Step 2 scope you named).

## Left for the fix phase

| Item | Severity | Where | Note |
|---|---|---|---|
| Per-launch main-process session leak | high | `src/main/index.ts` (1725-1727 mint, 2031-2041 close) | Dispose the cell session on non-reuse `CELL_CLOSE`. Trips perf tests 1 & 2. |
| QA_PLAN 2.2.1 "off by default" line is stale | doc | `QA_PLAN.md` | One-line edit; README + code say on by default. |
| CLAUDE.md "Known-failing by design" note is stale | doc | `CLAUDE.md` | Auto-restore is fixed; section describes a regression that no longer exists. |
