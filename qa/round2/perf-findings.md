# Round 2 — performance & resilience analysis

Scope: re-verify the Round-1 perf/resilience fixes held, fault-inject + sample the
**new "A" code paths** (workspace store, proxy-pool store, OS-keychain credential
store, missing-creds / reopen-on-startup restore), and — beyond pass/fail —
**analyse where performance and recovery can be improved**, with root cause and an
impact-ranked recommendation for each. No app code was changed; everything here is
measurement, fault-injection, and analysis. Recommendations feed the backlog —
**not implemented here**.

**Method.** Offline E2E harness (`tests/e2e/`, `workers:1`, per-run isolated
`userData`). Per-process RSS/CPU via `app.getAppMetrics()` over
`electronApp.evaluate()`. Process buckets: **Browser** = main, **GPU**,
**Utility** = network/util, **Tab** = renderers (main window + one per cell).

**Specs run.**
- `perf.spec.ts` + `resilience.spec.ts` + `session-leak.spec.ts` — regression
  re-run. Config `SUSTAIN=2.0 min @15s · cells=30 · cycles=20 · leak-tol=10% ·
  ceiling=+20%`. Result: **13 passed, 2 failed** (both perf, the session-object
  leak — see §1). Raw: `qa/round2/perf-regression-run.log`, generated table:
  `qa/perf-findings.md`.
- **New:** [`store-resilience.spec.ts`](../../tests/e2e/store-resilience.spec.ts)
  — 7 tests over the A stores (corrupt workspace/pool files, keychain
  unavailable, malformed/large pool import, reopen-with-missing-credential,
  corrupt last-session, store-op memory loop). Result: **7 passed**. Raw:
  `qa/round2/store-resilience-run.log`.

---

## TL;DR — verdicts

| Area | Verdict |
|---|---|
| **#4 per-launch leak** | **Partially fixed.** Storage residue is gone (cookies cleared on close, `session-leak.spec` passes), but the **session-object** RSS leak persists: **+14.8 % / 1.8 MB per launch-close cycle**, +42.7 % under rapid spam. Two perf tests still fail. |
| **#5 renderer-crash recovery** | **Held.** Crash → `crashed` status, app + sibling cells survive. (No *auto*-recovery — see §4.) |
| **#2 malformed-restore data loss** | **Fixed & held.** Validate-before-destroy preserves the live grid. |
| **#9 silent save failure** | **Fixed & held.** Failed write surfaces an error dialog. |
| **#45 throttle-inactive CPU win** | **Not demonstrable.** Mechanism (CDP `setCPUThrottlingRate=4`) is wired + unit-tested, but no automated run has ever shown a CPU reduction; this run measured renderer CPU *rising* with throttle on (see §3-D). |
| **New A stores (workspace/pool/keychain/restore)** | **Robust to faults.** Corrupt files degrade to empty + recover; keychain-absent writes no cleartext; malformed imports tolerated; reopen-with-missing-cred prompts correctly. One new perf issue: **3.75 s main-thread stall on a 1000-line credentialed import** (§2). |

---

## 1) Regression check

### 1a. #4 — per-launch session leak: storage fixed, session object NOT

