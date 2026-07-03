# Panoptly — QA Log

The single running record of QA work on Panoptly: what's queued, where we are right now,
and everything that's been done (newest first). This replaces the old `qa/` findings tree
and `QA_PLAN.md`, both of which predated the design refresh.

How to use it: add new items to the top of **Done** as they land, and move the
**▶ YOU ARE HERE** marker down to the current point so the boundary between future and
past stays easy to scroll to.

**Commit convention:** work is committed **continuously** — one git commit per finished,
verified unit (not one batch at the end of a session), on the current `design-refresh`
QA branch (never `main`).

---

## 🧭 START HERE — orientation for engineers AND AI agents (read this first)

**This log is written to be picked up cold by either a human or an AI agent.** If you are an AI
agent resuming this work, read this whole section, then the [Audit program](#-audit-program-the-maturity-bar-checklist),
then any in-progress audit section. You should be able to know exactly what to do without asking.

**What this project is (1 paragraph):** Panoptly is an Electron app showing a grid of
independently-proxied Chromium browsers (one `WebContentsView` on its own `session.fromPartition`
per cell). The **main process owns all native views/sessions**; the **renderer sends intents over
IPC** and is **less-trusted**. Its core value is **per-cell privacy / anti-detection**. Architecture
+ conventions live in [CLAUDE.md](../CLAUDE.md); persistent cross-session facts live in the owner's
memory dir (`.claude/.../memory/MEMORY.md`).

**The working agreement (do not violate):**
1. **Audits are READ-ONLY.** An audit means: investigate → write findings into this log (or a linked
   doc) → **stop**. Do **not** implement audit findings, refactors, or fixes until the owner reviews
   and explicitly greenlights specific items. (Exception: a *live Critical security leak* — surface
   it loudly for an immediate go-ahead; still don't fix silently.)
2. **Every feature, check, and security control must be 100% robust** — verify real state, never a
   config/setting boolean (this is why leak detection compares the real exit IP, not "is a proxy
   set?"). A check that shows green when its guarantee isn't met is worse than no check.
3. **Git:** never commit to `main`; branch per unit of work; commit continuously (one commit per
   finished+verified unit); end commit messages with the `Co-Authored-By` trailer. Run
   `npm run typecheck` + `npm run test:run` before committing code.
4. **Track work here:** add a task to this log *before* starting it; move it to **Done** when shipped.

**How to RUN an audit with an AI agent (the repeatable recipe):**
1. Recon the relevant surface yourself (file tree, sizes, existing tests/docs) so you can brief accurately.
2. Fan out **parallel read-only agents** (`general-purpose` subagent), one per subsystem/dimension,
   each told: read-only, do NOT edit, return findings in the template **Where · What & why · Impact/repro
   · Suggested direction · Confidence**.
3. **Verify every High/Critical finding yourself** (read the cited code) before recording it — don't
   trust agent output blind.
4. Synthesize + de-duplicate into a new `### <NAME> AUDIT — pending review` section in this log, in
   the same self-contained, pick-up-able style as the existing audit sections (an engineer with no
   prior context must be able to act on each finding). Severities are estimates; group by priority.
5. Commit the log. Then **mark that audit ✅ done in the Audit program** and note the next one.

**↩️ RESUMING AFTER A CUTOFF:** the previous AI may have been interrupted (owner's usage cap). To
continue: (a) `git log --oneline -15` to see the last committed step; (b) read the Audit program
checklist below — the first ☐ item is the next audit, and a `▶ (in progress)` marker flags a
half-done one; (c) read the most recent `### … AUDIT` section to see how far it got; (d) continue the
recipe above. The owner's instruction to the next AI is simply: *"read docs/qa-log.md and continue."*

## 📋 Audit program (the maturity-bar checklist)

> **Goal:** bring Panoptly to a bar where a senior engineer from a top-tier shop (Netflix / NVIDIA /
> Meta / Microsoft) is impressed by the code and can onboard fast. We run a series of **read-only**
> audits (see the recipe above); each writes its findings into this log for owner review. **Marking an
> audit ✅ means its findings are documented — NOT that the findings are fixed.** Findings are acted on
> only after the owner triages them. UI/UX quality is **out of scope here** (owned separately).

### ✅ Completed audits (findings documented, pending owner triage)
- **✅ Security / robustness** — see [§ Security/Robustness Audit](#-securityrobustness-audit--pending-your-review-2026-06-27).
  Found 1 Critical (C-1: restored cells egress on the real IP), 5 High, 13 Medium, 8 Low.
- **✅ Maintainability** — see [§ Maintainability Audit](#-maintainability-audit--pending-your-review-2026-06-27).
  Structure (3,387-line main god-file), naming, decomposition, comments, docs, dev-experience.
- **✅ Test coverage** — see [§ Test-Coverage Audit](#-test-coverage-audit--pending-your-review-2026-06-27).
  Headline: the E2E suite would NOT have caught C-1. Unit gaps (all 20 hooks), E2E gaps, stale-suite triage.
- **✅ Threat model & privacy architecture** — **artifact: [docs/THREAT-MODEL.md](THREAT-MODEL.md)** + summary
  [§ Threat-Model Audit](#-threat-model--privacy-architecture-audit--2026-06-27). A full model (7 assets,
  6 adversaries, 5 trust boundaries, asset×adversary→control→residual-risk matrix, out-of-scope, prioritized
  residual-risk list cross-linked to the security findings). Top residual gap remains C-1.

### ☐ Planned audits (priority order — do top-down; ▶ marks the current one)
> Each entry: **what it covers** (so any engineer/AI knows the scope) + **how to run with AI**.

1. **✅ Threat model & privacy architecture** — **DONE 2026-06-27** → [docs/THREAT-MODEL.md](THREAT-MODEL.md).
   *What it covered:* assets (real IP/identity above all, signal integrity, per-cell isolation, creds,
   the non-IP fingerprint surface), trust boundaries (renderer↔main, the untrusted page, the
   untrusted/transparent proxy, the echo service, untrusted workspace files, supply chain), adversaries,
   an asset×adversary→control→residual-risk matrix, and explicit out-of-scope. *Outcome:* the
   leak-comparison + process-isolation + keychain controls verified to hold; biggest residual gap is
   **C-1** (restore-path real-IP leak), followed by the A5 fingerprint cluster (H-3/H-4/M-1..M-4/M-13)
   and echo integrity (M-5). The doc's §9 is the prioritized "what to fix to meet the model" list.

2. **✅ Observability & error handling** — **DONE 2026-06-27** → [§ Observability Audit](#-observability--error-handling-audit--2026-06-27).
   *Outcome:* confirmed near-zero observability (0 `console.*`, no logger/crash-reporter/global handlers/
   error-boundary). Classified the swallows: ~20 cleanup ones are fine; the dangerous ones cluster in
   **verify/leak** (OBS-M1 realip-fail silently downgrades leak detection, M4/M6) and **persistence I/O**
   (M2 silent write failures, M3 silent corrupt-resets). Renderer: no error boundary → white-screen on any
   throw (OBS-R1), silent/false-success on save/restore (OBS-R2). Includes a full proposed design (redaction-
   aware leveled logger + ring buffer + global handlers + ErrorBoundary + `invoke()` wrapper + Export diagnostics).

3. **✅ Performance & resource efficiency** — **DONE 2026-06-27** → [§ Performance Audit](#-performance--resource-efficiency-audit--2026-06-27).
   *Outcome:* the dominant cost is architectural. Main: pushGridState/layoutAllCells not coalesced
   (~120-180 full grid pushes per 30-cell batch — PERF-M1); `layoutAllCells` is **O(N²)** (re-runs the
   full layout per cell — M2, verified); `setBounds` on all N native views with no diffing (M3); stats
   poll runs even minimized/idle (M4); 20 Hz hover poll recomputes layout every tick (M5); `httpStatusBySlot`
   unbounded (M6, verified). Renderer: **0 `React.memo`** + root `App` owns all state → every IPC push (incl.
   the 2 s idle stats tick) re-renders all N tiles + table + inspector (PERF-R1); inline closures defeat memo
   (R2); table not virtualized (R5). Includes a profiling-harness + budget table to make the fan-out assertable.

4. **✅ Concurrency & async correctness** — **DONE 2026-06-27** → [§ Concurrency Audit](#-concurrency--async-correctness-audit--2026-06-27).
   *Outcome:* a systematic pass found ~12 races, all reducing to **4 root-cause patterns**: (1) no per-slot
   serialization / no re-validation across awaits (the `wc !== ...` idiom exists but only in event listeners,
   never after handler awaits); (2) `activeCells.set` not uniformly preceded by teardown; (3) async results
   delivered by slot *index* not *identity* (CONC-4: a 12 s `verifyProxy` can paint a relaunched slot with the
   old proxy's IP + green badge — security-relevant); (4) inconsistent quit-flush (CONC-6: **settings is never
   flushed on quit**, verified — a sub-250 ms change is lost). Curable mostly by a per-slot generation token +
   one atomic "claim slot" helper.

5. **✅ Dependency & supply-chain** — **DONE 2026-06-27** → [§ Dependency Audit](#-dependency--supply-chain-audit--2026-06-27).
   *Outcome:* **state is healthy** — `npm audit` 0 vulns, Electron current (42.x), lean 15-prod-dep tree,
   scripts-allowlisted installs. Gaps are **process**: no LICENSE / unverified dep licenses (DEP-1), no
   automated monitoring (Dependabot/CI `npm audit`, DEP-2), a currency backlog (React 18→19, TS 5.9→6,
   Vite 6→8 via electron-vite 3→5 — DEP-3, non-urgent), deprecated `.npmrc allow-scripts` (DEP-4). Build-time
   supply chain (DEP-6) deferred to audit #6.

6. **▶ ☐ Build & release engineering** *(NEXT)*
   *What:* you ship Windows portable/MSI + macOS DMG/ZIP. Audit: **code-signing + notarization**
   (an unsigned installer is a red flag), an **auto-update** path, artifact integrity/reproducibility,
   and version hygiene (stuck at 0.1.0 → filenames collide). *Deeper dive on the packaging work.*
   *How to run with AI:* read the electron-builder config + `build:*` scripts; check for signing certs/
   notarization/`publish` config; propose a release pipeline + version/changelog flow.

7. **☐ IPC contract / trust-boundary validation**
   *What:* type-safety is compile-time-strong, but the privileged boundary is only as safe as its
   **runtime** validation — main currently trusts renderer-supplied `slotIndex`/`partition`/`url` with
   TS types but minimal runtime checks (security M-6/M-7). Audit: is every privileged IPC handler
   validating its inputs, and is the contract self-documenting? *Deeper dive.*
   *How to run with AI:* enumerate every `ipcMain.handle/on`; for each arg, check for a runtime guard
   (range/integer/allow-list/scheme); flag the gaps; propose a shared validation layer.

8. **☐ Data / schema migration & versioning**
   *What:* settings + workspace files are persisted and versioned (`persistenceMigration` test exists).
   Audit forward/backward compat: what happens when a v1 workspace opens in a v3 app — clean migration
   or silent data loss? Matters because workspace files are portable artifacts users keep.
   *How to run with AI:* map every persisted schema + its version field; trace the migration/merge
   paths; test (read-only reason about) cross-version load; flag drop-silently paths.

9. **☐ Accessibility** — *likely the UI/UX owner's scope; confirm before running here.* `a11y.spec.ts`
   exists. Keyboard nav, focus management, ARIA, screen-reader labels, contrast.

10. **☐ Internationalization readiness** — *low priority.* Copy is hardcoded (ironic for a locale-spoofing
    tool). Audit only "is i18n even possible later" (string externalization, RTL, date/number formatting).

#### Additional candidate audits (suggested 2026-06-27 — not yet scheduled; pick if wanted)
> These came up while reviewing the program; they're genuinely distinct from #1-10 and high-value for a
> privacy tool. Listed for the owner to slot in (e.g. as #11-13) or skip.

11. **☐ Untrusted-input fuzzing / property-testing** *(security-adjacent, high value).* The app ingests
    several **attacker-influenced inputs** — workspace files, proxy lines (`proxyParser`), echo responses
    (`echoParse`), and IPC args — and the security audit already found gaps there (M-5 echo trust, M-6
    partition, M-7 slotIndex, L-2/L-3 parser). This audit *fuzzes* those parsers/loaders (random + malformed
    + adversarial inputs, property tests) to find crashes / silent-accepts / injection the example-based unit
    tests miss. *How to run with AI:* identify every untrusted-input parse/load entry point; write
    property/fuzz tests (fast-check) for each; report any input that crashes, silently accepts garbage, or
    bypasses validation.

12. **☐ Test-effectiveness / mutation audit** *(distinct from test-coverage #—).* Coverage says "this line
    ran"; it doesn't say "a bug here would be caught." This audit runs **mutation testing** (Stryker) on the
    pure/critical modules (`leakCheck`, `proxyParser`, `echoParse`, `workspaceExport`, `settingsSchema`) to
    find tests that pass even when the code is broken — the real measure of whether the suite protects the
    privacy logic. *How to run with AI:* run Stryker on the shared/ pure modules; report surviving mutants
    (un-caught bugs) and which assertions to strengthen.

13. **☐ Data lifecycle & retention (privacy-by-design)** *(meaningful for a privacy tool).* Distinct from
    the threat model (which is about adversaries): this maps **what personal/sensitive data the app stores,
    where, for how long, and how it's cleared** — cookies/storage per partition, the cred blob, settings,
    workspace files, the (proposed) logs/diagnostics, the `directIpCache`. Confirms there's a clear,
    user-controllable lifecycle and nothing sensitive lingers unexpectedly. *How to run with AI:* inventory
    every on-disk/in-memory store of user data; document its location, lifetime, and clear-path; flag
    anything with no retention boundary or no user control.

### 🤖 Model & effort guide for the FIX phase (token-efficient triage)

> When an AI agent **fixes** these findings, match **model capability + reasoning effort** to the
> **(risk × reasoning-depth)** of the work — **NOT** to file size or finding count. The audits already did the
> expensive "what to do" thinking (every finding has a *Suggested direction*), so most fixes are "implement the
> spec," which lets many findings **drop a tier**. Two hard rules: **(1) batch** mechanical fixes into one
> cheap-model session — don't spin up a session per one-liner (per-session overhead dominates); **(2) never
> token-optimize the privacy-critical path** — a subtly-wrong fix to a security control (a re-leak) costs far
> more than the tokens saved, so err toward the stronger model whenever the blast radius is the user's real IP
> or a security control.

**Models (capability ↑ / cost ↑):** Haiku 4.5 (`claude-haiku-4-5`) · Sonnet 4.6 (`claude-sonnet-4-6`) ·
Opus 4.8 (`claude-opus-4-8`). *(Fable 5 `claude-fable-5` exists too — slot it wherever you've benchmarked it.)*
**Effort:** low / med / high / xhigh / max — scales with **reasoning depth, not edit size** (a 1-line race guard
can need `high`; a 500-line mechanical module-move can be `medium`).

| Tier | Model · Effort | Use for | Example findings |
|---|---|---|---|
| **1 · Mechanical** | **Haiku · low-med** — batch many per session | dead-code deletion, comment/rename fixes, config tweaks, pure-function unit tests, one-line guards, doc scaffolding | E-3, B-2, B-6, C-1(comment)/C-3/C-4/C-5/C-6, M-6, L-2/L-3/L-4, DEP-4, TC-U2/U3/U5/U8, D-1/D-7/D-8 |
| **2 · Workhorse** | **Sonnet · med-high** — the default for most fixes | well-specified builds, tests needing mocks, docs needing judgment, the perf + observability + IPC-validation work | OBS-* (logger/boundary/invoke/diagnostics), PERF-M1/M2/M3/M4/M5/R1/R2/R5, TC-U1/U4/U6/U7, TC-E2-E5, audits #6/#7/#8, D-2/D-3/D-4/D-6/D-9, DEP-2/DEP-3 |
| **3 · Critical** | **Opus · high-xhigh-max** | security-critical, subtle, high-blast-radius, deep Chromium/CDP correctness | **C-1**, CONC-1/2/3/4/5 (the per-slot generation token + atomic claim-slot helper; incl. **A-2** launch unify), H-3/H-4/M-2/M-3/M-5/M-13 (WebRTC/timezone/client-hints/geo/echo-integrity/per-cell-identity), THREAT-MODEL §9 #1-3 |
| **4 · Structural refactor** *(optional, LAST)* | **Sonnet · high** — move-only; tests green before+after each | large maintainability moves that change structure, not behavior — do AFTER correctness fixes land, one module per PR | A-1/A-3/A-4 (main god-file split + pure-logic→shared), B-1/B-3/B-4/B-5 (App.tsx decompose, types split, inspector builder, path aliases) |
| **V · Verify** | **Opus or Sonnet · high, adversarial** | an independent "try to **REFUTE** this fix" pass — **ONLY** on Tier-3 / security fixes | after C-1, every CONC-* fix, every fingerprint fix |

**Per-audit quick plan** (so "fix the X audit" maps to a model split):
- **Security/robustness:** C-1 + all proxy-leak/fingerprint H/M → **Tier 3 (+ Verify)**; the L-* hygiene items → Tier 1.
- **Maintainability:** the big structural refactors (A-1/A-3/A-4 main split, B-1/B-3/B-4/B-5) → **Tier 4** (optional, last); the launch-body unify (A-2) rides with the concurrency fix in Tier 3; comments/dead-code/naming (C-*, B-2/B-6) → Tier 1; docs (D-*) → Tier 1-2.
- **Test coverage:** pure-fn unit tests → Tier 1; mock/renderHook + most E2E → Tier 2; **TC-E1** (the C-1 regression) → Tier 3, paired with C-1.
- **Observability:** the whole layer → Tier 2 (well-specified; no subtle correctness — but make logging redaction-aware).
- **Performance:** all PERF-* → Tier 2 (mechanical once the approach is set; the O(N²)/coalesce/memo fixes are spec'd).
- **Concurrency:** **Tier 3 + Verify on every one** — the generation-token/claim-slot design is the riskiest work in the repo.
- **Dependency:** Tier 1 (license, `.npmrc`, monitoring config); the React-19/toolchain bump → Tier 2.
- **Build/release #6 · IPC #7 · Schema #8:** Tier 2.

**How to run it:** in a Claude Code session, `/model` switches the active model; for orchestrated fixes, pass
`model` (+ `effort`) per agent on the Agent/Workflow tools. Cost-efficient default loop: **Sonnet for the bulk**,
drop to **Haiku** for a batched mechanical sweep, escalate to **Opus** for the Tier-3 list, run a **Verify** pass
on each security fix before committing.

**Token-saving sequence:** fix **C-1 + TC-E1 first** (Opus + Verify — #1 risk, converges across 5 audits) → the
**concurrency root-cause** (Opus — one generation-token/claim-slot change closes ~6 findings at once) → a single
**Haiku mechanical sweep** (a dozen Tier-1 items in one session) → **Sonnet** for the perf/observability/refactor
bulk. Doing the "one fix closes many" items first avoids re-loading the same context repeatedly.

---

## Up next / backlog

> This is an ordered queue: **front (top) = in-progress / next, back (bottom) = newest.**
> A handed-over item is appended to the **back** (under "Queued fixes") — finish the
> current task first, don't context-switch to the newest thing. Each item moves to
> **Done** once it ships.

### ✅ Comprehensive workspace persistence (EPIC — DONE, `…-qa-refactor-3`)
Shipped in full — see the per-phase entries in **Done** below. A v2 workspace file is now a
complete portable snapshot (per-cell state + view/table layout + Tier-1 settings, two-tier
settings model), Save As / Export share one rebuilt field-selection dialog (all fields on by
default, remembered) with an opt-in cleartext **proxy-passwords** option. 426 tests, clean build.

### 🔒 SECURITY/ROBUSTNESS AUDIT — pending your review (2026-06-27)

> **Status: documented, NOT acted on** (owner: "do a full audit but don't act until I review").
> Triggered after a config-only `direct` check let a configured-but-failing proxy read as
> WORKING (a real-IP leak, now fixed). Each finding below is **self-contained** so anyone can pick
> it up cold: *Where* (file/function/line), *How it's meant to work*, *What's wrong*, *Impact / how
> to reproduce*, *Where to start a fix*. Severities are my estimate; work roughly C → H → M → L.
>
> **Headline: C-1 is a live real-IP leak in the same class as the one just fixed** (different code
> path) — recommend greenlighting it first.
>
> **Orientation for anyone new to this code:**
> - A "cell" is an Electron `WebContentsView` bound to its own `session.fromPartition(partition)`.
>   `activeCells: Map<slotIndex, ActiveCell>` holds the live ones; `parkedCells` holds suspended ones.
> - A cell's **proxy is applied at runtime** via `ses.setProxy({proxyRules})` and is **NOT persisted**
>   to disk and **NOT implied by reusing a partition name** — it must be re-applied every time a
>   session is created/reused. `proxyRulesFor(proxy, allowDirectFallback)` builds the rule string;
>   an unparseable-but-specified proxy is routed to `FAILCLOSED_PROXY` (a dead loopback) so it can't
>   egress directly. Auth creds are answered via `app.on('login')` from an in-memory map + the keychain.
> - **Proxy verification** (`verifyProxy`) fetches the IP-echo URL through the cell's session and
>   compares the exit IP to the machine's real IP (`evaluateEgress` in [leakCheck.ts](src/shared/leakCheck.ts));
>   equal ⇒ leak (`direct:true`). The renderer is **less-trusted** than main and only sends IPC intents.
> - The canonical "correct" launch is `launchOneCell` / the `CELL_LAUNCH` handler — use them as the
>   reference for what a fully-wired cell setup must do (setProxy → hardening → load → verify).

---

#### CRITICAL

**C-1 · Cells restored on startup / via workspace-open egress on the REAL IP (proxy never applied)**
- **Severity:** Critical · **Confidence:** High — verified directly, not just auditor-reported.
- **Where:** `remountCell` — [src/main/index.ts:1049](src/main/index.ts:1049). Reached from
  `relaunchRestoredCells` ([:1695](src/main/index.ts:1695)) which serves **both** restore-on-startup
  and **Open workspace**, and from the `PARKED_REMOUNT` handler (the "Activate" button on a parked cell).
- **How it's meant to work:** Every path that loads a live page into a cell must apply that cell's
  proxy to its session *before navigating*, then verify. `launchOneCell` does exactly this:
  `setProxy(proxyRulesFor(...))` (or `FAILCLOSED_PROXY` for an invalid-but-specified proxy) →
  `rememberProxyCreds` → `applySessionHardening` → `loadURL` → `verifyProxy`.
- **What's wrong:** `remountCell` creates the session (`electronSession.fromPartition(partition)`,
  [:1057](src/main/index.ts:1057)) and copies `parked.proxy` into the cell's *metadata* ([:1076](src/main/index.ts:1076))
  so the UI labels it proxied — but it **never calls `ses.setProxy(...)`**, and **never calls
  `verifyProxy`**. Because `setProxy` is runtime-only state, a brand-new app process (or a freshly
  built `persist:` session) has no proxy on that session.
- **Impact / how to reproduce:** (1) Launch a cell with a working proxy; confirm a non-real exit IP.
  (2) Quit the app. (3) Reopen → restore-on-startup remounts via `remountCell`. The `persist:cell-N`
  cookies return from disk, but the session has **no proxy**, so the page loads on your **real IP**
  while the UI still shows the proxy as configured. Same on **Open workspace**. And since `remountCell`
  skips `verifyProxy`, the leak detector never runs, so *nothing flags it*. (In-run "Activate parked"
  usually dodges it only because `fromPartition` returns the same in-memory `Session` that was already
  proxied at the original launch — which is why manual testing in one run looks fine.)
- **Where to start a fix:** In `remountCell`, before `wc.loadURL`, mirror `launchOneCell`'s proxy
  setup: `await ses.setProxy({proxyRules: proxyRulesFor(parked.proxy, getSettings().proxyFallbackDirect)})`
  for a valid proxy, `FAILCLOSED_PROXY` for a specified-but-invalid one, nothing for a no-proxy cell;
  `rememberProxyCreds(partition, parked.proxy)` for auth; then `verifyProxy(targetSlotIndex, ses)` after
  load. Best done by extracting the shared "apply proxy to session" block out of `launchOneCell` so
  there's one copy (also helps M-8). Add an E2E that restarts/reopens and asserts the exit IP traversed
  the proxy (the `startTaggingProxy` harness in [tests/e2e/servers.ts](tests/e2e/servers.ts) can prove it).

---

#### HIGH

**H-1 · `remountCell` overwrites an already-occupied slot → orphaned WebContentsView + leaked session**
- **Severity:** High · **Confidence:** High.
- **Where:** `remountCell` — [src/main/index.ts:1079](src/main/index.ts:1079) (`activeCells.set(targetSlotIndex, cell)`),
  reached via the `PARKED_REMOUNT` handler ([:3185](src/main/index.ts:3185)).
- **How it's meant to work:** Every slot-claiming path tears down any existing occupant first —
  `launchOneCell`, `CELL_LAUNCH`, and `CELL_CREATE_PLACEHOLDER` all read `activeCells.get(slot)` and
  dispose its view/session before `set`.
- **What's wrong:** `remountCell` is driven by a renderer-supplied `targetSlotIndex` and unconditionally
  `set`s the map without checking/disposing a current occupant. The previous `ActiveCell`'s `view`
  (a composited `WebContentsView`) and its session are dropped from the map with no `removeChildView`
  or `webContents.close()`.
- **Impact / how to reproduce:** Activate a parked cell onto a slot that already holds a live cell
  (e.g. double-click Activate, or two parked cells racing onto the same target slot): the old view stays
  composited on screen but is unreachable, and its session/process leaks. Accumulates with repeated activations.
- **Where to start a fix:** Before the `set`, mirror the `existing` teardown block from `launchOneCell`
  (dispose the current occupant of `targetSlotIndex`), or reject the remount if the slot is occupied.

**H-2 · Stale "VERIFIED / WORKING" + old exit IP survive relaunch, proxy-edit, and proxy death**
- **Severity:** High · **Confidence:** High.
- **Where:** `proxyVerified` is set-only in [useCellServerState.ts:43](src/renderer/src/hooks/useCellServerState.ts:43);
  re-verify cadence in [useAutoVerify.ts](src/renderer/src/hooks/useAutoVerify.ts) (`RECHECK_OK_MS` = 3 min);
  relaunch/proxy-edit fires `c.launch` from `LiveView`/table without clearing the prior result.
- **How it's meant to work:** The verify badge/exit-IP a cell shows should reflect *that cell's current*
  proxy. A relaunch or proxy edit replaces the cell; its old verdict should not carry over.
- **What's wrong:** The renderer's `proxyVerified` map only ever adds/overwrites entries by slot —
  nothing clears an entry. On relaunch/proxy-edit the new `verifyProxy` is async, so during the gap the
  slot keeps rendering the **previous** proxy's green "WORKING" + old exit IP. A proxy that dies between
  re-checks keeps a green badge for up to ~3 minutes.
- **Impact / how to reproduce:** Edit a live cell's proxy in the inspector/table to a different proxy
  (or to none): the old exit IP/geo and green state linger until the new verify lands. Or pull a proxy's
  plug and watch the badge stay green for minutes.
- **Where to start a fix:** Emit a `pending`/cleared `CELL_PROXY_VERIFIED` for the slot at the **start**
  of every launch/relaunch (so the UI drops to "Verifying…"), and delete the slot's entry on `CELL_CLOSE`.
  Tighten `RECHECK_OK_MS` or add a liveness ping if a 3-min stale window is unacceptable.

**H-3 · "WebRTC no leak" check is green from a setting boolean, not an actual measurement**
- **Severity:** High · **Confidence:** High.
- **Where:** the check is `{ label: 'WebRTC no leak', ok: disableWebRtc }` —
  [LiveView.tsx:95](src/renderer/src/shell/inspector/LiveView.tsx:95). Backing policy in
  `applySessionHardening` — [index.ts:2552](src/main/index.ts:2552).
- **How it's meant to work:** The check should assert the cell genuinely cannot leak a non-proxied IP
  via WebRTC.
- **What's wrong:** Three gaps. (1) The check is literally the global `disableWebRtc` setting — it's
  green whenever the toggle is on, regardless of whether the guard took effect on *this* cell. (2) The
  guard is `setWebRTCIPHandlingPolicy('disable_non_proxied_udp')` wrapped in a `try/catch{}` that
  **swallows failures**, so on a build where it throws the check is still green. (3) `disable_non_proxied_udp`
  forces UDP through the proxy but is *not* a full WebRTC disable — STUN/TURN over the proxy, mDNS
  `.local` ICE candidates, and IPv6 host candidates can still expose local/real addressing.
- **Impact:** The single most reassuring privacy check can read "✓ WebRTC no leak" while the cell can
  still leak via WebRTC. This is the same "green when the guarantee isn't met" class as the original bug.
- **Where to start a fix:** Actually probe — open an `RTCPeerConnection` in the cell, gather ICE
  candidates, and compare surfaced addresses against the exit IP; only then pass the check. Consider
  policy `disable` (not just `disable_non_proxied_udp`) for a true no-leak posture, and don't swallow
  the policy-set failure silently. See also H-5 (not re-applied on toggle).

**H-4 · Timezone is never spoofed — IP-vs-timezone fingerprint mismatch contradicts the proxy**
- **Severity:** High · **Confidence:** High (confirmed no timezone handling anywhere in `src/`).
- **Where:** expected alongside the geo/`Accept-Language` injection (`injectGeo` / `buildGeoInjection`
  in [locations.ts](src/shared/locations.ts) + the `dom-ready` hook in [index.ts](src/main/index.ts)); absent.
- **How it's meant to work:** When a Location is set, the cell should present a browser timezone
  consistent with that location, since anti-fraud scripts cross-check IP geolocation against
  `Intl.DateTimeFormat().resolvedOptions().timeZone` / `Date.getTimezoneOffset()`.
- **What's wrong:** Only geolocation coordinates and the `Accept-Language` header are spoofed. The JS
  timezone still reports the host machine's zone.
- **Impact:** A cell proxied through Tokyo with Location "Tokyo" still reports e.g. `America/New_York` —
  a textbook "this is proxied/spoofed" signal — while the inspector's "Geo matches proxy" shows green.
- **Where to start a fix:** Override the cell's timezone to one consistent with the chosen city via CDP
  `Page.setTimeZoneOverride` (through `webContents.debugger` / the existing CDP plumbing). Pairs with M-13
  (make Location per-cell) so each cell's timezone matches its own proxy.

**H-5 · Security toggles (`proxyFallbackDirect`, `disableWebRtc`) only apply at launch, never re-applied to live cells**
- **Severity:** High · **Confidence:** High (verified the `SETTINGS_SET` handler).
- **Where:** `SETTINGS_SET` handler — [index.ts:2911](src/main/index.ts:2911) (only calls `setSettings`
  + `enforceMemGovernor` + density `layoutAllCells`). `proxyFallbackDirect` is compiled into the
  proxy-rule string at `setProxy` time; `disableWebRtc` is applied once in `applySessionHardening`.
- **How it's meant to work:** Flipping a security toggle in Settings should change the posture of cells
  that are *already running*, not just future launches.
- **What's wrong:** `SETTINGS_SET` re-applies neither the proxy rules nor the WebRTC policy to live
  cells. So a user who launches with the DANGER `proxyFallbackDirect` **on**, then turns it **off** to
  "go fail-closed," still has every live cell carrying the `,direct` fallback rule and able to egress
  directly on proxy failure. Symmetric problem for turning the WebRTC guard on after cells are live.
- **Impact:** The user selects a stricter security posture and it silently doesn't take effect until each
  cell is relaunched — while the UI (and H-3's check) implies it did.
- **Where to start a fix:** On a `proxyFallbackDirect` change, re-run `ses.setProxy(proxyRulesFor(...))`
  for every active (and parked) cell; on a `disableWebRtc` change, re-apply/clear the WebRTC policy on
  every live cell. Alternatively, gate the affected UI on a per-cell "applied" state and tell the user a
  relaunch is required.

---

#### MEDIUM

**M-1 · "Geo matches proxy" check never actually compares the spoofed geo to the proxy's location**
- **Severity:** Medium · **Confidence:** High. **Where:** [LiveView.tsx:96](src/renderer/src/shell/inspector/LiveView.tsx:96).
- **Meant to work:** assert the browser-reported location matches the proxy exit's location.
- **Wrong:** the check is `verified && !direct && !!pv?.geo` — green whenever the echo returned *any*
  geo string. Set Location "London" with a Brazil proxy and it still passes (browser says London, IP says
  São Paulo — a guaranteed mismatch). The two signals are never reconciled.
- **Fix:** compare the configured Location's country/region against `pv.countryCode`/`pv.geo` and warn on
  divergence, or relabel the check to what it actually asserts.

**M-2 · Geo spoof injected at `dom-ready` (after early page scripts) → race + trivially detectable**
- **Severity:** Medium · **Confidence:** High (timing), Medium (exploitability). **Where:** `injectGeo` on
  the `dom-ready` hook ([index.ts ~1246/1435](src/main/index.ts:1246)); `buildGeoInjection` in [locations.ts](src/shared/locations.ts).
- **Meant to work:** the cell's `navigator.geolocation` should return the spoofed coordinates to all page code.
- **Wrong:** `dom-ready` fires *after* the document's inline/early scripts run, so a page that calls or
  captures `navigator.geolocation` at parse time sees the **real** API. The override also patches the live
  object without freezing it (detectable: functions aren't `[native code]`) and an iframe's
  `navigator.geolocation` can recover the original.
- **Fix:** inject at document-start (a preload / `registerContentScript` that runs before page scripts),
  and harden against detection/iframe recovery.

**M-3 · UA override sets no client-hint metadata → `Sec-CH-UA*` / `navigator.userAgentData` contradict the UA**
- **Severity:** Medium · **Confidence:** High. **Where:** `wc.setUserAgent(...)` calls
  ([index.ts ~1238/1263/3110](src/main/index.ts:1238)) pass no second `userAgentMetadata` arg.
- **Meant to work:** emulating mobile/desktop should make *all* UA signals agree.
- **Wrong:** only the UA string/header changes; the high-entropy client hints (`Sec-CH-UA`,
  `-Platform`, `-Mobile`, and JS `navigator.userAgentData`) still report the real platform. A mobile UA
  with desktop-Windows client hints is an obvious fingerprint contradiction (and a mobile UA can't present
  as Safari via client hints).
- **Fix:** pass a matching `userAgentMetadata` object to `setUserAgent`, or strip/rewrite the `Sec-CH-UA*`
  request headers, so client hints align with the emulated device.

**M-4 · `navigator.language` / `languages` not overridden (only the `Accept-Language` header is)**
- **Severity:** Medium · **Confidence:** High. **Where:** header set near [index.ts:2568](src/main/index.ts:2568);
  the [locations.ts:14](src/shared/locations.ts:14) comment overstates that `navigator.language` is set.
- **Wrong:** JS reads `navigator.languages` and sees the host's real locale while the header says another
  — a detectable inconsistency and a direct region leak.
- **Fix:** also override `navigator.language`/`languages` in the document-start injection (pairs with M-2/M-13).

**M-5 · Echo parser trusts the proxy-controllable `ip` field with no IP-shape validation**
- **Severity:** Medium · **Confidence:** Medium (requires an active/transparent proxy — exactly the adversary
  this defends against). **Where:** `parseEchoResponse` — [echoParse.ts:30](src/shared/echoParse.ts:30); consumed
  by the leak comparison at [index.ts ~440](src/main/index.ts:440).
- **Wrong:** the exit IP fed into `ipsEqual(exitIp, realIp)` is whatever the echo JSON says, unvalidated.
  A transparent/malicious proxy forwards the echo and can rewrite the response so the "exit IP" never equals
  the real IP — forcing `direct:false`, a green "Real IP hidden," and a fabricated geo, while actually leaking.
- **Fix:** validate the value parses as a real IPv4/IPv6 literal; prefer pinning the echo to a trusted HTTPS
  host the proxy can't transparently MITM. (HTTPS default mitigates, but `ipEchoUrl` is user-overridable.)

**M-6 · Imported `persist:` partition name trusted verbatim from an untrusted workspace file**
- **Severity:** Medium · **Confidence:** Medium. **Where:** `restoreSessionFile` — [index.ts:1645](src/main/index.ts:1645)
  (persistent cells keep `partition = c.partition`; only non-persistent `persist:` names are reminted).
- **Wrong:** Electron turns `persist:<name>` into an on-disk dir under `userData/Partitions/`; the name is
  attacker-controlled JSON. A crafted file could collide two cells onto one `persist:cell-K` (shared cookie
  jar = isolation break) or use a traversal-ish name. No allow-list/regex.
- **Fix:** validate imported partitions against a strict pattern (e.g. `^persist:cell-\d+$` / `^cell-\d+(-r\d+)?$`)
  and remint anything else — for persistent and non-persistent alike.

**M-7 · Renderer-supplied `slotIndex` is unbounded at the IPC trust boundary**
- **Severity:** Medium · **Confidence:** Medium (first-party renderer limits impact today). **Where:** the cell
  IPC handlers (`CELL_LAUNCH` [:3208](src/main/index.ts:3208), `CELL_PARK`, `CELL_CREATE_PLACEHOLDER`,
  `PARKED_REMOUNT`, `SET_CELL_OVERRIDE`, …) take `slotIndex` as-is.
- **Wrong:** no integer/range check (the one `restoreSessionFile` already applies for imported files is the
  pattern to reuse). A non-integer/negative/huge value is accepted and used to key maps and mint partition
  names (`cell-NaN`, `cell--5`).
- **Fix:** a shared guard at the top of each cell handler rejecting non-integer/negative/out-of-range `slotIndex`.

**M-8 · `CELL_LAUNCH` handler has silently diverged from `launchOneCell` (HTTP status not recorded)**
- **Severity:** Medium · **Confidence:** High. **Where:** `CELL_LAUNCH` wires `did-navigate` → `nav`
  ([index.ts:3284](src/main/index.ts:3284)); the twin `launchOneCell` wires it → `onCellNavigated`
  ([:2677](src/main/index.ts:2677)) which records the HTTP status into `httpStatusBySlot`.
- **Wrong:** a cell launched via the single-cell path never populates its main-frame HTTP status, so the
  table's Result column stays blank/stale for those cells. Two near-identical launch bodies have drifted.
- **Fix:** use `onCellNavigated` in `CELL_LAUNCH` too; better, collapse the two launch bodies into one shared
  function (also the natural home for the C-1 proxy-setup block).

**M-9 · Weak inline popup-URL check + no `will-navigate` guard on cell views**
- **Severity:** Medium · **Confidence:** Medium. **Where:** `setWindowOpenHandler` — [index.ts:1242](src/main/index.ts:1242)
  (re-navigates the cell with `wc.loadURL(url)` guarded only by an inline `/^https?:\/\//i` test); no
  `will-navigate` / `web-contents-created` listener exists on cell views.
- **Wrong:** every other navigation funnels through `sanitizeWebUrl`; this popup path re-implements a looser
  check. And once a page is loaded, its own top-level navigations (link click, `location.href=`, meta-refresh)
  are never re-checked against the scheme allow-list. (Sandbox + contextIsolation + denied permissions limit
  real impact, but the intended allow-list isn't enforced post-load.)
- **Fix:** route the popup URL through `sanitizeWebUrl(url, '')`, and add a `will-navigate` handler on each
  cell `wc` that `preventDefault()`s any target failing `isSafeWebUrl`.

**M-10 · Launch has `await` points after the cell is in the map, with no concurrent-close guard**
- **Severity:** Medium · **Confidence:** Medium. **Where:** `launchOneCell` ([:2627](src/main/index.ts:2627)) and
  `CELL_LAUNCH` ([:3233](src/main/index.ts:3233)) `await ses.setProxy(...)` / `await maybeClearCookies(...)`
  *after* `activeCells.set` + `addChildView`.
- **Wrong:** if a `CELL_CLOSE` (or a second launch) for the same slot arrives during one of those awaits, the
  close tears down the cell, then the in-flight launch resumes and calls `loadURL`/`verifyProxy`/`pushStatus`
  on a closing webContents and re-pushes grid state for a slot the user closed. No per-slot launch lock/token.
- **Fix:** after each await, re-check `activeCells.get(slotIndex) === cell && !wc.isDestroyed()` before
  continuing, or serialize per-slot launches with a generation token.

**M-11 · `WORKSPACE_RESTORE` / auto-restore bypass `restorableSettings` (Tier-1/2 settings inconsistency)**
- **Severity:** Medium · **Confidence:** High (behavior); latent (not a live Tier-2 leak today). **Where:**
  `WORKSPACE_RESTORE` → `restoreSessionFile` ([:2952](src/main/index.ts:2952)); only the file-dialog
  `loadSession` ([:1930](src/main/index.ts:1930)) runs `restorableSettings(file.settings)`.
- **Wrong:** named-workspace restore and startup auto-restore drop the embedded `settings` block wholesale
  instead of applying the Tier-1 subset through the tier-2-stripping `restorableSettings`. Three restore entry
  points, one of them behaves differently — and a future change that wires settings into `restoreSessionFile`
  without `restorableSettings` would open a real Tier-2 hole.
- **Fix:** centralize "apply restorable settings" inside `restoreSessionFile` (guarded by `restorableSettings`)
  so all restore paths behave identically.

**M-12 · Direct-cell stale-cache fallback can present a wrong real IP as current/healthy**
- **Severity:** Medium · **Confidence:** Medium (intentional UX tradeoff). **Where:** the `!res.ok` and `catch`
  fallbacks in `verifyProxy` (~[index.ts:415/450](src/main/index.ts:415)) return the cached direct result with
  `dead:false`.
- **Wrong:** for a no-proxy cell, if the echo momentarily fails the UI keeps showing the cached exit IP as a
  confident, non-dead value. If the network/VPN actually changed within the 60s TTL, the displayed "real IP"
  is now wrong but looks authoritative.
- **Fix:** mark cache-served-on-failure results with a "stale / last-known" flag so the UI can show the value
  isn't freshly confirmed.

**M-13 · Identity emulation (geo + locale) is global-only, contradicting the per-cell privacy model**
- **Severity:** Medium · **Confidence:** Medium (partly product-scope). **Where:** single global `locationId`
  ([index.ts:192](src/main/index.ts:192)) drives geo injection and `Accept-Language` ([:2569](src/main/index.ts:2569));
  the per-cell `cellOverrides` map carries only viewport/zoom/device, not location/locale.
- **Wrong:** the inspector shows a per-cell "Location" row implying per-cell identity, but all cells share one
  spoofed city/locale. A London-proxy cell and a Tokyo-proxy cell both claim the same browser location, so at
  least one is guaranteed an IP-vs-geo mismatch (re-introducing M-1/H-4 by construction).
- **Fix:** make Location (and ideally locale/timezone) a per-cell override keyed by slot, defaulting to a
  location consistent with each proxy's exit country.

---

#### LOW

**L-1 · Proxy auth map keyed by `host:port` only (drops username) → same-endpoint cells cross-wire creds**
- **Severity:** Low · **Confidence:** Medium (likely an acknowledged trade-off). **Where:** `proxyAuth` keyed
  `${host}:${port}` ([index.ts ~291](src/main/index.ts:291)), consumed in `app.on('login')` ([~324](src/main/index.ts:324)).
- **Wrong:** two cells using the same proxy host:port with *different* usernames/passwords (e.g. rotating
  residential creds) overwrite each other; the login handler answers every challenge with whichever was
  registered last. The keychain itself is keyed correctly (`host:port:user`); this is only the in-memory
  auth-answering map, needed because the `session.fetch` challenge arrives with a null `webContents`.
- **Fix:** where a `webContents`/session *is* present, resolve via the per-partition `sessionCredentials`
  first; fall back to `host:port` only for the truly anonymous fetch path.

**L-2 · IPv6 proxy endpoints parse as invalid (fail-closed, but unusable + no "bad format" signal)**
- **Severity:** Low · **Confidence:** High (verified by running the parser). **Where:** `parseColonFormat` /
  `parseAtFormat` — [proxyParser.ts:42](src/shared/proxyParser.ts:42).
- **Wrong:** `[2001:db8::1]:8080`, bare `2001:db8::1:8080`, and `socks5://[2001:db8::1]:1080` all parse
  `valid:false` (colon-split shreds the v6 literal). It routes to fail-closed (safe — no leak), but a
  legitimate IPv6 proxy is silently unusable and the cell just loads nothing.
- **Fix:** add bracketed-IPv6 host handling (`[...]:port`) to both parse paths; keep fail-closed for the rest.

**L-3 · Empty-password colon proxy (`host:port:user`) is ambiguous with "needs credentials"**
- **Severity:** Low · **Confidence:** Medium. **Where:** [proxyParser.ts:67](src/shared/proxyParser.ts:67)
  (password `undefined` when the 4th field is empty) + `proxyNeedsCred` [proxyCreds.ts:62](src/shared/proxyCreds.ts:62).
- **Wrong:** a deliberately password-free authenticated proxy (`host:port:user`) reads as "password missing
  from keychain," so a shared-workspace open prompts for a password that never existed — and `resolveProxyCreds`
  may overwrite it from a stale keychain entry for that `host:port:user` key.
- **Fix:** track an explicit "credential-less by design" signal so the prompt + keychain hydration don't fire.

**L-4 · "Clear all storage" reload omits the HTTP cache + some storage buckets**
- **Severity:** Low · **Confidence:** Medium. **Where:** the `clear-all` reload clears
  `cookies, localstorage, indexdb, serviceworkers, cachestorage` ([index.ts ~2459/3351](src/main/index.ts:2459))
  but not `clearCache()` nor a full `clearStorageData()`; teardown (`disposeCellSession`) is more thorough.
- **Wrong:** a closed cell is cleaned more thoroughly than one the user explicitly asked to "clear all" on —
  ETag/HTTP-cache fingerprinting can survive the clear.
- **Fix:** have `clear-all` also `ses.clearCache()` and use the full `clearStorageData()` (no `storages` filter),
  matching teardown.

**L-5 · Corrupt credential blob fails open silently (no startup notice)**
- **Severity:** Low · **Confidence:** High. **Where:** `credStore.load()` catch → `cache = {}`
  [credStore.ts:43](src/main/credStore.ts:43).
- **Wrong:** an undecryptable `proxy-credentials.enc` resets the keychain to empty with no surfaced flag
  (unlike `settingsStore`, which sets `settingsWasReset` and shows a startup notice). Every proxied cell then
  silently becomes "password missing"; combined with C-1, restored cells could fall to direct egress with no warning.
- **Fix:** track a "creds reset" flag like `settingsWasReset` and include it in the startup notices.

**L-6 · Defense-in-depth redaction gaps in the workspace/last-session stores**
- **Severity:** Low · **Confidence:** High the gap exists, Low it's exploitable today. **Where:**
  `saveWorkspace` [workspaceStore.ts:47](src/main/workspaceStore.ts:47) writes the renderer-supplied
  `SessionFile` verbatim; `readLastSession` [index.ts ~1753](src/main/index.ts:1753) parses without
  `isValidSessionFile`.
- **Wrong:** the "data is redacted" guarantee lives entirely in the callers, not the stores. Safe today
  (callers feed redacted data and the renderer never holds a cleartext password), but a future caller that
  passes an un-redacted file would write secrets to a plaintext file; and one read path validates while
  another doesn't.
- **Fix:** re-run redaction inside `saveWorkspace`/the handler (mirror the proxy-pool store's `redactLines`),
  and gate `readLastSession` on `isValidSessionFile`.

**L-7 · Imported per-cell `override` stored without range validation**
- **Severity:** Low · **Confidence:** High. **Where:** `restoreSessionFile` → `cellOverrides.set(c.slotIndex, c.override)`
  [index.ts:1670](src/main/index.ts:1670) after only an `object` typecheck.
- **Wrong:** `zoomFactor` flows into `wc.setZoomFactor`, `viewportWidth`/`device` into emulation params, with
  no bounds — a hostile/garbage value from the untrusted file is applied directly (the live `CELL_SET_OVERRIDE`
  path *does* clamp these).
- **Fix:** run imported overrides through the same clamp/whitelist as the live override setter before storing.

**L-8 · Minor races / swallowed errors**
- **Severity:** Low · **Confidence:** Medium. Three small items: (a) `parkCell` mid-verify — `verifyProxy`
  holds the cell and awaits up to 12s; if the governor parks that slot meanwhile, the verified payload lands
  for a now-parked cell (cosmetic; self-heals on next `pushGridState`). _Fix:_ re-check `activeCells.has(slot)`
  before the final `safeSend`. (b) `CELL_LOAD_URL` [index.ts ~3326](src/main/index.ts:3326) swallows the
  `loadURL` rejection (`.catch(() => {})`) — a synchronous nav failure surfaces no error. (c) `disposeCellSession`'s
  un-awaited `clearStorageData` can land *after* a fast same-slot relaunch reuses the `cell-N` partition,
  wiping a sliver of the new session. _Fix:_ track an in-flight-clear promise per partition and await it before reuse.

---

**Audited and found SOUND (no action needed):** the new `evaluateEgress` leak logic (`leakChecked:false`
is correctly *not* treated as a pass — LiveView gates "Real IP hidden" on `leakChecked === true`; blank IPs
never match, so two unknowns are never a false leak); settings merge/sanitize is a strict key-by-key whitelist
(no `__proto__`/prototype-pollution surface); `restorableSettings`/`tier1Settings` strip all 7 Tier-2 keys;
proxy passwords are keychain-only and redacted on every disk/IPC exit; `passwords:false` export redacts **both**
the `password` field and the embedded `raw` line; `safeStorage` refuses to persist when no OS backend exists
(creds stay memory-only); Electron baseline is solid (contextIsolation on, nodeIntegration off, sandbox, a tight
production CSP on the renderer session, a broad permission deny-list with request+check handlers);
`isValidSessionFile` validates and clamps an imported file *before* destroying live state; `sanitizeWebUrl`
gates every `loadURL` choke point to http(s)/about:blank; crash auto-recovery is bounded by `crashMaxRetries`
with backoff + stale-wc guards; grid size/weights/page IPC inputs are clamped; `freshCellPartition` excludes
names held by active/parked cells; `PANOPTLY_USER_DATA` is test-only and set before settings load; and there is
no `console.*` anywhere in `src/main` (no credential-to-log path).

### 🧹 MAINTAINABILITY AUDIT — pending your review (2026-06-27)

> **Status: documented, NOT acted on.** A read-only audit of structure, naming, file decomposition,
> comment quality, docs, and developer experience — requested to make the codebase easier for
> engineers (incl. juniors) to navigate and work on in parallel without merge conflicts. Same
> template as the security audit (Where · What & why · Suggested direction). Grouped A-E; priorities
> are my estimate. A few items overlap the security audit (noted) — fixing them once covers both.

#### A · Main-process structure (`src/main/index.ts` is 3,387 lines — the #1 maintainability issue)

**A-1 · `src/main/index.ts` is a god-file: ~15 module-level mutable vars + ~10 registries shared by every concern**
- **Priority:** High. **Where:** [src/main/index.ts](src/main/index.ts) (whole file; 17 `// ──` section banners mark seams that are organizational fiction since everything shares one module scope).
- **What & why:** Proxy/verify/leak, sessions, cell lifecycle, grid layout, the app Menu, ~60 IPC handlers, the memory governor, emulation, workspace save/restore, and mirror mode all live in one file mutating the same file-local `let`s (`activeCells`, `directIpCache`, `panelHeight`, `soloedSlot`, …). Any two features collide on merge; a reader can't find "all per-slot state" (the maps are scattered across 700 lines). This single file blocks every other split.
- **Suggested direction:** Land the **keystone first** — extract a `cellRegistry.ts` (the per-slot maps + their interfaces + read helpers) and a `gridState.ts` (grid/inset scalars behind get/set accessors), since nothing else can move until shared state has a home. Then peel off cohesive subsystems with little shared-state coupling. Proposed layout:
  ```
  src/main/
    index.ts          # slim bootstrap: whenReady → loadSettings, createWindow, register*Ipc(deps)
    window.ts         # createWindow, BrowserWindow setup, resize/move, hover polling
    appMenu.ts        # buildAppMenu(deps) — File/Cells/Layout/View/Help template
    cellRegistry.ts   # ActiveCell/Parked/Placeholder types + all per-slot maps + readers
    gridState.ts      # grid/inset scalars behind accessors
    cellLifecycle.ts  # launchCell (unified, see A-2), close/park/remount/dispose + wireCell* helpers
    memoryGovernor.ts # enforceMemGovernor, governorPressureTick, breach/cooldown state
    proxyVerify.ts    # getRealPublicIp, verifyProxy, testProxyLine, directIpCache, app.on('login')
    gridLayout.ts     # gridLayout/getCellViewBounds/getSoloViewBounds/layoutAllCells
    rendererPush.ts   # safeSend, buildGridState, push{Grid,Nav,Parked,Mirror,Solo}State
    cellEmulation.ts  # emulation params/UA/viewport + injectGeo + frame/device WeakSets
    mirror.ts · stats.ts · sessionRestore.ts · workspaceIo.ts
    ipc/register{Cell,Grid,Workspace,Emulation,Mirror,Window}Ipc.ts   # ~60 handlers grouped by domain
  ```
  Sequence: registry/gridState → pure-logic moves (A-3) → cohesive subsystems → lifecycle unification (A-2) → IPC regroup (highest churn) last. Keep the E2E/visual suite green before+after each extraction — the teardown-race and destroyed-window guards (`safeSend`, stale-listener `wc !==` checks) must survive the move.

**A-2 · Two near-identical 100-line launch bodies have silently diverged (`launchOneCell` vs `CELL_LAUNCH`)**
- **Priority:** High. **Where:** `launchOneCell` [index.ts:2596](src/main/index.ts:2596) and the `CELL_LAUNCH` handler [index.ts:3208](src/main/index.ts:3208); `remountCell` [index.ts:1049](src/main/index.ts:1049) shares the same view-creation + event-wiring block.
- **What & why:** ~95% duplicated (teardown, partition choice, `setProxy`, `WebContentsView` creation, ~12 `wc.on(...)` wirings, hardening, load+verify). They've already drifted: `CELL_LAUNCH` wires `did-navigate → nav` while `launchOneCell` uses `onCellNavigated` (records HTTP status) — an accidental divergence (this is security **M-8**). Every fix must be made 2-3× and one copy rots. (`remountCell` missing `setProxy` is security **C-1** — the same "three copies" problem.)
- **Suggested direction:** Collapse to one `launchCell(item)` + shared `createCellView(partition, slot, opts)` and `wireCellEvents(wc, cell)` helpers used by launch, batch, and remount. Pick `onCellNavigated` as the single nav handler. This single fix also resolves C-1 and M-8.

**A-3 · Pure logic stranded in the god-file that belongs in `src/shared` (and would gain unit tests)**
- **Priority:** Medium. **Where:** `proxyRulesFor` [index.ts:142](src/main/index.ts:142), `FAILCLOSED_PROXY` [:159](src/main/index.ts:159), `isValidSessionFile` [:1582](src/main/index.ts:1582), `normalizeParkReason` [:1603](src/main/index.ts:1603), `DENIED_CELL_PERMISSIONS` [:2533](src/main/index.ts:2533), `MOBILE_UA`/`DESKTOP_UA` [:131](src/main/index.ts:131).
- **What & why:** These are pure functions/data with no Electron coupling, but they're stranded where they can't be unit-tested without booting Electron — against the repo's own documented pattern ("validation lives in `src/shared` pure + co-located `__tests__`; `*Store.ts` owns IO"). `isValidSessionFile` guards against data loss and *should* have tests.
- **Suggested direction:** Move to `src/shared/proxyRules.ts`, `src/shared/sessionFile.ts` (+ `__tests__`), and `src/shared/constants.ts`. Lowest-risk split; do it early to add coverage.

**A-4 · ~60 IPC handlers interleaved through the back half of the file (top merge-conflict surface)**
- **Priority:** Medium (folds into A-1). **Where:** `ipcMain.handle/on` calls sprinkled [index.ts:2354-3365](src/main/index.ts:2354).
- **What & why:** Registered as bare top-level side-effects interleaved with the functions they call, so the file reads as a stream of unrelated concerns and any two people adding a handler touch the same region.
- **Suggested direction:** One `register{Domain}Ipc(deps)` per domain (see A-1 tree), called from the slim bootstrap; pass dependencies explicitly.

#### B · Renderer + shared structure

**B-1 · `App.tsx` (1,510 lines) still holds several independent, extractable concerns (renderer merge-conflict epicenter)**
- **Priority:** High. **Where:** [src/renderer/src/App.tsx](src/renderer/src/App.tsx).
- **What & why:** The hooks phase extracted *state* but App.tsx kept the *behavior + JSX* for ≥5 unrelated features: the grid geometry/scroll engine (~757-1042 + the grid `<div>` render ~1364-1461: pager, custom scrollbars, wheel/keyboard nav), the `inspectorCell` view-model builder (~846-905, see B-4), the cell-tile/empty-pad render closures (~948-1019), the panel-resize drag/keyboard (~697-755, partly vestigial), and parked-cell bulk actions. Two engineers on the grid scroller vs the inspector mapping collide here every time.
- **Suggested direction:** Extract `cells/CellGrid.tsx` (grid render + geometry + pager + scrollbars), move the inspector-cell builder out (B-4), pull the cell-tile closures into the grid component, and delete/relocate the vestigial panel-drag. Target App.tsx as a ~400-line composition root.

**B-2 · Dead `config/tableColumns.ts` parallels the live column defs (a genuinely misleading second system)** — *verified*
- **Priority:** High (low-risk, high-clarity win). **Where:** [config/tableColumns.ts](src/renderer/src/config/tableColumns.ts) vs the live `TABLE_COL_DEFS` declared **inside** [TableView.tsx:61](src/renderer/src/table/TableView.tsx:61); `useTableColumns.ts` imports an array *from the component*.
- **What & why:** Verified: only `seedTableColumnPrefs` is used externally; `TABLE_COLUMNS`, `OPTIONAL_*`, `DEFAULT_HIDDEN_IDS`, `defaultTableColumnPrefs`, `ColId`, `SortCol/Dir` have zero external references and the file's comment cites a deleted "ProxyTable". A reader will wrongly believe `TABLE_COLUMNS` drives the table.
- **Suggested direction:** Delete the dead exports; move the live `TABLE_COL_DEFS` + `TableColDef` out of `TableView.tsx` into `table/tableColumns.ts` (so the hook imports from a module, not a component); dissolve the near-empty `config/` folder (B-6 below).

**B-3 · `shared/types.ts` (529 lines) is one dumping ground mixing ~6 unrelated domains**
- **Priority:** Medium. **Where:** [src/shared/types.ts](src/shared/types.ts).
- **What & why:** Settings, core cell/grid models, workspace/persistence, ~30 IPC payload shapes, stats, emulation, and a ~90-line Mirror block all in one flat file. The high-churn IPC-args sit next to the stable domain models, so unrelated PRs collide.
- **Suggested direction:** Split into `shared/types/{cell,settings,workspace,ipc,stats,emulation,mirror}.ts` with an `index.ts` barrel re-exporting all (call sites unchanged). The self-contained Mirror block is the cleanest first cut.

**B-4 · The `inspectorCell` view-model is built inline in App.tsx, far from the inspector folder it feeds**
- **Priority:** Medium. **Where:** App.tsx ~846-905 vs [shell/inspector/](src/renderer/src/shell/inspector/) (which owns the `InspectorCell` type + all the views).
- **What & why:** A 60-line, 3-state (live/placeholder/parked) pure mapping lives in the composition root, splitting one cohesive concern across two files and bloating App.tsx.
- **Suggested direction:** Move to `shell/inspector/buildInspectorCell.ts` as a pure, unit-tested function exported from the inspector barrel.

**B-5 · No `shared/` barrel or path aliases → fragile `../../../shared/...` import chains**
- **Priority:** Low. **Where:** 22 modules in `src/shared/` with no `index.ts`; e.g. `shell/inspector/LiveView.tsx` reaches `'../../../../shared/emulation'` (four levels).
- **What & why:** Import depth varies by nesting, so moving a file is a multi-import rewrite. (Note: the same-named `lib/proxyPools.ts` ↔ `shared/proxyPools.ts` pairs are an intentional "hook + pure re-export" pattern, not a defect.)
- **Suggested direction:** Add tsconfig + Vite path aliases (`@shared/*`, `@renderer/*`, `@ui`) so imports are depth-independent; this also flattens the `../../../` renderer-internal paths.

**B-6 · Minor: near-empty `config/` folder; inconsistent CSS file naming**
- **Priority:** Low. **Where:** `config/` (one file, mostly dead after B-2); CSS files are lowercased-no-separator and sometimes abbreviated (`celltile.css`, but `settings.css` for `SettingsDialog`, `bulkbar.css` for `BulkActionBar`).
- **Suggested direction:** Delete `config/` after B-2; adopt one CSS rule (kebab-case matching the component, e.g. `cell-tile.css`) applied opportunistically when a component is already being touched — not a standalone churn PR.

#### C · Comments & readability

**C-1 · STALE comment: `echoParse.ts` labels `ip.kingsleyramos.dev` as "(default)" — the real default is ipapi.co** — *verified*
- **Priority:** High (doc-correctness; the heavily-commented style means stale comments mislead). **Where:** [echoParse.ts:4](src/shared/echoParse.ts:4).
- **What & why:** The actual default is `https://ipapi.co/json/` ([constants.ts:79](src/shared/constants.ts:79), asserted by `echoFetch.test.ts`). The "(default)" tag is on the wrong endpoint — and `constants.ts`/`echoFetch.ts` correctly call ipapi.co the default, so the codebase contradicts itself. (CLAUDE.md on-disk is already correct.)
- **Suggested direction:** Move the "(default)" tag to the ipapi.co line; describe kingsleyramos as a tolerated alternate shape.

**C-2 · Likely BUG masked by a "crude bound check" comment: hover check compares X-distance to window HEIGHT** — *verified*
- **Priority:** Medium (possible real bug — needs a maintainer's call). **Where:** `startCellHoverPolling` [index.ts:1972](src/main/index.ts:1972): `if (relX < 0 || relY < 0 || cursor.x - wx > wh)`.
- **What & why:** `wh` is the window **height** (`const [, wh] = getSize()`), but it's compared against the cursor's **X** distance; there's no width check and no Y-vs-height check. Reads like a copy/paste error, and the "crude bound check" comment hand-waves over it so nobody looks twice.
- **Suggested direction:** Confirm intent; likely should bound X by width and Y by height (`relX > ww || relY > availH`). Flagging as a probable bug, not just a comment.

**C-3 · "vestigial" / converged-stub comments tell readers to ignore code that's still live**
- **Priority:** Medium. **Where:** App.tsx ~764 ("`panelHeightOverride` … now vestigial" — but it still has a `useState` + `startDrag` + `nudgePanel` feeding it); App.tsx ~612 (`starterSameUrl` and `starterUrlList` now have byte-identical bodies but are commented as two distinct cards).
- **Suggested direction:** Say "superseded by X; legacy path still runs" rather than "vestigial," or delete the dead path; collapse the two identical starter handlers or note "currently identical (same-URL broadcast not yet wired)".

**C-4 · Jargon-dense comments a junior can't follow (lead with intent, then the Electron internals)**
- **Priority:** Medium. **Where:** `wireLoadErrorCapture` onCompleted/onBeforeRedirect block [index.ts:757](src/main/index.ts:757); `FAILCLOSED_PROXY`'s `<-loopback>` token [index.ts:153](src/main/index.ts:153) (raw Chromium proxy-bypass syntax, unglossed).
- **Suggested direction:** One plain-language lead sentence (the goal) before the API detail; gloss `<-loopback>` as "Chromium syntax for *remove* loopback from the default bypass set."

**C-5 · Cryptic two-letter locals cluster in hot paths**
- **Priority:** Medium (readability). **Where:** `LiveView.tsx` ~58-118 (`pv`, `st`, `vui`, `ov`, `c`, `ch` in one ~120-line fn — `vui`/`st` are the worst); `cch`/`cfh` in the layout bounds math [index.ts:621](src/main/index.ts:621); `dm` in `CellTile.tsx`.
- **Suggested direction:** Rename the opaque ones (`vui→verifyUi`, `st→statusLabel`, `cch→chromeH`, `cfh→footerH`); `pv`/`c`/`dm` are idiomatic enough to keep.

**C-6 · Magic numbers without rationale**
- **Priority:** Low. **Where:** App.tsx ~835 (`< 70` ms wheel throttle), ~934 (`i * 90` ms parked-remount stagger).
- **Suggested direction:** Note they're empirical pacing values ("~one wheel notch", "spread native-view spawns") so a future editor knows they're tunable, not load-bearing.

> Note (positive): the heavy-comment style is mostly *high-value WHY* commenting (`safeSend` teardown, `freshCellPartition` leak rationale, fail-closed proxy). Over-commented trivia is rare; the dominant risk is **staleness (C-1/C-3)**, not verbosity.

#### D · Documentation gaps

**D-1 · No LICENSE file (and no `license` field in package.json)** — Priority: High. Without a license the code is "all rights reserved" — no one can legally fork/redistribute/contribute, conspicuous for a project that ships distributable installers. _Add a root `LICENSE` + matching `package.json` field._

**D-2 · No CONTRIBUTING.md — the (strong) branch/commit conventions live only in AI/tribal memory** — Priority: High. Stacked `design-refresh/NN` branches, never-commit-to-main, one-commit-per-unit, the `Co-Authored-By` trailer, add-to-qa-log-before-starting — a human contributor would violate these immediately. _Write CONTRIBUTING.md capturing them + the test gates (`typecheck`/`test:run`/`test:e2e`/`test:visual`)._

**D-3 · No ARCHITECTURE.md — the main/renderer/IPC mental model is duplicated in CLAUDE.md + README** — Priority: Medium. The "main owns WebContentsViews; renderer sends IPC; one session per cell; contextIsolation+CSP" model and the shell folder tree are split across an AI-onboarding doc and a user README, with the IPC surface discoverable only by reading `ipc.ts`. _Extract one ARCHITECTURE.md; have README + CLAUDE.md link to it._

**D-4 · No browsable user manual — the in-app HelpDialog (F1) is the only guide** — Priority: Medium. Thorough but only reachable by launching the app; a GitHub evaluator or pre-launch troubleshooter has no reference, and the deepest Settings (memory governor, crash backoff, DANGER allow-direct-fallback) are explained only via in-dialog tooltips. _Derive a `docs/user-guide.md` from HelpDialog content + a Settings reference._

**D-5 · README has no screenshots** — Priority: Medium. An inherently visual product (grid of live browsers, table/split/mirror) described entirely in text; committed visual baselines could seed a hero image. _Add a hero shot + 2-3 supporting shots near the top._

**D-6 · Install/run is dev-only; no download path; macOS build undocumented** — Priority: Medium. README only covers run-from-source / `build:win`; no Releases link for the non-developer target audience, and `build:mac` / DMG output isn't mentioned at all. _Add a Download section (Releases) + document the macOS build alongside Windows._

**D-7 · No CHANGELOG; version stuck at 0.1.0 while M1-M19 + Mirror shipped** — Priority: Low. Artifact filenames embed `${version}`, so every build collides on `Panoptly-0.1.0-*`. _Start a CHANGELOG (ROADMAP "Shipped" tables are ready-made source); bump versions per release._

**D-8 · No `.github/` (issue/PR templates) and no `docs/` index** — Priority: Low. External bug reports won't capture the OS/proxy-mode/leak context this app needs; the top-level `docs/` folder has no index. _Add minimal issue/PR templates + a `docs/README.md` index._

**D-9 · README accuracy drift** — Priority: Low-Medium. The README still documents a **"Config panel (Ctrl+`)"** that was *deleted* (commit `62664ae`); the tech-stack table says **"Electron 36"** (actually `^42.5.0`) and **"CSS Modules"** (actually global BEM per CLAUDE.md); a ROADMAP Phase-0 "tidy" item outlived its own fix. _Audit the README against the current shell (toolbar/view-bar/rail/inspector/table); align to HelpDialog._

#### E · Developer experience / tooling

**E-1 · (MUST) No lint tooling at all** — no ESLint/typescript-eslint/`react-hooks`/electron-security anywhere. With a multi-context Electron app + a hand-maintained `contextBridge` + CSP invariants, `react-hooks` exhaustive-deps bugs and missing-cleanup effects ship silently, and nothing guards the security invariants the E2E suite exists to protect. _Flat-config `eslint.config.js` (typescript-eslint `recommended`, `react-hooks`, `react-refresh`, `import`), per-area overrides for the node/web tsconfig split, land disabled-then-`--fix` to keep the diff mechanical. **Effort: M.**_

**E-2 · (MUST) No CI + no aggregate `verify` script** — no `.github/workflows/`; `typecheck`/`test`/`build` are separate invocations nobody runs on a PR. _Add `"verify": "typecheck && lint && test:run && build"` and a `ci.yml` running it on `windows-latest`; keep visual/E2E out of the default job (display constraint, E-10). **Effort: M.**_

**E-3 · (MUST, concrete bug) Stale Vitest coverage paths** — *verified* — [vitest.config.ts:19-20](vitest.config.ts) `coverage.include` lists `src/renderer/src/CellChrome.tsx` (moved to `cells/`) and `ConfigPanel.tsx` (deleted), so coverage silently under-reports. _Replace the hand-listed files with directory globs matching the current layout. **Effort: S.**_

**E-4 · (SHOULD) Renderer not type-checked in the build** — `electron-vite build` runs no `tsc`, so a renderer type error only surfaces at runtime (the documented footgun). _Fold `typecheck` into `verify`/CI before `build`, and/or add `vite-plugin-checker` for inline `dev` errors. **Effort: S.**_

**E-5 · (SHOULD) Dual IPC type source can drift** — `preload/index.ts` exports `PanoptlyAPI = typeof api` (auto-accurate) while `preload/index.d.ts` hand-redeclares the same interface (already structurally diverging for `createPlaceholder`); the renderer consumes the hand-written one. _Make `index.d.ts` `import type { PanoptlyAPI } from './index'` and only carry the `declare global` block. **Effort: S.**_

**E-6 · (SHOULD) No pre-commit hook** — nothing stops an unformatted/lint-broken commit; commit discipline is manual. _`simple-git-hooks` + `lint-staged` running `eslint --fix`/format on staged `*.{ts,tsx}`; keep whole-project typecheck in pre-push/CI. **Effort: S.**_

**E-7 · (SHOULD) No formatter + no `.editorconfig`** — no Prettier/Biome; cross-editor whitespace/line-ending drift is unguarded (notable on this Windows box). The strong hand-style means a naive `prettier --write` is a huge diff. _Add `.editorconfig` now (10-line, zero-churn); introduce Prettier tuned to the existing style in one isolated "format everything" commit, or adopt Biome (lint+format in one). **Effort: S/M.**_

**E-8 · (SHOULD) No Node / package-manager pinning** — no `engines`/`.nvmrc`/`packageManager`; a contributor on the wrong Node major can hit `net.fetch`/native-module surprises, and CI needs a pin anyway. _Add `engines.node` + `.nvmrc`. **Effort: S.**_

**E-9 · (SHOULD) No `.vscode/` debug configs** — an Electron app with separate main/preload/renderer processes is painful to debug without launch configs, and the harness gotchas (`ELECTRON_RUN_AS_NODE` strip, stale `electron/dist/path.txt`) could be encoded once. _Add `.vscode/launch.json` (compound main+renderer + "Debug Vitest current file"), `settings.json`, `extensions.json`. **Effort: S.**_

**E-10 · (NICE-TO-HAVE) cluster** —
  (a) **Coverage thresholds** in `vitest.config.ts` (start below current, ratchet up) once E-3 is fixed.
  (b) **`tsc --build` incremental typecheck** — both tsconfigs are `composite:true` with `.tsbuildinfo` on disk, but `typecheck` runs two independent `tsc -p` passes that don't reap the cache; switch to `tsc --build`.
  (c) **Encode the visual-regression display constraint** (needs ≥~1040px-tall display; this box auto-reverts) in a `playwright.config.ts` comment + keep visual on a manual-dispatch CI job.
  (d) **Track the stale-E2E reconciliation** as a qa-log task; convert known-stale specs to `test.skip(reason)` so red means red.
  (e) **Dependency hygiene** — non-blocking `npm audit` step or Dependabot/Renovate, with Electron pinned to its own PR.
  (f) **`PANOPTLY_DEBUG` logging toggle** for verbose main-process logging, documented next to the existing `PANOPTLY_*` env vars.
  (g) **CHANGELOG/release script** tied to electron-builder `publish` (pairs with D-7).

> **Net DX assessment:** type-safety is genuinely strong (`strict` on in both tsconfigs, IPC typed end-to-end, ~11 `any`/`as` sites total). The real gap is **enforcement & automation** — no lint, formatter, CI, or pre-commit — so the good type discipline can silently regress. Highest-leverage move: **E-1 + E-2 + E-6 together** (lint + CI + pre-commit).

### 🧪 TEST-COVERAGE AUDIT — pending your review (2026-06-27)

> **Status: documented, NOT acted on.** "What tests are we missing." Current state: **43 unit
> (Vitest)** + **41 E2E (Playwright)** — good breadth and the existing tests are assertion-rich, not
> smoke. The gaps cluster in (1) the **restore/remount path** (which is exactly why security **C-1**
> shipped uncaught), (2) the **leak-detection UI surfaces** (the pure `evaluateEgress` is unit-tested
> but nothing tests how the inspector/export interpret it), (3) **all 20 hooks** + a few pure
> `lib/`/`shared` modules, and (4) the **stale, partly-broken E2E suite**. NOTE: real coverage % is
> currently unreliable — the Vitest `coverage.include` points at deleted/moved files (see DX **E-3**).

**★ Headline: the E2E suite would NOT have caught C-1 (the restore-path real-IP leak).** Verified:
the only restore specs (`auto-restore.spec.ts`, `workspace-roundtrip.spec.ts`) assert cells
*reappear* (parked, right URL) and that the proxy *endpoint* survives the file round-trip — but
neither launches a restored cell through a **tagging proxy** and re-asserts the **exit IP**. The leak
is invisible to them by construction. The single highest-value test to add is **TC-E1** below.

#### Missing UNIT tests

**TC-U1 · Inspector verify-state machine + privacy "checks" — `shell/inspector/LiveView.tsx` (~58-132)**
- **Priority:** High. **Why it matters:** this is the *human-facing leak indicator*; a regression could
  render a leaking proxy as green "WORKING" — the exact failure leak detection exists to prevent.
  `evaluateEgress` is tested, but the inspector's interpretation of `direct`/`leakChecked`/`hasProxy`
  into leak/warn/ok/bad + the checks list is not.
- **What to test:** `verifyState` resolution order (dead→leak→intentional-direct→ok→pending);
  `leaking = direct && hasProxy` vs `intentionalDirect = direct && !hasProxy`; "Real IP hidden" passes
  ONLY when `verified && !direct && leakChecked===true`; `VERIFY_UI` titles ("REAL IP EXPOSED" vs
  "DIRECT" vs "WORKING").
- **Testability:** **needs extraction first** — pull the inline machine into a pure
  `deriveVerifyState(cell, {disableWebRtc})` (sibling to `inspectorHelpers.ts`) and unit-test directly
  (overlaps maintainability **B-4**). Without extraction it needs a brittle full component render.

**TC-U2 · `lib/loadErrors.ts` (`browserStatusTip`, `proxyStatusTip`)** — Priority: High. Pure/trivial,
  zero coverage today. Test the `proxyStatusTip` precedence (no-proxy → dead/`failMessage` → verified
  ip·geo join + "reachable" fallback → checking) and the dead/error tip composition. Drives the Table
  column tooltips. **Pure, no mocks.**

**TC-U3 · `shared/loadErrorCatalog.ts` (`describeLoadError`)** — Priority: High. Pure/trivial. Test the
  HTTP path (mapped 404/500; unmapped 4xx vs 5xx; both string-`"HTTP 404"` and numeric entry points),
  net-error path (`ERR_NAME_NOT_RESOLVED`→DNS), the **unknown fallback never returns blank** (the
  "never a blank error screen" invariant), and `{host}` substitution. **Pure, no mocks.**

**TC-U4 · `useExportResults.ts` — `proxyStatusKey` leak classification** — Priority: High
  (security-relevant). A leak must export as `'leak'`, never `'verified'` (mirrors the table fix). Test
  the filter predicate + the status ladder (none/unreachable/**leak**/verified/checking) + empty→toast.
  **Mockable; better: extract `buildResultRows(...)` as a pure fn and test that.**

**TC-U5 · `lib/cellName.ts`** — Priority: Medium. The shared name source for CellChrome + Inspector
  ("so the two never drift"). Test: label trumps all (trimmed); `dash` mode → "–"; `number` mode →
  `defaultName` else `slot+1`; whitespace fallbacks. **Pure, no mocks** — a one-file lock on the contract.

**TC-U6 · `useGridSelection.ts` (`applySelectPick`)** — Priority: Medium. Quick-pick → slot-set mapping
  (all excludes empty; dead folds 'dead'+'error'; live/crashed/muted); bulk-park/close exit select mode.
  Destructive ops over a stale selection are the risk. **renderHook + spies.**

**TC-U7 · `useAutoVerify.ts` re-verify cadence** — Priority: Medium. This is the cadence that catches a
  proxy that *starts* leaking after going live. Test the live-only filter, the 30s-dead / 3min-healthy
  intervals, no-proxy retry/recheck, and the `!pv`-in-flight skip. **renderHook + `vi.useFakeTimers()`.**

**TC-U8 · Lower-value:** `useTableColumns` (toggle/reset/persist), `shared/density.ts` (unknown→cozy
  fallback + the CSS-var key contract that drives native view sizing — one snapshot assertion), the
  side-panel/split nudge-clamp hooks (or just extend the existing `uiState` clamp tests). The remaining
  ~12 hooks are thin IPC-subscription wrappers — better covered by E2E than mock-heavy renderHook tests;
  not worth isolating. `shared/proxyPools`/`workspaces` are already covered transitively via the `lib/` re-export tests.

#### Missing E2E / integration tests

**TC-E1 · Restore preserves proxy egress (would catch C-1)** — Priority: **High (do this first).**
  Build on `auto-restore.spec.ts`'s own two-launch lifecycle + the existing harness primitives
  (`startProxy('ok')`, `nonLoopbackHost()` guard, `getVerified()`): launch a live proxied cell → restart
  / restore → **remount** → assert the exit IP matches the stub AND `proxy.requests` saw the
  post-restore call. **Today this fails — that's the point.** Pair with the C-1 fix as its regression test.

**TC-E2 · `evaluateEgress` leak surfaced in the UI** — Priority: High. The leak signal is unit-tested but
  never end-to-end. Add a **transparent/passthrough** tagging-proxy variant (echo returns the machine's
  real IP) and assert the cell reads `direct===true, leakChecked===true` (and the inspector shows
  "REAL IP EXPOSED"); plus a clean-proxy case asserting `direct===false`. Requires extending the
  verified-capture sinks (`installVerifiedSink`) to record `direct`/`leakChecked` (they currently don't).

**TC-E3 · Settings toggle applies to live cells (security H-5)** — Priority: Medium. No spec proves that
  flipping `proxyFallbackDirect` (or the WebRTC guard) re-applies to *already-live* cells vs only new
  launches. Drive a live proxied cell, kill the proxy, toggle the setting via IPC, force fresh traffic,
  assert the *new* setting governs the *existing* cell. Harness-mockable.

**TC-E4 · Remount into an occupied slot (security H-1)** — Priority: Medium. `parked.spec.ts` only
  remounts into an *empty* slot. Add: launch into slot 0, remount a parked cell targeting slot 0, assert
  the prior cell is cleanly torn down (no orphaned CDP page, partition disposed) or the remount is
  rejected. IPC + CDP page-enumeration.

**TC-E5 · Stale-verified after relaunch/restore (security H-2)** — Priority: Medium. `proxy-status-health`
  covers the *edit* case ("Edited — relaunch to apply") but not the restore case: a remounted cell keeps
  its old verified badge. After TC-E1, assert a restored cell reads **unverified** (not a carried-over
  green "Verified · IP") until actually re-launched/re-checked.

**TC-E6 · WebRTC actual-leak probe** — Priority: Low. `outbound-traffic.spec.ts` flags non-loopback
  *hosts* but doesn't force a STUN/ICE candidate-gathering path that would reveal the real IP out-of-band.
  Add an in-cell (CDP) `RTCPeerConnection` ICE probe asserting no real/private candidate egresses outside
  the proxy. (Ties to security **H-3**.) More involved; lower priority but a real privacy surface.

#### Stale-suite triage (the E2E reconciliation, security/maint. standing item)
- **Skip mechanism is clean for environment, absent for staleness.** Intentional guards use
  `test.skip(cond, 'reason')` — only the `nonLoopbackHost() === null` offline guard (in `real-ip-leak`,
  `proxy-launch`, `proxy-status-health`, `proxy-health`, `resilience`, `credential-safety`). There is **no**
  "stale-but-should-pass" marker — a redesign-broken spec just **fails** (selector/timeout). So a red run
  is the only staleness signal.
- **Likely-green (trust these):** specs driven purely via `window.panoptly.*` IPC + CDP —
  `session-isolation`, `session-leak`, `outbound-traffic`, `real-ip-leak`, `resilience`, `auto-restore`,
  `workspace-roundtrip`, `teardown-safety`. These encode the load-bearing security guarantees.
- **Likely-red (selector-coupled to the churned advanced-table UI):** `credential-safety`
  (`advanced-toggle`, `[aria-label="Proxy slots"]`), `proxy-status-health`, `proxy-launch`/`helpers.ts`
  (`getByPlaceholder('host:port')`, `'Launch all'`). No dead `ConfigPanel` references remain (the specs
  that drove it were deleted with it); the residual risk is placeholder/testid coupling. Visual baselines
  (`visual.spec.ts`) are explicitly stale (CLAUDE.md §15.9 regen pending).
- **Suggested direction:** triage each likely-red spec → fix selectors or `test.skip(true, 'stale: …')`
  with a reason so red means red; then the green set is trustworthy as a CI gate (DX **E-2**). Track as the
  standing "E2E reconciliation" item.

> **Coverage map of the privacy/security behaviors:** covered today — network-path no-leak/fail-closed
> (`real-ip-leak`), session/cookie/cache isolation (`session-isolation`/`session-leak`), credential never
> leaks (`credential-safety`), no call-home (`outbound-traffic`). **NOT covered** — restore-preserves-proxy
> (C-1 / TC-E1), leak-comparison-in-UI (TC-E2), settings-to-live-cells (TC-E3), remount-occupied-slot
> (TC-E4), stale-verified-on-restore (TC-E5), real WebRTC leak (TC-E6). The first three are the priority.

### 🛡️ THREAT-MODEL & PRIVACY-ARCHITECTURE AUDIT — 2026-06-27

> **Full artifact: [docs/THREAT-MODEL.md](THREAT-MODEL.md)** (the canonical, living security/privacy
> doc — read it in full before touching the proxy/verify/session/IPC/persistence paths). This is the
> summary; the doc has the complete matrices and is cross-linked to the security findings (C-1, H-#, M-#, L-#).

**What it is:** unlike the (tactical, bug-hunting) security audit, this is the *model* those bugs hang
off — written so a reviewer can judge whether the codebase is *coherently* private, not just spot-check it.

**Structure of the doc:** 7 ranked **assets** (the user's real IP/identity #1, then signal integrity,
per-cell isolation, creds, the non-IP fingerprint surface, local data, software integrity) · 5 **trust
boundaries** (renderer↔main, the untrusted cell page, the untrusted/transparent proxy, the echo service,
untrusted workspace files) · 6 **adversaries** · explicit **out-of-scope** (compromised OS, a proxy the
user trusts to log, ISP seeing proxy-use, perfect fingerprint indistinguishability) · an **asset×adversary
→ control → residual-risk matrix** · a **controls inventory** · and a **prioritized residual-risk list (§9)**.

**Key conclusions:**
- **Controls that HOLD** (verified against code): fail-closed proxy routing; real-IP **leak detection**
  (`evaluateEgress`, exit-IP vs real-IP, `leakChecked:false` never a pass); keychain-only credentials with
  dual-field export redaction; process isolation (contextIsolation/sandbox/CSP/permission deny-list/no
  main-process logging); per-cell session partitioning; `sanitizeWebUrl` + `isValidSessionFile` + Tier-2
  settings stripping on dialog load.
- **Top residual gaps** (all already in the security findings; none fixed): **C-1** restore-path real-IP
  leak (the #1 thing to fix — defeats the core asset on app-restart/workspace-open); the **A5 fingerprint
  cluster** (H-3 WebRTC measured-not-claimed, H-4 timezone, M-1/M-2 geo, M-3 client-hints, M-4 locale,
  M-13 per-cell identity) — a perfect proxy with a mismatched timezone still deanonymizes; **M-5** echo
  integrity (a transparent proxy can forge "masked"); H-2 stale verdict; the untrusted-input hardening set
  (M-6/M-7/M-11/L-7); cred/storage hygiene (L-1/L-4/L-5).
- **New framing this audit adds:** the fingerprint gaps (previously scattered Mediums) are now grouped as a
  single coherent "make the non-IP identity consistent with the proxy" workstream (residual-risk #2) — how
  a senior reviewer would want them prioritized, not as isolated bugs.

### 🔭 OBSERVABILITY & ERROR-HANDLING AUDIT — 2026-06-27

> **Status: documented, NOT acted on.** Audit #2 of the program. The question a senior asks: *"a user
> reports a leak (or a lost workspace) in the field — how do I debug it?"* Today's answer: **you can't.**
> Same template (Where · What & why · Suggested direction). Findings prefixed **OBS-M** (main) / **OBS-R**
> (renderer). The constructive **proposed design** at the end is the part that earns the senior's respect.

**★ Headline:** the app has **near-zero observability** — **0 `console.*` in all of `src`**, no logger, no
crash reporting, no global `uncaughtException`/`unhandledRejection`, no React error boundary. In a
**packaged build there is effectively no error surface at all** — an unhandled error either silently
no-ops or silently kills the app, and every verify/leak result is computed and thrown away at point of
use. The deliberate no-`console.*` rule (for credential hygiene — a real constraint, since proxy passwords
flow through main) is *correct*, but it was never replaced with a **redaction-aware** alternative, leaving
a vacuum.

#### Main process

**OBS-M1 · `getRealPublicIp` swallows its error and returns `null` → silently downgrades leak detection** — *verified*
- **Priority:** High (security-relevant). **Where:** `getRealPublicIp` catch [index.ts](src/main/index.ts) (`catch { return null }`).
- **What & why:** `null` makes `evaluateEgress` return `leakChecked:false` ("can't prove a leak either way").
  So a flaky echo / transient network error **silently weakens the core privacy check**, and the thrown
  error (timeout vs DNS vs 5xx) — the single most useful datum for a "my real IP leaked" report — is
  discarded. Ties to threat-model A2 / **M-5**.
- **Suggested direction:** `log.warn('leak.realip.fail', {err})` before `return null` so a downgraded check is explained.

**OBS-M2 · Every persistent write fails silently** — Priority: High. **Where:** the `persist()`/`flush()`
  catches in `settingsStore`, `windowStateStore`, `workspaceStore`, `proxyPoolStore`, `credStore`, and
  `persistLastSession` ([index.ts](src/main/index.ts)). A read-only/full disk or permission error means
  settings / window geometry / **named workspaces** / **proxy pools** / **the encrypted credential blob** /
  the auto-restore snapshot are not written, and the user is **never told**. "Must not crash the launch" is
  right; "must be invisible" is not — this is half the root cause of "the app won't restore my workspace."
  *Direction:* `log.error('store.write.fail', {file, err})` in each catch.

**OBS-M3 · Corrupt file silently resets to empty for 5 of 6 stores** — Priority: High (= security **L-5**,
  generalized). **Where:** the `load()` catches. Only `settingsStore` is a good citizen (sets
  `settingsWasReset`, surfaced once via `wasSettingsReset()`). `credStore` / `workspaceStore` /
  `proxyPoolStore` / `windowStateStore` / `readLastSession` reset with **no flag, no surface** — a corrupt
  `proxy-credentials.enc` silently loses every saved password; a corrupt `last-session.json` silently
  abandons restore. *Direction:* generalize the `settingsWasReset` pattern to all stores → a startup notice.

**OBS-M4 · `loadURL` rejections dropped at launch/remount/redirect-deny** — Priority: Medium. **Where:**
  `index.ts` launch (`.catch(() => pushStatus('dead'))`), `remountCell` (`.catch(() => {})`), the
  redirect-deny reloads. The *reason* a page never loaded (proxy/cert/DNS detail in the rejection) is thrown
  away — only a 'dead' status remains. `wireLoadErrorCapture` partly compensates via `did-fail-load`, but the
  `loadURL` rejection itself is lost, and this is the **leak-investigation path** (a proxy that failed/fell
  back has its only error string here). *Direction:* `log.warn('cell.load.fail', {slot, host, err})`.

**OBS-M5 · No global safety net; startup `whenReady().then(...)` has no `.catch`** — *verified* — Priority: High.
  **Where:** [index.ts:3367](src/main/index.ts:3367) `app.whenReady().then(() => { loadSettings(); createWindow(); … })`
  with no `.catch`; no `process.on('uncaughtException'|'unhandledRejection')` anywhere. **If `loadSettings()`
  or `createWindow()` throws, the app silently fails to start** with zero diagnostics (no terminal in a
  packaged build). An unhandled rejection inside a handler rejects the renderer's `invoke` (only surfaces if
  the renderer awaited it) or vanishes. *Direction:* add the three handlers + the missing startup `.catch`,
  all routed to the logger; `crashReporter.start({uploadToServer:false})` for native minidumps.

**OBS-M6 · Verify/leak results are never retained** — Priority: High. Each `CELL_PROXY_VERIFIED`
  (`direct`/`leakChecked`/`errorType`/exit IP/latency) is pushed to the renderer and dropped — there's no
  history, no timestamp, no "which proxy, which exit IP, vs which real IP." This is the exact record needed
  to action a "leaked my IP" report. *Direction:* `log.info('cell.verify', {...})` per result → the verify history.

> **Swallows that are FINE (do NOT "fix"):** the ~20 best-effort cleanup/teardown catches — `safeSend` to a
> torn-down window, `disposeCellSession` cache/storage clears, mirror-deliver to a torn-down view,
> `setWebRTCIPHandlingPolicy` "unsupported build", `setZoomFactor`, geo-injection `executeJavaScript`. A logger
> would only ever emit these at `debug`. The dangerous swallows cluster in exactly two areas the field reports
> name: **verify/leak** (M1, M4, M6) and **persistence I/O** (M2, M3).

#### Renderer

**OBS-R1 · No error boundary anywhere → any render throw is a full white screen** — *verified* — Priority: High.
  **Where:** [main.tsx:66](src/renderer/src/main.tsx:66) `createRoot(...).render(<StrictMode>…)` with no boundary;
  `App.tsx` is one ~1,500-line component (blast radius = the whole app, not one cell). Triggers run on
  server-pushed IPC data with no shape validation (e.g. `memWarning` does `(d.ramMb/1024).toFixed(1)` on the
  raw payload; the inspector/grid read deeply into `pv`/`proxy`/`navState`). React unmounts the entire root on
  an uncaught throw → blank window, no recovery. *Direction:* a **root** `ErrorBoundary` (recoverable "Reload"
  fallback) + **region** boundaries around `CellTile` (per-cell isolation), `Inspector`, `TableView`,
  `AppOverlays`; `componentDidCatch` forwards to main (R3).

**OBS-R2 · User-initiated launch/save/restore/cred failures are silently swallowed — and several falsely toast success** — *verified* — Priority: High.
  **Where:** `void window.panoptly.cell.launch(...)` (App/LiveView/CellTile/TableView), the auto-restore IIFE
  (`App.tsx:433`, no try/catch), `WorkspaceSection.tsx:41-46` (`await snapshot()` then **unconditional**
  `toast.success("Saved workspace")` — verified), `restoreWorkspace` ("Opened …" regardless), the document-menu
  one-liners, `MissingCredsDialog` cred-save (closes as if it worked). `ipcMain.handle` rejections become
  unhandled renderer rejections with no UI feedback; the **false-success** cases are data-loss-adjacent (the
  user believes a save succeeded). *Direction:* route the `void window.panoptly.*` family through one `invoke()`
  wrapper that catches, toasts user-initiated failures, and logs the rest; move success toasts **after** the
  awaited op resolves (and have main resolve only on real completion).

**OBS-R3 · No global renderer error handler → main has zero visibility into renderer crashes** — Priority: High.
  **Where:** `main.tsx` has no `window.onerror`/`onunhandledrejection`. Every render throw / rejected
  `void window.panoptly.*` terminates in a console that doesn't exist in a packaged build. *Direction:*
  register both, forward `{message, stack, source}` to main over a new one-way `RENDERER_ERROR` IPC → the main
  logger; the root boundary's `componentDidCatch` uses the same channel.

**OBS-R4 · Toast coverage is ad hoc — IPC rejections are reliably the silent ones** — Priority: Medium.
  Client-side validation + success confirmation surface well (empty export, no IPs, no proxy, mem-governor,
  startup notices); **not one** `await window.panoptly.*` rejection surfaces to a toast. No shared convention —
  each call site decides, and most chose silence. *Direction:* adopt explicitly — **user-initiated failure →
  `toast.error`; everything else → log to main** — enforced by the `invoke()` wrapper (R2), not per-call discipline.

**OBS-R5 · Mount-time reads degrade silently to defaults** — Priority: Medium. `settings.getAll().then(...)`
  (App mount) and `getGridState().then(setGridState)` ([useCellServerState.ts:33](src/renderer/src/hooks/useCellServerState.ts:33))
  have **no `.catch`**; on rejection the app silently proceeds with `DEFAULT_APP_SETTINGS` / no grid. The
  settings one is the most consequential. *Direction:* add `.catch` (log + optional toast) to the mount reads.

#### Proposed observability design (the constructive deliverable — do NOT implement yet)
1. **`src/main/log.ts` — leveled, redaction-aware logger.** `debug|info|warn|error`; default threshold `warn`,
   lowered to `debug` by a `PANOPTLY_DEBUG=1` env gate (mirroring the existing `PANOPTLY_DEVTOOLS`). Structured
   `{ts, level, scope, msg, data}` records. **Mandatory redaction:** never accepts a raw proxy line/`ProxyConfig`
   — reuses `redactProxy`/`redactRaw` + a key denylist (`password`,`raw`). This is what makes logging safe given
   creds flow through main, and fills the vacuum the no-`console.*` rule left.
2. **In-memory ring buffer (always-on, ~2-5k records) + optional file** under `userData/logs/` when
   `PANOPTLY_DEBUG`. The ring buffer is what "Export diagnostics" reads — today a field report arrives with zero history.
3. **Wire only the dangerous swallows** (M1 realip-fail, M6 verify history, M2/M3 persistence) + lifecycle
   transitions at `debug`. Leave Bucket-A cleanup swallows alone.
4. **Global safety net:** the three handlers + the startup `.catch` (M5) + `crashReporter` for native crashes.
5. **Renderer:** root + region `ErrorBoundary` (R1); `window.onerror`/`onunhandledrejection` → `RENDERER_ERROR`
   IPC → main logger (R3); one `invoke()` wrapper enforcing the toast-vs-log convention (R2/R4).
6. **User-facing "Export diagnostics"** — a menu/Settings action serializing the redacted ring buffer + a
   redacted settings snapshot + recent verify/leak history to one JSON via the existing save dialog. It is
   currently the **only** way a developer could get *any* data off a field machine, and that path doesn't exist.
> **Build order (when greenlit):** logger+ring buffer → wire M1/M6 (leak history) + M2/M3 (persistence) →
> global handlers + startup `.catch` → root `ErrorBoundary` + `invoke()` wrapper → Export diagnostics → crashReporter.
> The first three close the two exact gaps the named field reports fall into.

### ⚡ PERFORMANCE & RESOURCE-EFFICIENCY AUDIT — 2026-06-27

> **Status: documented, NOT acted on.** Audit #3. Most on-point dimension for an Electron app running
> dozens of proxied Chromium views. Findings **PERF-M** (main) / **PERF-R** (renderer). The unifying
> insight: **the dominant cost is architectural** — frequent full-grid pushes meet an unmemoized,
> root-state-owning renderer, so a 30-cell grid re-renders *everything* ~150× during a batch launch and
> twice every 2 s at idle. None of this is a micro-optimization; it's the shape of the data flow.

**★ Headline:** today, **one cell's nav update (or a 2 s idle stats tick) re-renders all N cell tiles +
the table + inspector + shell**, and **one `layoutAllCells` repositions all N native views via an
O(N²) layout recompute**. Both scale the wrong way with cell count — the exact axis this app is built to push.

#### Main process

**PERF-M1 · `pushGridState`/`layoutAllCells` are never coalesced — push storm on batch launch** — Priority: High.
  **Where:** `pushGridState` (42 call sites), `layoutAllCells` (25), [index.ts](src/main/index.ts); the only
  coalescing in main is the 8 ms resize debounce. Each `pushGridState` serializes the *whole* grid + one IPC
  send. The per-cell load listeners each call it (`did-start-loading`→loading, `did-finish-load`→live, plus
  `wireLoadErrorCapture`'s duplicate listeners), so a single page load emits ~4-6 full grid pushes →
  **~120-180 full-grid serializations for a 30-cell batch.** *Direction:* a single coalesced
  `markGridDirty()`/`markLayoutDirty()` scheduler (`queueMicrotask` a `flush()` doing ≤1 build+send and ≤1
  layout per tick); route all sites through it; collapse the duplicated `did-start-loading`/`did-finish-load`
  listeners (wired 2-3×).

**PERF-M2 · `layoutAllCells` is O(N²): it recomputes the full grid layout once per cell** — *verified* — Priority: High.
  **Where:** [index.ts:659](src/main/index.ts:659) precomputes `layout`/`order` for the visibility check, then
  inside the loop calls `getCellViewBounds(i)` ([index.ts:613](src/main/index.ts:613)) which **re-runs
  `cellOrder()` + `getSlotRects()` → a full `computeGridLayout()` per cell.** So N cells ⇒ ~N full layout
  passes (+ N array sorts) per `layoutAllCells`, and it fires on every scroll step, page flip, resize tick,
  panel drag, inset/density/emulation change, and governor park. *Direction:* compute the layout + packed
  order once, then index `layout.cells[pos]` directly in the loop (pass the precomputed rect into the bounds
  calc); memoize `cellOrder()` behind a dirty flag.

**PERF-M3 · `setBounds`/`setVisible` called on every native view with no diffing** — Priority: High.
  **Where:** [index.ts:666-683](src/main/index.ts:666). Every `layoutAllCells` repositions **all N** native
  `WebContentsView`s unconditionally, even when most didn't move (a snap-scroll that only flips visibility, a
  panel drag that shifts every cell by an identical delta). `setBounds` on a native view is a compositor op;
  N× per drag/scroll tick is the dominant interactive cost. (`syncCellEmulation` *does* diff via `lastEmuSig`
  — good — but bounds/visibility don't.) *Direction:* track last-applied bounds per view; skip when unchanged.
  Combined with M2, a drag tick goes from O(N) layout passes + O(N) native ops to O(changed cells).

**PERF-M4 · Stats poll (every 2 s) always runs — minimized, idle, and with 0 cells** — Priority: Medium.
  **Where:** `startStatsPolling` [index.ts:1451](src/main/index.ts:1451). Every tick: `app.getAppMetrics()`
  (walks all Electron processes — cost grows with cell count), `totalmem()`/`freemem()` syscalls, a per-cell
  `getOSProcessId()` loop, and **2 IPC sends** — forever, including when the window is hidden/minimized and
  when `activeCells.size === 0`. Unlike the hover poll, it is NOT suspended on blur/hide. *Direction:* pause
  or slow to ~10 s when hidden/minimized; skip the per-cell loop + `CELL_STATS_UPDATE` when 0 cells; send only
  on material change.

**PERF-M5 · Cell-hover poll runs at 20 Hz and recomputes the full grid layout every tick** — Priority: Medium.
  **Where:** `startCellHoverPolling` [index.ts:1964](src/main/index.ts:1964) (`setInterval(…, 50)`). 20×/sec it
  calls `getCursorScreenPoint()` + **`getSlotRects()` → full `computeGridLayout()`**, regardless of whether the
  cursor moved or any cell exists. (Correctly suspended on blur/minimize — good — but full-rate while focused
  over a static cursor / empty grid.) *Direction:* cache slot rects (invalidate on layout change) so the tick
  is a point-in-rect test; early-out at 0 cells; skip when the cursor point is unchanged; consider ~10 Hz.
  (Also re-flags the `cursor.x - wx > wh` X-vs-height bound bug — maintainability **C-2**.)

**PERF-M6 · `httpStatusBySlot` is never deleted/cleared → unbounded per-slot growth** — *verified* — Priority: Medium.
  **Where:** [index.ts:884](src/main/index.ts:884) — `set`/`get` only, **no `.delete`/`.clear` anywhere**, and
  it's not cleared in `CELLS_CLOSE_ALL` (which does clear the other per-slot maps). Slot indices increase
  monotonically (`nextSlotIndex` = max+1), so a long append/close/append session leaks one stale `number` per
  slot ever used. (`cellOverrides`/`errorHiddenSlots` are likewise only cleared on close-*all*, not single
  close.) Tiny per entry but strictly unbounded. *Direction:* `httpStatusBySlot.delete(slot)` in `CELL_CLOSE`
  + `.clear()` in close-all; same for the two maps cleared only on close-all.

> **Note (FIXED / informational):** the old per-launch *session* leak (`cell-<slot>-<Date.now()>` partitions)
> is **fixed** — `freshCellPartition` reuses a bounded `cell-<slot>` name and `disposeCellSession` clears it.
> One renderer process per cell is inherent to the isolation guarantee (the memory governor is the mitigation).
> **`perf.spec.ts` has stale finding strings** citing the removed code — reconcile during the E2E pass.

#### Renderer

**PERF-R1 · No `React.memo` + root `App` owns all state → every IPC push re-renders the whole tree** — Priority: High.
  **Where:** `App.tsx` (one ~1,500-line component owning `gridState`/`navStates`/`proxyVerified`/`cellStats`/
  `stats` and rendering all tiles + shell + inspector + table inline); `React.memo` in **0 files**; `CellTile`
  is a plain function. Trace: one cell's `CELL_NAV_STATE` → `setNavStates` → `App` re-renders → all N tiles +
  shell + inspector + (Split/Table) `TableView` reconcile. Steady-state multipliers: the **2 s stats tick**
  re-renders the whole tree twice every 2 s *even at idle* (the stat is `display:none` but still drives React);
  a 30-cell batch ⇒ ~150-180 full `App` re-renders. *Direction:* `React.memo(CellTile)` (with R2), move
  high-frequency `stats`/`cellStats` into a leaf subscriber (status bar / inspector) so a stats tick doesn't
  touch the grid, and/or a per-slot selector store (`useSyncExternalStore`) so each tile subscribes to only its
  slot. **Highest-leverage finding.**

**PERF-R2 · Per-render inline closures defeat any future `React.memo`** — Priority: High (coupled with R1).
  **Where:** the `cellTile`/`emptyPad` closures in `App.tsx` pass fresh inline arrows to every tile
  (`onHoverEnter`, `onFocus`, `onSelect`, `onToggleSelect`, `onActivateParked`, …), and `AppShell` gets inline
  closures too — so even with `React.memo`, prop comparison fails for all N tiles every render → memo yields
  zero benefit. *Direction:* stable per-slot callbacks (pass `index` + one stable `onAction(index, type)`
  dispatcher, or memoized per-slot handler bundles); same for `AppShell`/`Inspector`. This is the prerequisite
  that makes R1's memo actually pay off.

**PERF-R3 · Map-clone churn invalidates search/table memos on every per-cell update** — Priority: Medium.
  **Where:** `useCellServerState` does `setNavStates(prev => new Map(prev).set(...))` per update (new identity);
  that identity is a dep of `searchCells` (`buildSearchRows`) and `TableView`'s `rows` (`buildTableRows`) +
  `filtered` (re-filter + **re-sort**). So one cell's update re-derives search rows + the entire table
  projection + sort — and in Split view that also fires every 2 s stats tick (via `cellStats` identity). The
  clone itself is cheap; the unmemoized consumers are the cost. *Direction:* keep per-slot objects referentially
  stable for unchanged slots so memoized row components bail; addressed largely by R1/R5.

**PERF-R4 · `computeGridLayout` + scroll handlers unmemoized → geometry recomputed on every render** — Priority: Medium.
  **Where:** `computeGridLayout` runs unmemoized in the `App` body, so the full grid geometry is recomputed on
  every stats tick / nav push even when the layout is identical; the wheel/scroll handlers are re-created each
  render. (The wheel path itself is fine — throttled 70 ms, discrete steps, no `getBoundingClientRect`.)
  *Direction:* `useMemo` the layout on its real inputs; `useCallback` the handlers.

**PERF-R5 · Table is not virtualized (grid tiles ARE layout-windowed; the table isn't)** — Priority: Medium
  (High at 50+ cells in Table/Split). **Where:** the grid only mounts on-screen tiles (gated by `rect.visible`)
  — a saving grace — but `TableView` mounts a `<tr>` per filtered row, each with ~13 `<td>`s incl. `EditableCell`
  (own `useState`/`useEffect`), reconciled on every `rows`/`filtered` change (per R3, every nav/verify push and
  every 2 s in Split). *Direction:* virtualize the table body (windowed rows) + `React.memo` the row keyed on a
  stable per-row data object.

> **Clean (no action):** IPC subscriptions are stable (`[]` deps, return unsubscribe — no re-subscription
> churn); `useAutoVerify` reads via refs correctly; StrictMode double-invoke is dev-only. The dominant cost is
> **R1 + R2 as one coupled fix** (`React.memo(CellTile)` + stable callbacks + move stats out of the root),
> which would cut steady-state and batch re-renders by ~N×.

#### Proposed profiling harness + budgets (do NOT implement yet)
`perf.spec.ts` already covers **memory** (plateau, park/remount leak, launch/close leak, close-all recovery,
cold-launch timing) but **not** push/layout/IPC fan-out — where M1-M3 + R1 live. Add **test-only counters
behind `PANOPTLY_PERF=1`** (no prod cost): increment in `pushGridState`, `layoutAllCells`, a `setBounds`
wrapper, and IPC send; read via `electronApp.evaluate(() => global.__perf)`. Proposed budgets to assert:

| Metric | Budget | Catches |
|---|---|---|
| Cold launch (t0→API ready) | ≤ ~5 s median (tighten from the 30 s sanity ceiling once baselined) | regressions |
| RSS per cell (steady) | ≤ ~70-90 MB/cell (promote perf.spec's INFO to an assertion) | memory creep |
| Full grid pushes / 30-cell batch | ≤ ~2×N (~60); today ~120-180 | **M1** |
| `computeGridLayout` calls / `layoutAllCells` | ≤ 1; today ≈ N | **M2** |
| Native `setBounds` / scroll step | ≤ cells-that-moved; today = N | **M3** |
| IPC msgs/sec idle (focused, empty grid) | ≤ ~1/s; today stats 2 s + hover 20 Hz | **M4/M5** |
| IPC msgs/sec idle (window hidden) | ≈ 0; today stats still runs | **M4** |
| Per-slot map size after launch/close ×100 | returns to ~0; today `httpStatusBySlot` grows | **M6** |

The fan-out counters convert M1/M2/M3/M5 from "read the code" into regression gates, offline on the existing fixtures.

### 🔀 CONCURRENCY & ASYNC-CORRECTNESS AUDIT — 2026-06-27

> **Status: documented, NOT acted on.** Audit #4 — the systematic pass behind the two races the security
> audit smelled (M-10, L-8). Findings **CONC-#**. Everything is single-threaded JS, so **synchronous**
> handlers (`CELL_CLOSE`, `CELL_PARK`, `CELLS_CLOSE_ALL`, grid setters) are atomic; **all** hazards are
> between an **async** handler that has yielded at an `await` and any handler that fires in that window.

**★ Root causes (the senior takeaway — fix these patterns, not just the instances):**
1. **No per-slot serialization, and registry mutations aren't re-validated across `await`s.** Every High
   finding is the same shape: an async handler captures `cell`/`wc`/`ses`/`slot`, yields at an await
   (`setProxy`, `maybeClearCookies`, `clearStorageData`, the 12 s verify fetch, `launchOneCell`), and
   resumes assuming the slot still holds the same occupant. The codebase **already has the correct idiom** —
   `if (cell.view.webContents !== wc) return` — but applies it only inside **event listeners**, never after
   **handler awaits**. *Mechanical fix:* capture a per-slot generation token (or the `cell` ref) at entry,
   re-check `activeCells.get(slot) === cell && !wc.isDestroyed()` after every await, tear down what you built
   if superseded. A small per-slot in-flight-promise map makes launch/close/park/remount mutually exclusive
   and kills the whole class.
2. **`activeCells.set` is not uniformly preceded by occupant teardown.** Launch tears down `existing` first;
   `remountCell` doesn't (security H-1), and a launch race defeats even the existing teardown. *Fix:* one
   "claim slot" helper that always evicts+disposes the prior occupant atomically.
3. **Async results are delivered by slot *index*, not slot *identity*.** `verifyProxy` and `directIpCache`
   key on the bare integer with no check the slot still holds the producing session, and no network-change
   invalidation. *Fix:* validate `session ===` before `safeSend`; invalidate TTL caches on network change.
4. **Quit-time flush is inconsistent across the debounced stores** — window-state + creds flush on quit,
   **settings does not**. *Fix:* one place flushes all debounced stores on the first of `before-quit`/
   `window-all-closed`.

#### High

**CONC-1 · Launch awaits after `activeCells.set` — close/park during the await operates on a doomed cell** — Priority: High.
  **Where:** `launchOneCell` ([index.ts:2596](src/main/index.ts:2596)) + `CELL_LAUNCH` ([:3208](src/main/index.ts:3208)).
  Two windows: (a) the pre-`set` `await ses.setProxy` — a `CELL_CLOSE` here finds no occupant → **the close
  silently no-ops, then the launch goes live anyway** (the user's close "succeeded" with no effect); (b) the
  post-`set` `await maybeClearCookies` — a `CELL_CLOSE` tears the cell down, then the launch resumes and runs
  `pushStatus`/`loadURL`/`verifyProxy` on the **closed** webContents. *Guard:* re-check `activeCells.get(slot)===cell && !wc.isDestroyed()` after each await.

**CONC-2 · Two concurrent same-slot launches orphan a WebContentsView** — Priority: High.
  **Where:** the `activeCells.set` in both launch paths. Launch A yields on `setProxy` before its `set`;
  Launch B (double-click, or a restore wave racing a user launch, or placeholder→launch) sees no occupant,
  builds + `addChildView` + `set`s cell-B; A resumes and `set`s cell-A, **overwriting cell-B in the map** →
  view-B is parented but never in `activeCells`, never laid out, never closed → leaked view+session+process.
  *Guard:* serialize per-slot launches (in-flight promise map) or re-check occupancy before `set`.

**CONC-3 · `remountCell` overwrites an active occupant without teardown** — Priority: High (= security **H-1**, confirmed + extended).
  **Where:** [index.ts:1079](src/main/index.ts:1079) `activeCells.set(targetSlotIndex, cell)` with no prior
  `get`/teardown — the one slot-claiming path that doesn't evict first. Triggers: remount onto an occupied
  slot, two `PARKED_REMOUNT` racing the same slot, a restore wave racing a launch, or a malformed file with
  **duplicate `originalSlotIndex`** (`isValidSessionFile` doesn't dedupe). *Guard:* mirror the launch teardown
  block before `set`; dedupe slot indices on import.

**CONC-4 · `verifyProxy` result (up to 12 s await) is delivered by slot index, not identity → cross-cell IP mislabel** — Priority: Med-High (security-relevant — threat-model A2).
  **Where:** `verifyProxy` ([index.ts ~382](src/main/index.ts:382)); the `await Promise.race([fetch, 12s])` +
  `await getRealPublicIp()` open a long window; every `safeSend(CELL_PROXY_VERIFIED, {…, slotIndex})` keys on
  the bare integer with **no slot-identity re-check**. If the slot is closed+relaunched (or a parked cell
  remounted there) during the fetch, the renderer paints **cell-B's footer with cell-A's exit IP + a green
  "verified" badge** — the user trusts the wrong IP. `configuredDirect` is also computed at entry from a cell
  that can be replaced mid-await. *Guard:* capture the cell/session at entry; before each `safeSend`, re-check
  `activeCells.get(slot)?.view.webContents.session === ses`.

#### Medium

**CONC-5 · `directIpCache`/`realIpInFlight` cross-network staleness → false leak/no-leak verdicts** — Priority: Medium.
  The real IP is TTL-cached (60 s) and coalesced; a real IP fetched on network-A is compared against exit IPs
  on network-B for up to a minute after a proxy/VPN/network flip — **nothing watches the network** despite the
  comment claiming "re-fetched if the network changes." Can produce a hard "LEAK" (or false "no-leak") on a
  stale comparison. *Guard:* invalidate on `powerMonitor`/network-change; or shorten the TTL; don't render a
  hard LEAK on a possibly-stale comparison.

**CONC-6 · Settings is NOT flushed on quit (sub-250 ms change before quit is lost)** — *verified* — Priority: Medium.
  **Where:** `settingsStore.schedulePersist` (250 ms `setTimeout`) has **no `flushSettings`**; `before-quit`
  ([index.ts:3382](src/main/index.ts:3382)) + `window-all-closed` flush **creds**, window-close flushes
  **window-state**, but **nothing flushes settings**. A `SETTINGS_SET` < 250 ms before quit (e.g. just changed
  the governor cap or IP-echo URL) is silently dropped. *Guard:* add a synchronous `flushSettings()` (mirror
  `flushWindowState`'s `writeFileSync`) called from the quit handlers.

**CONC-7 · `CELLS_RELOAD_ALL`/`CELL_RELOAD` await `clearStorageData`, then reload a possibly-closed wc (uncaught throw)** — Priority: Medium.
  **Where:** `CELL_RELOAD` ([index.ts ~3333](src/main/index.ts:3333)), `CELLS_RELOAD_ALL` ([~2442](src/main/index.ts:2442)).
  The reload-all loop `await`s `clearStorageData` per cell without snapshotting or re-checking; a `CELL_CLOSE`
  during the await leaves `reloadIgnoringCache()` running on a destroyed wc → **uncaught throw** (no try/catch,
  unlike the rest of the file). *Guard:* snapshot `Array.from(activeCells.values())`; re-check identity +
  `!isDestroyed()` after each await; wrap the reload in try/catch.

**CONC-8 · `CELL_PLACEHOLDER_SET` holds a captured placeholder ref across the `launchOneCell` await** — Priority: Medium.
  A concurrent second edit/close for the same slot during the await finds the placeholder already deleted (or
  mutates a now-orphaned object) → **the second edit is silently dropped**. *Guard:* re-read
  `placeholderCells.get(slot)` after the await; treat placeholder→launch as one atomic, serialized transition.

**CONC-9 · Mirror leader reconcile is coupled to `pushGridState`, not to the close itself** — Priority: Medium (low blast radius).
  `parkCell`/`closeCell` rely on callers running `pushGridState` (→ `reconcileMirrorLeader`); an agent
  IPC message in flight when the leader closes can have its samples silently dropped (cosmetic, not corrupting).
  *Guard:* call `reconcileMirrorLeader()` directly inside `parkCell`/`closeCell`.

**CONC-10 · `persistLastSession` (window-close) serializes a cell mid-launch with empty `getURL()`** — Priority: Medium (best-effort).
  A cell whose async launch is between `activeCells.set` and `loadURL` at quit time gets `getURL()===''`, so
  its URL is lost from the auto-restore snapshot → reopens blank. *Guard:* prefer the launch-arg `url` over a
  live `getURL()` for cells still in `loading`.

#### Low

**CONC-11 · `flushCreds` vs an in-flight credentialed launch at quit** — Low. A password entered/launched in the
  final < 1 tick before quit can be re-armed after `flushCreds` already wrote → not persisted (fine for the
  dying session). Acceptable as documented best-effort; tighten via a final `will-quit` re-flush if desired.

**CONC-12 · Idempotency** — Low. The close/park/destroy/remount family **is** idempotent (guards on
  `get`/`has`/`!pk`, and `remountCell`'s synchronous `parkedCells.delete` before its first await blocks a
  double remount). Only the **launch** family is non-idempotent (double-click → CONC-2) — covered by the
  per-slot serialization in root-cause #1.

> **Already correct (no action):** the registries that mutate-during-iterate use the snapshot-then-iterate
> idiom (`[...activeCells.keys()]`, `Array.from(...)` in `enforceMemGovernor`/`CELLS_CLOSE_ALL`); the stats/
> hover polls don't yield mid-tick; `proxyPoolStore`/`workspaceStore` write synchronously (no debounce race).
> The fix surface is concentrated in the **launch/remount/verify** async paths, all curable by root-cause #1+#2.

### 📦 DEPENDENCY & SUPPLY-CHAIN AUDIT — 2026-06-27

> **Status: documented, NOT acted on.** Audit #5. Findings **DEP-#**. **Good news first:** `npm audit
> --omit=dev` reports **0 vulnerabilities**; the prod tree is **lean (15 deps** — React + Radix UI +
> lucide-react + fonts); **Electron is current** (`^42.5.0` = latest 42.x, not in `npm outdated`); and
> installs are scripts-allowlisted (`.npmrc allow-scripts=electron@true`). The gaps are **process** (no
> monitoring, no license), not a vulnerable state.

**DEP-1 · No LICENSE file / no `package.json` `license` field** — Priority: Medium (legal/compliance).
  Reinforces docs **D-1** from the supply-chain angle: an unlicensed project that ships distributable
  installers (Win portable/MSI, mac DMG/ZIP) is "all rights reserved" — nobody can legally use/fork/redistribute,
  and there's no declared license for downstream compliance. Separately, the **15 prod-dependency licenses are
  unverified** (Radix/React/lucide are almost certainly MIT, but no scan confirms it). *Direction:* add a root
  `LICENSE` + `license` field; run a license scan (`license-checker`/`npx licensee`) as a one-time + CI check.

**DEP-2 · Automated dependency monitoring is absent** — Priority: Medium. 0 vulns **today**, but **nothing
  watches for new ones** — no Dependabot/Renovate, no `npm audit` step in CI (there's no CI at all — DX **E-2**).
  Electron in particular is **security-critical** and ships frequent advisories; a desktop app on a stale
  Electron is the classic exposure. *Direction:* a non-blocking `npm audit` step in CI + Dependabot/Renovate
  (group routine bumps weekly; pin **Electron** updates to their own PR given the upgrade risk noted in memory
  around the 42 upgrade).

**DEP-3 · Currency backlog (not security — upgrade effort)** — Priority: Low-Medium. No vulns, but several
  majors behind: **React 18.3 → 19** (+ `@types/react`/`react-dom`/`@vitejs/plugin-react` 4→6), **TypeScript
  5.9 → 6.0**, **Vite 6 → 8** (pinned by **electron-vite 3 → 5**), `@types/node` 22 → 26 (intentionally pinned
  to the Node-22 line). React 19 is the consequential one (concurrent-features + the ecosystem moving on).
  *Direction:* a tracked, batched upgrade pass — React 19 + its types together, then the TS 6 / Vite-8 /
  electron-vite-5 toolchain bump as a separate PR (electron-vite gates the Vite major). Not urgent; schedule it.

**DEP-4 · `.npmrc allow-scripts` is deprecated** — Priority: Low. `npm` warns on every command that
  `allow-scripts` "will stop working in the next major version of npm." It's the install-script allowlist
  (currently `electron@true`) — a *good* security posture that needs migrating to the supported mechanism
  before the next npm major, or install-time scripts silently change behavior. *Direction:* migrate to the
  current supported `ignore-scripts` + per-package allowance / a tool like `@lavamoat/allow-scripts`.

**DEP-5 · No unused-dependency scan has been run** — Priority: Low. The tree is lean so risk is low, but
  unused deps (dead weight / attack surface) are unverified. *Direction:* run `depcheck`/`knip` once; wire to CI
  if it finds drift. (Quick check: `lucide-react` is used only through `ui/icons` per the icon-registry
  convention — confirm it's still referenced after any icon refactor.)

**DEP-6 · Build-time supply chain is unaudited** — Priority: Low (overlaps audit #6). `electron-builder`
  downloads platform binaries (Electron, NSIS/WiX, signing tools) at build time; there's no integrity pinning,
  SBOM, or provenance. *Direction:* covered more fully by the upcoming **build & release-engineering audit (#6)**
  — note here so it's not lost; consider an SBOM (`@cyclonedx/cyclonedx-npm`) and pinned builder downloads.

> **Net:** dependency *state* is healthy (0 vulns, current Electron, lean tree). The work is **standing up the
> guardrails** that keep it healthy unattended — a license, `npm audit`/Dependabot in CI, and the deprecated
> `.npmrc` migration — plus a scheduled (non-urgent) React-19/toolchain currency bump.

### Maintainability refactor (mostly done — `design-refresh/10.0-qa-refactor…-3`)
- **Decompose `App.tsx`** — ✅ **hooks phase done** (16 hooks, 2106 → ~1560 lines) + the render
  split **started** (`AppOverlays` extracted). _Remaining:_ the rest of the render split (grid /
  table / split view components) — overlaps the **content-region wrapper** that's part of the
  on-hold **solo/#9** item, so it waits on that.
- **Split other large components** — ✅ `TableView` row-builder → `tableRows.ts`. ✅ `ConfigPanel.tsx` deleted — auto-verify → `useAutoVerify.ts`, export handler → `useExportResults.ts`. ✅ `CellTile.tsx` — shared footer extracted as `CellTileFooter`. Surfaces dialogs (HelpDialog / SettingsDialog / ImportSheet) — self-contained, no split needed (already clean).
- **Better component folder structure (whole renderer)** — ✅ `CellChrome.tsx` + `cellchrome.css` moved into `cells/`.

### Queued fixes (newest at the bottom)
> **Ordering (owner, 2026-06-26):** the **older** items above (the Maintainability refactor
> remaining work + the Standing items) are worked **before** solo/expand — solo/expand stays
> **last** (it's deferred + "discuss first").
- **Expand (solo) doesn't cover the right area in Split / Table views, and the content
  region is unnamed. ⏸ DEFERRED — needs visual verification + a "discuss first" (owner).** (1) In
  **Split** mode, expanding a cell/row should cover **both** the table pane and the grid pane (the
  whole content area), not just the grid. (2) In **Table** view the per-cell expand does nothing —
  it should expand the entire table/view area. (3) The main content host (grid / table /
  split) has **no wrapper element or identifier** — wrap it in a `div` with an id/class so
  it's nameable. _Held during the autonomous pass (2026-06-26):_ this is a coordinated,
  view-mode-dependent **visual** change I can't confirm while away.
  **What's needed (scoped during the pass):** `getSoloViewBounds` ([index.ts](src/main/index.ts)) currently
  subtracts `panelHeight`, so the native solo view sits below the table pane (Split) and
  collapses to ~0 height in Table (= "expand does nothing"). Making it ignore `panelHeight`
  (treat as 0) makes the native view cover the full content region — BUT that alone misaligns
  the cell's **DOM chrome tile**, which renders INSIDE the `.grid` div at `top: CHROME_HEIGHT
  + panelHeight` and is skipped entirely in Table (`{!tableOpen && …}`, [App.tsx](src/renderer/src/App.tsx) ~1401).
  So the renderer must **hoist the soloed cell into a top-level content-region overlay**
  (`top: CHROME_HEIGHT … bottom: bottomInset`, rendered in every view incl. Table, with the
  chrome + a close affordance) whose inset matches the new native bounds — and that overlay
  div IS the "content region" wrapper from (3). Reverted my exploratory main-only change to
  avoid shipping a misaligned Split overlay; pick this up together (main + renderer) with the
  app running.

### Open decisions (small — pending your call)
- ~~Grid/inspector "SLOT NN" positional?~~ — **resolved:** default name = position-at-
  creation, frozen (see the queued "Default cell name" fix above).
- ~~Parked cell header actions~~ — **resolved: keep hidden** (the current behavior). No
  code change.

### Standing
- **E2E reconciliation** — the Playwright suite still reflects the pre-redesign UI; needs a
  pass to match the current app (selectors, flows, states).
- **Visual-baseline regen** — accumulated within-tolerance drift plus the parking UI (in-grid
  parked card + Launch menu), the parked-tile header/footer rework, the sticky Select/#
  columns, and a confirmation pass after the **CSS Modules → global** migration (DOM class
  names changed; rule bodies unchanged, so no diff expected — but verify). One clean regen.
- **macOS + MSI packaging** — add macOS DMG/ZIP targets (with `.icns` generation, entitlements
  plist, `build:mac` script) and Windows MSI target alongside the existing portable; extend
  `generate-icon.js` to also write `build/icon.icns` (pure-Node PNG + ICNS encoder). **Done.**
- **Exit IP for no-proxy cells** — IP disappeared on re-verify failure (stale-cache fallback);
  inspector showed "NO PROXY" / pending state even after IP was known; table showed "—" instead
  of "Verifying…" while the first verify was in-flight. **Done.**
- **Exit IP stuck on "Verifying…" (ROOT CAUSE)** — the real bug: the persisted `ipEchoUrl` is
  `https://ipapi.co/json/`, which sits behind Cloudflare. The echo fetch sent a *browser* UA
  (DESKTOP_UA), which Cloudflare 403s ("Just a moment…") → blank Exit IP forever. Fix: echo fetch
  (direct + proxied + health-test) now sends an API-client UA via `ECHO_HEADERS`
  ([echoFetch.ts](../src/shared/echoFetch.ts)); default restored to ipapi.co. Proven by
  `npm run probe:echo` (committed integration probe) + a unit guard against a browser-UA regression.
  **Done.**
- **True real-IP leak detection (security)** — previously `direct` was a config-only check
  (no proxy line = direct), so a *configured* proxy that silently fell back to direct / wasn't
  carrying traffic still read green "WORKING" — a real-IP leak the UI couldn't see. Now main
  fetches the machine's real IP independently (direct `net.fetch`, coalesced + cached) and
  **compares it to each proxied cell's verified exit IP**; equal ⇒ leak. Pure comparison in
  [leakCheck.ts](../src/shared/leakCheck.ts) (`evaluateEgress`, unit-tested). Surfaced on every
  proxy-status surface so a leak can't read as all-clear: inspector (red "REAL IP EXPOSED" + ⓘ),
  cell chrome (amber/loud-red leak badge, now reachable), table (`LEAK` proxy-status), status
  legend (pulsing "Leak" count), and Export Results (`leak` proxy status). When the real IP can't
  be fetched, a proxied cell is marked `leakChecked:false` (shown as "could not verify", not a
  confident pass). **Done.**

## ▶ YOU ARE HERE — 2026-06 · `design-refresh/10.0-qa-refactor-3` (stacked on `…-qa-refactor-2`)

**Render split started (2026-06-26):** extracted the modal/overlay layer into
`AppOverlays` (first piece). The remaining render-split pieces (the grid / table /
split **content region**) overlap with the content-region wrapper that's part of the
on-hold **#9 (solo)** — so they wait on that discussion. The **frozen default cell
name (#3)** shipped with your decisions (unpadded, inspector live #N).

**Workspace persistence epic (2026-06-26): COMPLETE.** Phases 1, 2a, 2b, 3 + the
save-options/passwords flow all shipped (425 tests, clean build). A v2 workspace file
is now a full portable snapshot — per-cell state, view/table layout, Tier-1 settings —
and Export lets you pick exactly what travels (all on by default, remembered) incl. an
opt-in cleartext **proxy-passwords** option. README + user guide + qa-log updated.
**Open questions batched for the owner** (passwords default-on?, Save-vs-Export flow,
dialog visual fidelity, end-to-end round-trip unverified here). Still held: **#9 (solo)**
+ its content-region render split.


Everything below this line is done. Everything above is queued.

**Autonomous pass (2026-06-26, user away):** cleared every actionable queued fix —
search URL-match, search clear X, error UI → Chromium defaults (+ remove error-badge),
table status/result, grid-sizing dropdown, location-always-shows. Two items left in the
queue are **deferred on purpose** (flagged inline above): _default cell name_ (persisted-
data change + open product decisions) and _solo/content-region_ (coordinated main+renderer
visual change needing the app running). Also finished the App.tsx hooks decomposition (16
hooks, 2106→1564) and split `tableRows.ts` out of TableView. All green (typecheck + 409
tests + clean build), committed + pushed. The App.tsx **render split** (JSX → view
components) is the remaining refactor — deferred for your review of the component
boundaries.

---

## Done (newest first)

### feat/ux-controls-round2 — Selection, launch/reload controls, collapsible rail, Expand rename (2026-07-02)
- **Shift-click range select + Ctrl/Cmd+A select-all (#10).** In Select mode, click a cell/row then
  Shift-click another to select the whole contiguous range between them; Ctrl/Cmd+A selects every
  non-empty cell. Pure `rangeInOrder` helper shared by the grid (display order) and table (visible
  sorted/filtered order). Grid feeds it from BOTH paths — the DOM tile click and the native cell-body
  press (the injected agent now sends Shift/Ctrl/Cmd, forwarded as `{slot, shift, meta}`). Tiles expose
  `data-selected`. E2E covers table range, grid DOM range, grid native-body range, and Ctrl+A.
- **Launch button becomes Stop during a batch launch (#9).** While a multi-wave launch is in flight the
  primary button turns into a "Stop N/M" control (spinner + progress) that cancels the remaining waves;
  the separate floating LaunchProgressBanner is gone (the button carries progress + cancel).
- **Reload concurrency + inter-reload delay settings (#12).** Reloading all/many cells staggers in waves
  of `reloadConcurrency`, pausing `reloadDelayMs` between them (mirrors staggered launch; default delay 0
  = unchanged). New `CELLS_RELOAD_MANY` staggers a specific set (grid bulk-reload, table bulk-reload,
  relaunch-failed). Under Settings → "Launch & reload". E2E times the awaited reload-all to prove it.
- **Collapsible rail sections (#13).** Launch presets + Notifications fold via a chevron/label header,
  state persisted per section in uiState (default open), with a count badge so a collapsed section still
  signals content. Shared `RailSection`. Notifications only mark-read while open (collapsed keeps its badge).
- **"Solo" → "Expand" (#11).** All user-facing copy (cell chrome, Table row, inspector, view-bar chip,
  Help) renamed; internal identifiers (`cell.solo` IPC, `soloedSlot`, `getSoloViewBounds`, testids) unchanged.
- **Coverage:** rangeInOrder + settingsSchema + RailSection + AppShell-Stop unit tests; range-select,
  launch-cancel (rewritten to the Stop button), and reload-stagger E2E. typecheck + 610 unit green.

### feat/rail-notifications — Notifications move into the workspace rail (2026-07-02)
- **Popup toasts → a rail Notifications list (#8).** The bottom-right `PanoptlyToaster` stack is
  gone; every `toast.*` call now records into a module-level notification store
  ([notifications/store.ts](src/renderer/src/notifications/store.ts)) rendered as a list in the
  workspace rail **under Launch presets** ([NotificationsSection.tsx](src/renderer/src/notifications/NotificationsSection.tsx)),
  most-recent first. The `toast` export keeps the sonner-shaped API (`.success/.error/.warning/
  .info/.loading`, id-reuse for loading→result, an optional `action`) so all ~13 call sites moved
  by import-path only — no call-site churn. Each row shows a kind icon, title/description, a
  relative timestamp, an **Undo** link when the source provided one (e.g. a deleted preset), and a
  hover dismiss; a **Clear** clears all.
- **Retained-history cap is a setting.** `notificationLimit` (default **10**, range 5–100) in
  Settings → Notifications; the store evicts oldest past the cap and App syncs the cap on change.
  Sanitized/clamped in [settingsSchema.ts](src/main/settingsSchema.ts).
- **No feedback lost when the rail is collapsed.** Being on screen marks the list read; the
  collapsed re-open strip carries an **unread badge** so new activity (esp. errors) is still
  visible while the rail is closed.
- **Coverage:** store unit test (newest-first · cap · loading→result upsert · Undo · read flags),
  NotificationsSection component test (empty · order · Undo removes · dismiss · clear), a
  `notificationLimit` clamp case, and a real-app `rail-notifications.spec.ts` E2E (appear ·
  stack newest-first · Undo restores a preset · Clear · popup stack gone). typecheck + 599 unit green.

### feat/cell-launch-view-controls — Cell nav + launch controls + full-area solo (2026-07-02)
- **Back/forward on the cell chrome (#1)** — nav buttons at the head of the chrome action row,
  wired to `cell.navigateBack/Forward`, disabled off the nav state.
- **Expanded cell is a full browser tab (#2 + #6).** Soloing now fills the whole content area in
  **every** view (Grid/Split/Table), not just the grid band: `getSoloViewBounds` ignores the split
  table pane + drag handle, App hides the table pane/divider while soloing (and lifts the overlay
  above them), and the expanded cell gains its own editable **URL bar** (back/forward/reload + an
  address input; [SoloUrlBar.tsx](src/renderer/src/cells/SoloUrlBar.tsx)) reserved in the native
  bounds. E2E `solo-expand.spec.ts` asserts full-area geometry + URL-bar navigation across all three.
- **Cancel a big batch launch (#3).** `CELLS_LAUNCH_BATCH` is abortable (module `activeBatch` +
  `CELLS_LAUNCH_CANCEL`, interruptible inter-wave delay); a bottom-center **Launching N of M…
  [Cancel]** banner shows only when a batch exceeds the concurrency. Cancel stops remaining waves,
  keeps launched cells. E2E `launch-cancel.spec.ts`.
- **Wider launch ranges (#4).** Concurrency 1–10 (was 1–16), inter-launch delay 0–5000ms (was
  0–2000); slider + schema clamps updated.
- **Standard Chrome shortcuts on the focused cell (#5).** Main-side `before-input-event`
  (Ctrl/Cmd+R, F5, Alt/Cmd+←/→) plus a renderer keydown fallback on the focused tile (the
  deterministically-testable path). E2E `chrome-shortcuts.spec.ts`.
- **Preset Save/Load out of the Launch sheet, into the rail (#7).** Removed the sheet's Load/Save-as
  footer; the rail's "Save current grid…" snapshots the live grid on MAIN (`currentGridPresetColumns`
  via `proxyWithPassword`, so passwords survive the redacted renderer boundary). E2E asserts the
  saved preset carries the canary password.

### feat/ux-audit-tier4 — Launch presets (NAV-01/RAIL-01) (2026-07-02)
- **Launch presets replace the global proxy-pool store (flagship).** A preset is a named
  snapshot of the three Launch-sheet columns (labels · URLs · proxies), not just a proxy list.
  Created from the sheet's **Save as preset…**; listed in the workspace rail under *Launch
  presets*; click a rail row (or the sheet's **Load preset ▾**) to reopen the sheet pre-filled.
  Owned by main ([launchPresets.ts](src/main/launchPresets.ts)), carried IN the workspace file
  (`SessionFile.presets`) so a preset survives a restart (last-session auto-save) and travels with
  a named workspace — no separate global file. Runtime mutation over IPC (`preset:list/save/delete`)
  with a `preset:update` push that keeps the rail live. Legacy `proxy-pools.json` migrates to
  proxy-only presets once on boot.
- **Export redaction extended to presets (security).** Presets carry proxy lines with passwords
  (like cells), and they ride in the `SessionFile` via `...file` — so both export transforms now
  blank a preset's proxy column when cell proxies are dropped (*Share-safe* preset, or unticking
  **Proxies**); *full* keeps the endpoint, never the password. Verified end-to-end: a share /
  proxy-stripped export leaks neither endpoint nor canary password. [workspaceExport.ts](src/shared/workspaceExport.ts).
- **Dead proxy-pool chain removed.** With the rail surface gone, deleted `proxyPoolStore.ts`, the
  `useProxyPools` hook + `shared/proxyPools.ts` helpers, the `proxyPool` preload bridge, and the
  `POOL_*` IPC + `Pool*Args` types. The migration keeps only a minimal inline legacy-shape type.
- **Onboarding starter down to two honest cards.** The "Set up proxies first" card routed to the
  now-gone pool store; folded its proxy-isolation message into the recommended *Launch from a list*
  card, leaving *Launch from a list* + *Start blank* (grid `repeat(2,1fr)`).
- **Coverage:** new `launchPresets` renderer-lib test (presetCellCount + hook), ImportSheet footer
  (Load/Save-as), preset redaction in `workspaceExport.test.ts`, rewritten WorkspaceRail +
  StarterDialog tests, and a real-app `launch-presets.spec.ts` E2E (store round-trip · snapshot
  persistence · export-leak guard · rail push). typecheck + 585 unit + 4 E2E green.
- **Follow-ups from a live-app review (INS-01 + VIS-06, owner-requested).** Demoted the inspector's
  full-width primary *"Start mirror from this cell"* — it dominated every live cell's inspector for a
  niche mode — to a plain **icon** in the nav-action row (peer to solo/mute/park, "Mirror from here"
  tooltip), shown only when not already mirroring; the leader/promote strips still take over once it's
  on. Mirror is also still one click from the toolbar pill. Raised `--color-border-subtle` (dark `#262b33`→`#343b46` ~1.8:1, light `#dde0e8`→`#d0d4dc`,
  both still below `--border-default`) so section dividers (rail / inspector / settings / table rows)
  read again — they rendered at ~1.17:1, and the rail's structure vanished once DLG-08 dropped the
  bordered credential-store box and the section count fell from 4 to 2. Verified in-app (dark).
- **More live-app follow-ups (owner-requested).** (1) *Table URL column* showed only the host —
  now shows the **full URL** (path + query; ellipsis-truncates to the column, full on hover / when
  widened; the edit value was always full). (2) Restored a legible **EMPTY** label on non-lead empty
  pads — GRID-09 had removed it on the premise "the dashed border already says empty", but that border
  is the same faint one, so trailing slots read as blank/broken tiles. Label is 10px `--dim` (not the
  old near-invisible 8.5px `--faint`), pad opacity 0.5→0.6; lead pad keeps "+ Add cell". Both verified
  in-app; TableView test now asserts the full URL.
- **Inspector density + Exit IP expansion (owner-requested).** The inspector read too large —
  detail rows (KeyValueRow) 12.5px→11.5px + tighter padding, cell name 16px→14px. Then made the
  **Exit IP** section show the full echo payload: plumbed `version · region · postal · coordinates ·
  timezone · ISP/org · ASN · continent · in-EU` from `parseEchoResponse` → `CellProxyVerifiedPayload`
  → the inspector (DISPLAY-ONLY — never used for leak detection; M-5 IP validation untouched). A
  per-section **field selector** (a sliders-icon checklist on the Exit IP header, persisted in
  uiState) lets each user choose what shows; default stays Address / Geo / Latency. Enriched the
  offline `STUB_ECHO` with the ipapi.co fields. Coverage: echoParse rich-field tests + a real-app
  `exit-ip-fields.spec.ts` (default set → opt-in extras render). Verified in-app.
- **Deferred:** the rest of the VIS token re-baseline (#34) still waits on a working visual net +
  owner vocabulary sign-off; baselines are stale pre grid-sizing-redesign (regen pending, CLAUDE.md
  §15.9) — not regenerated here so this change doesn't sweep in unrelated deltas. README's broader
  *Config panel* references are pre-existing staleness from the ConfigPanel removal, out of this scope.

### design-refresh/10.0-qa-refactor — current branch (stacked on parking-rework)
- **Table proxy column accepts + keeps username/password proxies (2026-06-26).** The Proxy
  column built bare `host:port`, so it never showed credentials and committing an inline edit
  silently dropped the username/scheme. Now uses the redacted `proxy.raw`
  (`[scheme://][user@]host:port`, password in keychain) — username/scheme show, edits round-trip,
  an unchanged commit re-attaches the password by host:port:user. Typing `socks5://u:p@h:p` /
  `host:port:user:pass` was already parsed + relaunched (→ re-verify). [tableRows.ts](src/renderer/src/table/tableRows.ts) + tests.
- **Exit IP fixed for no-proxy cells; verification robust (2026-06-26).** Switched the default
  IP-echo to `https://ip.kingsleyramos.dev/json` (no User-Agent gating, unlike ipapi.co — the
  root cause of the blank direct Exit IP via `net.fetch`). New shared [echoParse.ts](src/shared/echoParse.ts)
  (`parseEchoResponse`) tolerant of the kingsleyramos / ipapi.co / ip-api.com shapes, dropping a
  datacenter region code ("sfo1") from the geo string + handling `country` as code-or-name;
  replaces the two duplicated inline parsers. ConfigPanel re-verify loop now includes **direct
  cells** (retry a blank ping @30s, refresh @3m; re-verify on a proxy→direct change). Proxy edits
  in the table/inspector already re-verify via relaunch. echoParse tests added. 431 tests pass.
- **Default cell name = frozen position-at-creation; inspector shows live #N (2026-06-26).**
  An unnamed cell takes its display position (#) AT CREATION as its name, frozen — it no
  longer follows the live position, so after deletes two cells can share a default name, told
  apart by their live #. Decisions (yours): **unpadded** format ("1"), inspector shows the
  **live #N** (the old static "SLOT NN" badge now reads the live position). main captures the
  position once into `defaultLabelBySlot` and sends it as a separate `CellInfo.defaultName`
  (kept apart from `label` so **'dash' mode still shows '–'**); `cellName` + the table Label +
  the inspector use it. **In-memory** like inline renames (labels aren't persisted to the
  session file today — cross-session persistence would be a separate schema change; flag if you
  want it). typecheck green, 415 tests pass. _Couldn't exercise live create/delete here —
  worth a quick manual check of the freeze-after-delete behaviour._
- **Location always shows, including direct/no-proxy cells (2026-06-26).** A no-proxy cell
  with a URL showed "No proxy" for its location; now any URL-bearing cell shows the detected
  location (proxy exit, or the direct IP's location) or "Verifying…" until it lands. "Proxy
  down" is reserved for an actual dead proxy; an idle cell reads "No location". Inspector Geo
  row now always lists (like Exit IP) with a Verifying…/dash fallback ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) footerGeo,
  [LiveView.tsx](src/renderer/src/shell/inspector/LiveView.tsx)). Pairs with the direct-IP Exit-IP fix. _Live no-proxy cell unverified here;
  standing gap: the re-verify loop still skips no-proxy cells._
- **Grid Sizing dropdown matches the auto-grown grid (2026-06-26).** In Fit mode the grid
  auto-grows rows to ceil(N/cols) above the stored R, so 11 cells in 3 cols showed a 3×4 grid
  while the dropdown read 3×3. The Rows stepper now shows that effective count in Fit (floored
  at the fit requirement; increasing still lifts the window); Pages/Snap-scroll keep the true
  per-screen R. Threaded `gridCount` App→AppShell→ViewBar→GridSizingControl; no stored-pref
  mutation. AppShell regression tests added. 409 tests pass.
- **Table: failed cells read "error", real Result not "Dead"/200 (2026-06-26).** statusLabel
  maps dead/error → "error" (collapsed the filter's dead/error chips into one). Result derives
  from `cell.loadError` — the HTTP code for a 4xx/5xx (e.g. 502), a dash for a net-level
  failure (negative Chromium code) — never the stale nav 200 ([TableView.tsx](src/renderer/src/table/TableView.tsx),
  [FilterControl.tsx](src/renderer/src/table/FilterControl.tsx)). Regression tests added.
- **Error UI → Chromium defaults; crash overlay kept (2026-06-26).** Load failures now fall
  through to Chromium's own error page (or the server's 4xx/5xx page) — removed the floating
  `cell-tile__error-badge`, the full-body load-error overlay, and the `setBodyVisible(false)`
  hide for load errors; the body is hidden ONLY on a crashed renderer, which still gets the
  DOM overlay + recovery UI. main: dropped `showCellErrorPage`/`removeCellErrorPage` (the
  injected in-cell "can't be reached" page) for both net-level and HTTP-error finishes, plus
  the dead `describeLoadError` import + error-badge/`error-icon-dead` CSS. Status bookkeeping
  unchanged. CellTile 4b tests updated to the new contract. typecheck green, 405 tests pass.
  _Couldn't run a live failed-load here — confirm Chromium's native page shows in an embedded
  cell (the old code claimed it's "often blank for proxy failures inside an embedded view")._
- **Search clear (X) button now visible (2026-06-26).** `.search__clear` used `var(--faint)`,
  near-invisible against the field ("looks missing"). Bumped to a dim 13px X (brightening on
  hover) on an 18px circle ([appshell.css](src/renderer/src/shell/appshell.css)).
- **Search dropdown: URL match leads with the URL (2026-06-26).** In `SearchResultRow`, a
  url-badge row now shows the highlighted URL as its primary line with status + label in the
  meta (was label-leads, url-in-meta) ([SearchBox.tsx](src/renderer/src/shell/topbar/SearchBox.tsx)).
- **Bug: empty table now keeps its chrome (2026-06-26).** With no active cells the table
  used to collapse to a full-area `+ Add cell` button; it now **always renders** — header
  + the bottom **+ Add cell** ghost row, no data rows. Removed `table-view__add-cell-blank`
  + the orphaned `table-view__empty`. A no-match filter shows a "No cells match" row inside
  the body (inline Clear filter) instead of replacing the table. ([TableView.tsx](src/renderer/src/table/TableView.tsx)). 404 tests pass.
- **Bug: Exit IP blank for no-proxy (direct) cells (2026-06-26).** Direct cells resolve
  their Exit IP via `net.fetch` (main), which sends a non-browser User-Agent; ipapi.co
  (the default echo) rejects that (403 / non-JSON) → blank IP in the table, footer, and
  inspector. Proxied cells use `ses.fetch` (browser UA) and were fine. Gave the direct
  fetch `DESKTOP_UA` + `Accept: application/json` ([index.ts](src/main/index.ts) `verifyProxy`). typecheck
  green, 404 tests pass. _Couldn't run a live no-proxy cell here — confirm with a repro._
  _Related gap noted (not yet fixed):_ the renderer's periodic re-verify loop
  ([ConfigPanel.tsx](src/renderer/src/ConfigPanel.tsx)) skips no-proxy cells (`!rawProxy → continue`), so a direct cell
  that fails its one launch-time verify never self-heals; revisit if the UA fix isn't
  enough.
- **App.tsx decomposition — hooks phase done (2026-06-26).** Extracted App.tsx's
  state/effects into 16 focused `hooks/`, one safe pure-move slice per commit (typecheck +
  tests green each): `useGridKeyboardNav`, `useWindowChrome`, `useCellServerState`,
  `useResourceStats`, `useSettingsHelpDialogs`, `useMirrorState`, `useSidePanels`,
  `useViewToggles`, `useEmulationState`, `useGridSizing`, `useSoloState`, `useGridSearch`,
  `useExportDialogs`, `useProxyCredentials`, `useGridSelection`, `useSplitDivider`,
  `useTableColumns`. **App.tsx 2106 → 1564 lines (−26%).** Remaining state is coupled
  (`appSettings`↔onboarding, `viewMode`↔inspector) or trivial — left in place. _Next phase
  (deferred for review):_ the render split (JSX → view components, content-region wrapper).
- **CSS Modules → global BEM (2026-06-26).** Migrated **all 28** `*.module.css` to plain
  global `*.css` with literal BEM class names (`className="block__el"`), starting with a
  CellChrome pilot then a scripted sweep of the rest. Each component side-effect-imports
  its own stylesheet; the dynamic toast class became a template literal. CSS rule bodies
  unchanged → no visual change. typecheck green, build clean, 404 unit tests pass.
  CLAUDE.md styling note updated. (Committed continuously, per [docs/qa-log.md].)
- **# column is positional (2026-06-26).** The table # showed `slotIndex+1`, leaving a gap
  after a delete (close cell "1" of [1,2] → survivor still read "2"). It's now a 1-based
  **position** in the packed order (spreadsheet row number): contiguous, renumbers on
  delete, drives only the displayed #, default label, and aria — never the data (IPC/nav
  still key on the stable slot index). +1 unit test ([TableView.tsx](src/renderer/src/table/TableView.tsx)).
- _Still queued on this branch:_ the broader component refactor — decompose the 2106-line
  [App.tsx](src/renderer/src/App.tsx) into hooks + view pieces, split other large components, and a component-folder reorg.

### design-refresh/10.0-qa-parking-rework — prior branch in the stack
- **Shell folder restructure + Inspector/Rail splits (maintainability, 2026-06-26).**
  Committed continuously (one commit per unit). `src/renderer/src/shell/` is now grouped
  by area instead of a flat pile:
  - `topbar/` (Toolbar + SearchBox / EmulationControl / WindowControls), `viewbar/`
    (ViewBar + GridSizingControl / ColumnsControl / StatusLegend), `statusbar/`
    (BottomStatusBar + BulkActionBar, with their CSS), plus the AppShell composer,
    `chromeUtils.ts`, `AppShell.types.ts`, `searchCells.ts` at the root.
  - **Inspector split** — `Inspector.tsx` (636 lines) → `shell/inspector/`: a dispatcher
    over PlaceholderView / ParkedView / LiveView, with InspectorParts (frame + Section /
    LivePage / EditableName / ReopenButton), types, helpers, an index barrel, and the CSS.
  - **WorkspaceRail split** — `WorkspaceRail.tsx` → `shell/rail/`: WorkspaceSection +
    ProxyPoolsSection (each owns its hook + state) + RailReopenButton + barrel + CSS.
  - All moves are pure (barrels keep App.tsx imports stable / minimal). typecheck green,
    build clean, 403 unit tests pass. CLAUDE.md `data-testid` map updated to the new paths.
- **Parked cell tile rework (2026-06-26):** a parked cell now renders the normal cell
  **header + footer** (a ⏸ pause glyph replaces the status dot; leak badges + the live
  action row suppressed) instead of a standalone card. The body drops the redundant park
  icon + title and shows the **URL** host (not the proxy). ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) + [CellChrome.tsx](src/renderer/src/CellChrome.tsx)).
- **AppShell split (maintainability, 2026-06-26):** the 1170-line `AppShell.tsx`
  monolith is now a thin composer (~50 lines) that wires shared search state and
  stacks two rows. Extracted, one concern per file, all in `src/renderer/src/shell/`:
  [Toolbar.tsx](src/renderer/src/shell/Toolbar.tsx) (top bar) and [ViewBar.tsx](src/renderer/src/shell/ViewBar.tsx) (view bar); the controls
  [SearchBox.tsx](src/renderer/src/shell/SearchBox.tsx), [EmulationControl.tsx](src/renderer/src/shell/EmulationControl.tsx), [GridSizingControl.tsx](src/renderer/src/shell/GridSizingControl.tsx),
  [ColumnsControl.tsx](src/renderer/src/shell/ColumnsControl.tsx), [WindowControls.tsx](src/renderer/src/shell/WindowControls.tsx), [StatusLegend.tsx](src/renderer/src/shell/StatusLegend.tsx); shared
  helpers in [chromeUtils.ts](src/renderer/src/shell/chromeUtils.ts); the prop contract (`AppShellProps` / `MenuId`) +
  derived `SearchData` in [AppShell.types.ts](src/renderer/src/shell/AppShell.types.ts) (re-exported by AppShell for compat).
  Pure move — no behavior change. typecheck green, build clean, 403 unit tests pass.
- **Parked = active: close paths + sticky Select/# columns (2026-06-26):**
  - **Parked cells are now closeable as active cells.** Per-cell **Close** and bulk
    **Close** (`CELL_CLOSE`) now tear down a parked slot's session (was a no-op), and
    **Reset grid / Close all** (`CELLS_CLOSE_ALL`) disposes parked sessions too — so
    "close all active cells" truly empties the grid. Cell taxonomy is now documented as
    empty vs active, active = no-URL / has-URL / **parked** ([index.ts](src/main/index.ts)).
  - **Select mode is its own sticky column.** Added a dedicated, sticky-left **Select**
    checkbox column (only in Select mode) instead of swapping it into the `#` column.
  - **`#` column is a fixed left anchor:** sticky-left, always visible, **not**
    reorderable or hideable (removed from the Columns modal). Actions stays reorderable
    + hideable. ([TableView.tsx](src/renderer/src/table/TableView.tsx) `visibleCols` + sticky CSS; App seeds the
    orderable/toggle set from `!pinned`.)
  - **Status line follow-up:** the 3px row status line is an inset box-shadow (a
    `border-left` detaches from a sticky cell under `border-collapse`), painted on the
    row's **leftmost** sticky cell — the checkbox column in select mode, else `#` — so
    it stays flush at the row's left edge instead of floating between the checkbox and
    the number. Checkbox centered in its column.
  - Docs: README cell-lifecycle + Reset-grid, grid-sizing §15.1/§15.5, CLAUDE.md cell
    model. Tests: select-mode specs updated (separate column, `#` stays). typecheck
    green, 403 unit tests pass.
- **Table + Columns-modal QA (2026-06-26):**
  - **Parked cells now list in the Table view** with a `parked` status (ParkIcon) and
    their last-known info (label, proxy, type, URL, and cached Exit IP/Geo/Latency).
    Inline editing is suppressed on parked rows (no live browser); the Actions cell
    offers **Activate / Delete** instead of the live controls. `pstatus` gained an
    `unknown` ('—') state for a parked proxied cell never verified. Also fixed the
    table Label to use the grid-state display label (`cell.label`, folds in inline
    renames) instead of the raw `proxy.label` ([TableView.tsx](src/renderer/src/table/TableView.tsx)).
  - **Empty table → just "+ Add cell."** With no cells at all (and no filter) the table
    drops the "No active cells yet" empty block for a single full-area `+ Add cell`
    affordance; the filter-miss empty state is unchanged.
  - **Columns modal: # and Actions are now listed, hideable, and reorderable** (they
    were pinned/excluded). The table orders every column by `colOrder` (missing ids
    appended); App seeds `tableColOrder` / `columnToggles` from all columns.
  - **Columns modal drag feedback.** Reordering now shows live feedback: the dragged
    row dims and an accent **drop-line** draws on the hovered row's edge (above when
    dragging up, below when dragging down) showing exactly where it lands
    ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx) `ColumnsControl`). Was a no-op ref before.
  - Tests: +4 (parked rows list/edit-suppressed/Activate-Delete, empty-table add-cell).
    typecheck green, 402 unit tests pass.
- **Reopen-live + named park conditions (2026-06-26):** closing/reopening the app no
  longer parks. Restore now relaunches cells that were **live** immediately (live
  reopens live); only cells that were **manually parked** (or governor-parked) come
  back parked. A cell can therefore only be parked for two reasons — **manual** or the
  **memory governor** — and the old `'restored'` park reason is removed end-to-end.
  - `restoreSessionFile` ([src/main/index.ts](src/main/index.ts)) splits restored cells: parked → stay parked
    (reason preserved, legacy/unknown → `manual`); live → `relaunchRestoredCells`,
    a wave-based remount (launch concurrency/delay) that ends in `enforceMemGovernor()`
    so the awake-cell cap still applies. Each live cell is seeded into the parked map
    only at the moment it remounts, so it never flashes a parked card.
  - `buildSessionFile` now persists `parkReason` + `parkDetail` per parked cell so a
    manual park survives save/restore.
  - **Governor parks now name the condition.** `parkCell(slot, reason, detail?)` carries
    a specific condition string: cap → *"Awake-cell cap of N reached (M running)"*;
    pressure → *"RAM budget X MB exceeded (Y MB)"* / *"system memory over P% (Q%)"*.
    Surfaced as a second line on the in-grid parked card and the inspector parked view
    (`parkDetail` through `CellInfo` → `CellTile` / `Inspector`).
  - Docs: README cell-lifecycle + parked + governor + restore sections rewritten; the
    App/main restore comments updated. Tests: +4 unit (park-detail render, manual omits
    it, `PARK_REASON_TEXT` shape) and updated the E2E `session.spec.ts` restore round-trip
    to assert the cells reopen **live** (was asserting parked). typecheck green, 398 unit
    tests pass.
- **Two QA bug fixes (2026-06-26):**
  - **Parked-card Delete did nothing.** `PARKED_DESTROY` deleted the parked session
    and refreshed the (now-removed) tray but never `pushGridState()`, so the in-grid
    parked card never disappeared. Now it disposes the (non-persistent) session,
    clears the slot label, relayouts (the freed slot lets later cells pack forward),
    and pushes grid state — the card goes away. ([src/main/index.ts](src/main/index.ts) `PARKED_DESTROY`).
  - **"Grid can't be smaller than N active cells" false block.** The grid-sizing
    steppers still enforced an old *capacity* floor (`r*c >= activeCells`), which the
    grid-sizing redesign §3 removed — C×R is a per-screen WINDOW; shrinking re-pages
    cells, never orphans them. Launching >C×R cells (e.g. 15 into a 3×3) then trapped
    the steppers ("can't be smaller than 13 active cells"). Removed the floor + its
    warning/CSS; resizes apply immediately ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx) `GridSizingControl`).
    Updated the two stale AppShell tests to assert the shrink now applies with no alert.
  - Verified: typecheck green, 394 unit tests pass.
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
