# Round 2 — new-feature E2E coverage + findings

Scope: Round-1 features that lacked end-to-end coverage — the unified **Workspace
model**, **proxy-pool sharing**, the **status/health** signals, and the **cell-chrome
+ bulk** action surfaces. Goal was to *validate them and protect them going forward*,
deterministic + offline against the mock harness, and to flag anything that misbehaves.

**Outcome: the features work.** Every assertion of documented behaviour passes. The
items below are **expectation mismatches vs. the QA plan** (two features the plan
named don't exist) and **one minor credential-hygiene inconsistency** found by
inspection. No app code was changed — these are flags, not fixes.

## Specs added (all green)

| Task area | Spec | Tests |
|---|---|---|
| Workspace model | [tests/e2e/workspace-roundtrip.spec.ts](../../tests/e2e/workspace-roundtrip.spec.ts) | reopen→parked · export→import round-trip · 3 presets' exact contents + re-import |
| Proxy sharing | [tests/e2e/proxy-sharing.spec.ts](../../tests/e2e/proxy-sharing.spec.ts) | endpoints-only file (no password) · no credentialed export · import prompts for auth |
| Status / health | [tests/e2e/proxy-status-health.spec.ts](../../tests/e2e/proxy-status-health.spec.ts) | categorised reason (auth/timeout/network) · live∥verified + toolbar count · edit-clears-verification · crash→relaunch |
| Cell-chrome / bulk | [tests/e2e/chrome-and-bulk.spec.ts](../../tests/e2e/chrome-and-bulk.spec.ts) | in-chrome re-verify · bulk cluster (Verify/Mute/Close All) · filtered-to-zero empty state |

13 tests total. The two proxy-hop tests (categorisation, live∥dead split) `test.skip()`
on a `--network none` box (no non-loopback IPv4), matching the existing proxy-health pass.

## Findings

| # | Severity | Confidence | Area | Finding |
|---|---|---|---|---|
| 1 | low | high | Workspace export | No **"advanced pick"** preset — the export menu offers exactly 3 presets |
| 2 | low | high | Proxy health | No distinct **`dns`** error category — DNS failures collapse into `network` ("Unreachable") |
| 3 | low–med | medium | Credential hygiene | The pool **"Export file" (.txt/.csv)** writes the import box **verbatim, unredacted, with no warning** |
| 4 | info | high | Proxy sharing | There is **no credentialed export path** at all (every preset is redacted) — the plan's "export *with* credentials + warning" doesn't exist (by design) |
| 5 | low | high | Docs | [CLAUDE.md](../../CLAUDE.md) "Known-failing by design" note about auto-restore is **stale** (coverage-map is already correct) |

---

### 1 — No "advanced pick" export preset (expected 4, found 3)

The QA plan asked to test four selective-export presets: *whole setup / layout+URLs
without proxies / proxies only / **advanced pick***. The app implements only the first
three.

- [src/shared/workspaceExport.ts:16](../../src/shared/workspaceExport.ts#L16) — `export type ExportPreset = 'full' | 'share' | 'proxies'`
- [src/shared/workspaceExport.ts:25](../../src/shared/workspaceExport.ts#L25) — `EXPORT_PRESETS` has 3 entries; the File ▸ Export menu renders exactly these ([AppShell.tsx:526](../../src/renderer/src/shell/AppShell.tsx#L526)).

There is no custom field-selector ("advanced pick") anywhere. The three presets cover
the common share cases, so this reads as a **missing nice-to-have**, not a defect.
`workspace-roundtrip.spec.ts` locks the surface to exactly `{full, share, proxies}` so
adding/removing one is a reviewed change (the spec flags if a 4th ever appears).

### 2 — No distinct `dns` proxy-error category

The plan expected a failed proxy to categorise as **auth / timeout / dns** distinctly.
The app distinguishes **auth** and **timeout** cleanly, but has no `dns` bucket — a
non-resolving proxy host is reported as the generic `network` / **"Unreachable"**.

- [src/shared/types.ts:106](../../src/shared/types.ts#L106) — `ProxyErrorType = 'timeout' | 'network' | 'auth' | 'http'` (no `dns`).
- [src/main/index.ts:271](../../src/main/index.ts#L271) — the catch path is binary: `errorType: isTimeout ? 'timeout' : 'network'`, so DNS-resolution failures, connection-refused, and unreachable-host all land in `network`.

`proxy-status-health.spec.ts` asserts a non-resolving host (`nonexistent.invalid:8080`)
surfaces as `network` / "Unreachable" — documenting the actual bucket. The message is
still actionable ("check the host and port…"), so severity is **low**; splitting out a
`dns` reason would be a UX refinement, not a correctness fix.

### 3 — Pool "Export file" (.txt/.csv) is verbatim and unredacted, with no warning

Everywhere else the app is careful: passwords live in the OS keychain and are stripped
at every boundary (`redactProxy` on the CellInfo sent to the renderer —
[index.ts:435](../../src/main/index.ts#L435) — and on every workspace export —
[index.ts:1109](../../src/main/index.ts#L1109)). **One path opts out:** the Proxies
popover's *Export file* button serialises the import-box text **as-is**, in the
renderer, via a Blob download:

- [src/renderer/src/config/ProxyPoolBar.tsx:121](../../src/renderer/src/config/ProxyPoolBar.tsx#L121) — `onExportFile` writes `currentLines = dedupeProxies(parseProxyFileText(text))` directly; **no redaction, no warning dialog.**

The box is normally seeded from the table with already-redacted lines, so the *common*
path is safe. But the box is a free-text field — if a user **pastes a provider list of
`user:pass@host:port` lines** and clicks *Export file*, the **passwords are written to
disk in cleartext**, silently. That's inconsistent with the redaction + keychain model
used everywhere else, and it's the closest thing to "credentials in an export."

- Confidence **medium**: verified by code inspection; not E2E-proven (capturing a
  renderer `URL.createObjectURL` download inside Electron is unreliable, so the spec
  asserts the *safe* main-process export path instead — see finding 4).
- Suggested fix (not applied): redact on this path too (reuse `redactRaw`), or gate it
  behind the same "this will write credentials" confirmation a real credentialed export
  would need.

### 4 — There is no credentialed export path (by design)

The plan asked to "export *with* credentials via the explicit path and assert the
warning." **No such path exists** — sharing is redacted-only by design (A0): every
workspace export preset strips the password. This is a **safe default**, recorded here
only because the plan assumed an opt-in that isn't there.

`proxy-sharing.spec.ts` → *"there is no credentialed export"* exports all three presets
with an authenticated cell and asserts the canary password never appears — locking the
invariant (if a credentialed export is ever added, that test starts leaking and fails).

### 5 — Stale CLAUDE.md note on auto-restore

[CLAUDE.md](../../CLAUDE.md) ("Known-failing by design") states
[auto-restore.spec.ts](../../tests/e2e/auto-restore.spec.ts)'s startup test is marked
`test.fail()` and represents "a probable regression pending a product decision." That is
no longer true: the spec was repaired (#13) and now asserts the **documented parked
behaviour as a passing test** ([auto-restore.spec.ts:62](../../tests/e2e/auto-restore.spec.ts#L62)
is a plain `test(...)`, no `test.fail()`; header comment: *"Fixed in #13: startup
auto-restore routes through restoreSessionFile (parked)"*).

[qa/coverage-map.md](../coverage-map.md) is **already correct** — its Discrepancy 2
records "the `test.fail()` marker was retired during the #13 fix … now a normal passing
assertion." Only the **CLAUDE.md** paragraph still carries the retired marker and should
be refreshed.

## Coverage notes

- **Reopen-last-on-startup** (task bullet 3 — "cells come back PARKED, nothing
  auto-navigates") is **already fully covered** by
  [auto-restore.spec.ts](../../tests/e2e/auto-restore.spec.ts) (manages its own
  two-launch lifecycle; asserts `liveCount === 0`, both cells parked with URLs
  preserved). No new spec was added to avoid duplication; the parked-reopen *behaviour*
  is additionally exercised at the in-app level by `workspace-roundtrip.spec.ts`.
- The new specs complement, not duplicate, the existing
  [workspace-export.spec.ts](../../tests/e2e/workspace-export.spec.ts) (redaction focus),
  [workspaces-store.spec.ts](../../tests/e2e/workspaces-store.spec.ts) (store round-trip),
  [proxy-pool-store.spec.ts](../../tests/e2e/proxy-pool-store.spec.ts) (redaction at rest),
  [missing-creds.spec.ts](../../tests/e2e/missing-creds.spec.ts) (pull-API round-trip), and
  [proxy-health.spec.ts](../../tests/e2e/proxy-health.spec.ts) (pre-launch test) — they add the
  reopen/share *lifecycle*, the live-cell verification UI, the push-event prompt, and the
  bulk/chrome action surfaces.