Round 1 added `disposeCellSession()` ([index.ts:582](../../src/main/index.ts#L582)),
called on `CELL_CLOSE` ([index.ts:2308](../../src/main/index.ts#L2308)) and relaunch
([index.ts:1971](../../src/main/index.ts#L1971)). It does
`clearCache()` + `clearStorageData()`. That **cleared the storage residue** —
`session-leak.spec.ts` passes (a closed non-reuse cell's cookie jar is empty:
`before=[isoCookie,leakC] after=[]`).

But the **headline RSS leak it was meant to stop is still there:**

| Cycle test | Round 1 | Round 2 (this run) | Budget | Verdict |
|---|---|---|---|---|
| Launch/close ×20 (empty-grid RSS vs base) | +18.0 % (2.3 MB/cyc) | **+14.8 % (1.8 MB/cyc)** | ≤10 % | **FAIL** |
| Rapid spam (growth after close-all) | +41.6 % | **+42.7 %** | ≤40 % | **FAIL** |
| Park/remount ×20 (reuses the partition) | +3.3 % | +5.2 % (0.4 MB/cyc) | ≤10 % | PASS |

**Root cause (unchanged, now precisely localised).** A non-reuse launch mints a
**unique** partition name `cell-<slot>-<Date.now()>`
([index.ts:1963](../../src/main/index.ts#L1963)). `clearStorageData()` empties that
session's *contents*, but Electron keeps the **`Session` object itself**
(registered by name, with its network/cache backing) resident in the main process
for the app's lifetime — there is no public "destroy session" API. So every launch
adds one more distinct, un-reclaimable session object (~1.8 MB). The park/remount
path leaks ~0 precisely because it **reuses** the preserved partition (one session,
reused), proving the mechanism.

**Why the Round-1 fix didn't catch it:** it attacked *storage contents*, not
*session-object count*. They are different leaks; the regression report predicted
exactly this.

**Recommendation (R1, see ranked list).** Stop minting a unique name per launch.
Reuse a **bounded** partition per slot — `cell-<slot>` (in-memory, non-persistent)
— and rely on `clearStorageData()` for between-launch isolation instead of a new
name. That caps the live session count at *grid size* instead of *total launches
ever*. (If true cross-launch isolation by name is required, recycle from a small
fixed pool, e.g. `cell-<slot>-<n mod 2>`.)

### 1b. Crash / fault recovery — held

All resilience observations PASS except the one **pre-existing** medium finding
(failed *page load* leaves a cell showing `live`). Specifically re-confirmed:

- **Renderer crash** → cell `crashed`, app responsive, sibling `live`
  (`wireCrashDetection`, [index.ts:486](../../src/main/index.ts#L486)).
- **Proxy dies mid-session** → verify `dead`/`network`, relaunch recovers.
- **Malformed `version:1` restore** → grid intact (validate-before-destroy,
  [index.ts:1152](../../src/main/index.ts#L1152)) — the #2 data-loss fix held.
- **Save disk failure** → error dialog shown, grid intact — #9 held.

---

## 2) New code paths — fault injection + sampling (all green, one perf flag)

New spec [`store-resilience.spec.ts`](../../tests/e2e/store-resilience.spec.ts):

| Scenario | Fault | Observed | Verdict |
|---|---|---|---|
| Corrupt `workspaces.json` | 5 malformed payloads | each → `list=[]`; save overwrites & round-trips; responsive | PASS |
| Corrupt `proxy-pools.json` | 4 malformed payloads | each → `list=[]`; save recovers; responsive | PASS |
| **Keychain unavailable** | `isEncryptionAvailable()→false` + credentialed pool save | `.enc` **not written**; **no cleartext** in pool file; pool saved endpoint-only; responsive | PASS |
| Malformed shared import | 8 junk lines | tolerated (unparseable kept verbatim), no throw | PASS |
| **Large import** | 1000 credentialed lines | completes but **3750 ms main-thread block** | INFO → finding |
| Reopen w/ missing credential | restore shared file (user, no keychain pw) | cell back **parked**; flagged missing; cleared after re-entry | PASS |
| Corrupt `last-session.json` | truncated JSON, restore-on-startup on | `getLast` → null (clean start), never threw | PASS |
| Store-op memory loop | 200× snapshot/list/list/missingCreds (+restore/10) | RSS 449→492 MB (**+9.7 %**, within 15 % tol) | PASS |

**The stores are genuinely robust:** every `load()` is `try/catch → []`, every
`persist()` is best-effort, and `credStore` refuses to write without a backend —
verified, not just asserted. The keychain-absent path is the security-critical one
and it behaves: **no credential ever hits the disk in cleartext.**

**New finding — large credentialed import freezes the UI (3.75 s / 1000 lines).**
Root cause is **per-credential disk writes**: `savePool → redactLines` calls
`resolveProxyCreds` per line ([proxyPoolStore.ts:57](../../src/main/proxyPoolStore.ts#L57))
→ `rememberCred` → **`persist()` on every distinct credential**
([credStore.ts:54](../../src/main/credStore.ts#L54)). Each `persist()` does a full
`safeStorage.encryptString(JSON.stringify(whole cache))` + synchronous
`writeFileSync`. So a 1000-line paste does ~1000 synchronous encrypt-and-write
passes over an ever-growing blob — roughly O(n²) bytes, all on the main thread, so
the window is frozen for the duration. (The store-op loop's +9.7 % is within
tolerance and attributable to the 20 `destroyAllActive`+rebuild restore
round-trips it runs; not flagged.)

---

## 3) Performance analysis — the 30-cell workload

### Measured baseline & scaling

| Metric | Value |
|---|---|
| Idle RSS (empty grid, 4 procs) | **347 MB** — Browser 93 · GPU 105 · Utility 46 · Tab 104 |
| 30-cell RSS at launch | **3061 MB** |
| **Per-cell delta** (linear) | **~90 MB/cell** |
| Sustained plateau (2 min, 30 cells) | 3159 MB, tail slope **0.3 MB/min** (flat) |
| Close-all reclaim (12 cells) | **91 %** of the launch delta, 0 orphan renderers |
| Staggered 18-cell launch overshoot | +0.7 % (no transient spike) |

**Steady-state memory is healthy:** it plateaus, doesn't climb, and frees on
close. The scaling story is simply **~90 MB × cells + ~340 MB fixed Chromium
base** → a 30-cell grid is **~3 GB**, and each cell is a full renderer process.

### A — Per-cell memory is the dominant 30-cell cost · root: one renderer per cell · **impact High / effort L–XL**

90 MB/cell is intrinsic to the architecture (one `WebContentsView` + renderer +
session per cell, [index.ts:1982](../../src/main/index.ts#L1982)). At 30 cells the
user is at ~3 GB and 30+ processes — fine on a 16 GB box, tight on 8 GB. There is
no cheap win (it's how Chromium isolates), but two levers reduce *felt* pressure:
1. **Park aggressively / cap live cells.** Parked cells cost ~0 (park/remount
   leaks nothing); a "max N live, rest parked" mode would bound peak RSS. **Low
   effort, high value.**
2. Document a recommended ceiling and surface a soft warning past ~20 live cells.

### B — The session-object leak (§1a) is the one *unbounded* growth · root: unique partition per launch · **impact High / effort M**

Distinct from the per-cell *steady* cost: this one **never plateaus** across a long
session of launch/relaunch/close. A heavy user churning proxies all day will see
RSS climb ~1.8 MB per launch indefinitely. **This is the single highest-value perf
fix** because it's the only measured *unbounded* leak. Fix = R1 above.

### C — Cold launch · root: fixed Chromium init · **impact Medium / effort S (instrument first)**

Not directly instrumented by the harness (the fixture waits for the API bridge but
doesn't time it). From the idle footprint the cold cost is dominated by Chromium
init (Browser+GPU+Utility+first renderer ≈ 340 MB) — fixed and largely
unavoidable; the window is already shown only on `ready-to-show` to avoid a white
flash ([index.ts:1422](../../src/main/index.ts#L1422)). **Recommendation:** add a
`t0→firstWindow→API-ready` timing to the perf spec so cold launch becomes a tracked
metric; until then it's not a known bottleneck. Low confidence it's a problem.

### D — Throttle-inactive: still cannot be shown to help · root: unclear (mechanism wired, measurement negative) · **impact Medium / effort M**

The #45 fix replaced the no-op `setFrameRate` with CDP
`Emulation.setCPUThrottlingRate: 4` on idle cells
([index.ts:826](../../src/main/index.ts#L826)); the decision logic is unit-tested
([throttle.ts](../../src/shared/throttle.ts)). **But the E2E measurement has never
demonstrated a CPU win:** Round 1 −1 %, Round-2-setup −316 %, this run **−294 %**
(GPU 13→13 %, renderer **8→70 %** with throttle *on*). Three runs, zero reductions,
and this one shows renderer CPU *rising sharply* with throttling enabled.

Two non-exclusive explanations: (a) measurement noise — `percentCPUUsage` is noisy,
the app's own 2 s stats timer also samples, and this test ran 5th after four heavy
memory tests on a loaded box; (b) **real overhead** — attaching a CDP debugger to
every idle cell and running the CPU-throttle emulation may cost more than it saves
on visible (non-occluded) views. Both are plausible; the data can't separate them.

**Recommendation:** (1) re-measure on an **idle** machine in isolation
(`playwright test perf -g throttle`), and (2) instrument the *active* cell's
responsiveness, not just aggregate CPU, to confirm the feature delivers its real
goal (keeping the focused cell smooth). If it still shows no benefit, reconsider
whether the per-cell debugger attach is worth its overhead. This is as much a
**measurement-quality gap** as a perf finding — today the feature's value is
unproven.

### E — Two always-on main-process timers · root: polling · **impact Low / effort S**

- **Cell-hover poll every 50 ms** ([index.ts:1374](../../src/main/index.ts#L1374)):
  `getCursorScreenPoint()` + rect hit-test, 20 Hz, regardless of activity.
- **Stats poll every 2 s** ([index.ts:1054](../../src/main/index.ts#L1054)):
  `getAppMetrics()` (all processes) + `getOSProcessId()` per cell.

Neither is a measured bottleneck, but the 50 ms cursor poll runs forever even when
the window is unfocused/minimised. **Recommendation (cheap):** suspend the hover
poll on `blur`/`hide`, resume on `focus`/`show`; coalesce with the stats tick.

### F — Compositing / render cost at large grids · root: native WebContentsView compositing + per-cell emulation re-sync on resize · **impact Medium / effort M**

Cells are native `WebContentsView`s composited by Chromium's browser process (not
renderer screenshots), so paint scales with total visible pixels, not cell count
per se. The cost that *does* scale with cell count is **`layoutAllCells()`**: on
every resize it calls `setBounds` **and `syncCellEmulation()` (device-metrics + zoom
re-sync) for all 30 cells** ([index.ts:405-419](../../src/main/index.ts#L405-L419)).
Resize is debounced to 8 ms ([index.ts:1463](../../src/main/index.ts#L1463)), so a
drag fires this 30× every 8 ms — each `syncCellEmulation` round-trips to a renderer.
Not measured as janky here, but it's the most likely source of resize lag at 30
cells. **Recommendation:** skip `syncCellEmulation` when a cell's *size class*
hasn't changed (only viewport-scale-affecting deltas need a re-sync), or debounce
the emulation re-sync separately (coarser than the bounds update).

---

## 4) Resilience analysis — failure modes & hardening

| Failure mode | Current behaviour | Grade | Hardening recommendation |
|---|---|---|---|
| **Renderer crash** (one cell) | Detected → `crashed`; app + siblings unaffected | **Good** | No **auto-recovery** — cell stays crashed until the user relaunches. Add a one-shot auto-reload on first `render-process-gone` (with backoff to avoid a crash loop). |
| **Proxy dies mid-session** | Verify categorises `network`/`timeout`; relaunch recovers | **Good** | Optional: passive health re-check so a dead proxy is flagged without a manual verify. |
| **Failed *page* load** (live cell → dead URL) | Cell stays `live` (stale page, no error) — pre-existing medium finding | **Weak** | `did-fail-load` ignores client-nav failures (refused = ERR_ABORTED −3). Distinguish a user-initiated navigation failure from a benign redirect abort and surface it. |
| **Corrupt / malformed session restore** | Validated before teardown; grid preserved; safe junk no-ops | **Good** | None — #2 fix solid. |
| **Corrupt store file** (workspace/pool/last-session/cred) | `try/catch → empty`; recovers on next save | **Good** | Consider a one-line toast ("settings file was unreadable, starting fresh") so silent reset isn't mistaken for data loss. Low priority. |
| **Keychain unavailable** | In-memory creds for the session; **refuses to write cleartext**; no crash | **Good** | Surface a non-blocking notice ("passwords won't persist — no OS keychain") so the user isn't surprised by lost creds on quit. |
| **Shared workspace, missing credentials** | Restored **parked**; missing creds flagged; re-entry clears | **Good** | None — works as designed. |
| **Disk-write failure on save/export** | Error dialog; in-memory grid intact | **Good** | None — #9 fix solid. (`persistLastSession`/store writes are silently best-effort by design — acceptable for convenience data.) |
| **Memory pressure at 30 cells** | ~3 GB, plateaus; close-all reclaims 91 % | **Adequate** | No graceful degradation under pressure (no auto-park of oldest cells, no OOM guard). Pair with perf-rec A (cap live cells / auto-park) — this is the resilience face of the same lever. |
| **Rapid concurrent launch/relaunch/close** | No crash, no orphans; but RSS +42.7 % (the §1a leak) | **Adequate** | Fixed by R1 (bounded partitions). |

**Overall:** recovery is solid where it was hardened in Round 1 (crash, restore,
save, stores, keychain). The two gaps are **(i) no auto-recovery** after a crash or
a failed page load (the cell is detected but the user must act), and **(ii) no
graceful degradation under memory pressure** at large grids.

---

## 5) Ranked improvements (root cause · recommendation · impact/effort)

| # | Severity | Impact | Effort | Item | Root cause → recommendation |
|---|---|---|---|---|---|
| **R1** | high | High | M | **Bound the per-launch session count** | Unique `cell-<slot>-<Date.now()>` partition per launch → un-reclaimable session object each time (+1.8 MB/launch, unbounded). Reuse `cell-<slot>` + `clearStorageData()` for isolation; cap live sessions at grid size. *Fixes the 2 failing perf tests.* |
| **R2** | medium | Med | L | **Cap / auto-park live cells** | One renderer per cell → ~90 MB/cell, ~3 GB at 30. Add a "max N live, rest parked" mode (parked ≈ 0 cost) to bound peak RSS and give graceful degradation under pressure. |
| **R3** | medium | Med | M | **Prove or reconsider throttle-inactive** | CDP throttle wired but no run shows a CPU win (this run renderer CPU *rose*). Re-measure idle-box in isolation + measure active-cell smoothness; if no benefit, drop the per-cell debugger attach. Measurement gap as much as perf. |
| **R4** | low–med | Med (rare) | M | **Batch keychain writes on import** | `rememberCred` calls `persist()` per credential → 1000-line import = ~1000 sync encrypt+writes ≈ 3.75 s UI freeze. Collect creds, `persist()` once after the loop (and/or off-thread). |
| **R5** | medium | Med | M | **Surface failed page loads** | `did-fail-load` drops client-nav failures (ERR_ABORTED −3) → a cell navigated to a dead URL still shows `live`. Distinguish real nav failures from redirect aborts and flag them. |
| **R6** | low | Low–Med | S | **Auto-recover crashed cells** | Crash is detected but never auto-recovered. One-shot auto-reload on first `render-process-gone`, with backoff. Improves perceived resilience. |
| **R7** | low | Low | M | **Cheaper resize at large grids** | `layoutAllCells` re-runs `syncCellEmulation` for every cell on each 8 ms resize tick. Skip re-sync when the cell's size class is unchanged / debounce it separately. |
| **R8** | low | Low | S | **Idle-suspend the 50 ms hover poll** | 20 Hz cursor poll runs even when unfocused/minimised. Pause on `blur`/`hide`. |
| **R9** | low | Low | S | **Notify on silent store reset / no-keychain** | Corrupt-file reset and keychain-absent are both silent. A one-line toast prevents "did I lose my data?" confusion. |
| **R10** | info | Low | S | **Instrument cold launch** | Not currently timed. Add `t0→API-ready` to the perf spec so it's a tracked metric before assuming it's fine. |

*R1, R3, R4, R5 are the items with measured evidence in this pass; the rest are
analysis-driven recommendations.*
