# Round 2 — Security, Isolation & Privacy: Analysis & Hardening Review

**Date:** 2026-06-20 · **Branch:** `qa-round2-security` · **Build:** production `out/` (electron-vite), offline E2E harness.

Scope: re-verify the Round-1 security fixes and the new persistence/sharing surface (A0 + A —
keychain credentials, redacted IPC/files, workspace export/import), then analyze where Panoptly can
be **hardened** against a realistic threat model. Measurement + analysis only — **no app-code changed**
(recommendations feed the backlog).

**Threat model.** Local desktop app that (a) stores proxy credentials and (b) shares workspaces/pools
as files. Realistic risks: credential leakage (at rest, in shared files, to the renderer); a malicious
or malformed imported file; a compromised page inside a cell escaping isolation. Hardening kept
proportionate — no defending against threats a local tool doesn't face.

---

## 1. Verdict

**The fixes held and the new surface is safe-by-default.** All security invariants verified green
(17 security specs pass; see §2). The keychain/redaction model (#3/#20), endpoints-only sharing,
cell isolation, navigation containment, permission denial (#38), and the production CSP (#44) are all
in force. No credential leak — at rest, in shared files, to the renderer, or in logs.

**One new finding** (Medium, input-validation): an imported workspace's `url` is loaded into a cell
on remount with **no scheme validation** — `file://` / `chrome://` and other non-web schemes load
verbatim. Sandbox limits the blast radius, so this is defense-in-depth, not RCE. Plus a small set of
lower-risk hardening opportunities (§4) and one robustness observation surfaced during testing (§3).

---

## 2. Verification results

### 2.1 Regression — Round-1 security specs (all ✅)

| Area | Spec | Result |
|---|---|---|
| Session isolation (cookies / localStorage / cache, per-cell) | `session-isolation.spec.ts` (4) | ✅ pass — no cross-cell leak; same-proxy ⇒ distinct jars; relaunch mints a fresh partition with no residue; HTTP cache per-cell |
| Session disposal | `session-leak.spec.ts` | ✅ pass — closing a non-reuse cell disposes its storage |
| Outbound / privacy (no call-home) | `outbound-traffic.spec.ts` | ✅ pass — only configured loopback hosts; no telemetry/analytics/update SDKs; no external URL literals in privileged bundles |
| Electron runtime isolation + navigation | `electron-security.spec.ts` | ✅ pass — see 2.3 |

### 2.2 New surface

**Credential at rest (#3) — ✅ no cleartext anywhere.**
`credential-safety.spec.ts` (canary password): Save Session `.json`, the workspace snapshot
(localStorage-backed), every export preset (CSV/TSV/JSON), `proxyRules`, and main/renderer logs are
all **free of the password**. The secret lives only in the OS keychain:
[credStore.ts](../../src/main/credStore.ts) writes a single `safeStorage`-encrypted blob
(`proxy-credentials.enc`, DPAPI/Keychain/libsecret) keyed `host:port:user`, and **refuses to write
cleartext** if no encryption backend is available (in-memory for the session instead). On disk,
[buildSessionFile](../../src/main/index.ts#L1099) routes every proxy through
[`redactProxy`](../../src/shared/proxyCreds.ts#L31), which drops the `password` key and rebuilds `raw`
without the secret.

**Renderer boundary (#20) — ✅ no raw password over IPC.**
`getGridState()` / `GRID_STATE_UPDATE` carry `host, port, username, raw, valid` only — **no
`password`** (`gsLeak=false`). `raw` is rebuilt by `redactRaw` as `user@host:port` (no secret). The
keychain stays main-only; a redacted line round-trips and main re-hydrates the password by key via
`resolveProxyCreds`.

**Sharing / export — ✅ safe-by-default, no credentialed path.**
`proxy-sharing.spec.ts`: the `proxies` (pool) and `full` presets carry the endpoint **with the
username** (endpoint identity) but **never a password**; the `share` preset drops proxies entirely.
There is **no "export with credentials" toggle at all** — redacted-only is the whole sharing contract,
so a secret cannot be shipped even by mistake. Export menu defaults nudge *away* from inclusion
("Share-safe" is the listed default; "passwords never included" is stated on the wider preset). Import
of an endpoints-only pool **prompts to re-enter** the password (`PROXY_MISSING_CREDS_PUSH`) rather
than erroring or running unauthenticated (`missing-creds.spec.ts`).

**Import can't execute / escape — ✅ mostly, ⚠️ one gap.** Import is `JSON.parse` + structural
validation (`isValidSessionFile`) — no code execution, no `eval`, no path writes outside the chosen
file. **But** `url` is not scheme-validated → see §3 finding S1.

**Cell isolation, navigation, permissions, CSP — ✅.** `electron-security.spec.ts` (runtime-verified):

| Check | Result |
|---|---|
| `contextIsolation` on, `nodeIntegration` off, `sandbox` on, `webSecurity` on (main + cell) | ✅ |
| Cell page cannot reach `require`/`process`/`module`/`Buffer`/`__dirname` | ✅ unreachable |
| Cell page cannot reach the IPC bridge (`window.panoptly`/`ipcRenderer`/`electron`) | ✅ unreachable (cell preload exposes no `contextBridge` API) |
| `window.open` from a cell → denied, no native window (popup stays proxied in-cell) | ✅ |
| Cell cannot navigate/escape the shell window | ✅ |
| Sensitive permissions denied by default (#38: geolocation, media, notifications, serial/hid/usb, clipboard-read, …) | ✅ |
| Mirror IPC identifies the sender via `slotForWebContents(e.sender)`, not page-supplied data | ✅ a cell can't spoof another slot |

**CSP (#44) — ✅ enforced in production (newly verified).**
`electron-security.spec.ts` reports `csp=false`, but that check only greps for a `<meta>` CSP — the
app ships **none**; it sends the policy as a **response header** via `onHeadersReceived`, on the
production `file://` path only (dev/HMR is deliberately skipped). That's a false negative in the
existing spec. New **`csp-enforcement.spec.ts`** closes the gap and confirms enforcement on the real
build:

- Served header: `default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline';
  img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none';
  frame-src 'none'; form-action 'none'` — **no `'unsafe-eval'`, no `'unsafe-inline'` in `script-src`**
  (inline bootstrap hash-pinned).
- Behavioural: an injected main-world inline `<script>` **does not run** and raises a
  `securitypolicyviolation` (`script-src-elem`); the app bundle still mounts (policy not over-tight).
- *Method note:* a direct `eval()` inside Playwright's `page.evaluate` runs in an **isolated world**
  (like an extension content script) where CSP's `unsafe-eval` rule doesn't apply — so "eval ran"
  there is a harness artifact, **not** an app weakness. The trustworthy signal is the real main-world
  `<script>` element (blocked) plus the served header (correct).

### 2.3 Test run

`session-isolation outbound-traffic electron-security credential-safety proxy-sharing missing-creds
session-leak csp-enforcement import-url-scheme` → **17 pass**, 1 collateral failure
(`credential-safety › renderer does not receive the raw password over IPC`) caused by the main-process
teardown crash in §3, **not** a credential regression — that test passes cleanly in isolation
(`gsLeak=false`). `csp.test.ts` + `proxyCreds.test.ts` unit suites: 14 pass. Log: `qa/round2/security-run.log`.

---

## 3. Issues (ranked by severity)

### S1 — Medium · Imported workspace `url` is not scheme-validated (loads `file://` / `chrome://`)
**Risk:** credential/privacy tool driven to non-web navigation by an untrusted shared file.
**Confidence:** high (reproduced) · **Effort to fix:** S.

A cell's `url` is persisted verbatim and, on remount, passed straight to
[`webContents.loadURL`](../../src/main/index.ts#L677) (`remountCell`). `isValidSessionFile`
([index.ts:1134](../../src/main/index.ts#L1134)) validates version/layout/cells-shape only — it never
inspects `url`. Demonstrated: an imported workspace with `url: "file:///…/secret.html"` loads the
local file into the cell, and `url: "chrome://gpu"` loads the privileged internal page, on remount
(`import-url-scheme.spec.ts`).

Blast radius is **limited** — cells are sandboxed (`contextIsolation` on, `nodeIntegration` off,
`webSecurity` on), so a `file://` page can't trivially exfiltrate or reach Node, and same-origin
policy blocks cross-`file://` fetches. So this is **defense-in-depth / input-validation**, not RCE.
But it fits the "malicious imported file" threat squarely: a proxy tool should only ever browse the
http(s) targets the user chose; arbitrary-scheme navigation from a shared file is unexpected behavior
(local-file display, loading attacker-staged local content in-app, privileged `chrome://` surface).

**Recommendation (H1).** Allow-list `url` schemes on import — accept only `http:`/`https:` (and
`about:blank`), drop/blank anything else — in `isValidSessionFile`/`restoreSessionFile`, and normalize
again at the `loadURL` choke points (`remountCell`, `CELL_LOAD_URL`). A regression sentinel is in
place: `import-url-scheme.spec.ts` is a `test.fail()` (green while the gap exists, auto-flags on the
fix — then remove the marker).

### S2 — Low (robustness, not a security boundary) · Uncaught main-process exception on teardown
**Risk:** "A JavaScript error occurred in the main process" dialog / unclean shutdown.
**Confidence:** high (observed) · **Effort:** S.

During app close a queued WebContents event (a cell's `dom-ready`/`did-finish-load` →
`getCellViewBounds` → [`getSlotRects`](../../src/main/index.ts#L352)) calls
`mainWindow.getContentSize()` after the `BrowserWindow` is destroyed → `TypeError: Object has been
destroyed`. The guard `if (!mainWindow)` catches *null* but not *destroyed*. This is the crash that
took out the credential test as collateral in the combined run. Not a security issue per the threat
model (no boundary crossed), but an uncaught exception is a resilience gap worth a guard:
`if (!mainWindow || mainWindow.isDestroyed()) return []` in `getSlotRects` (and bail the
`dom-ready`/load handlers if the view/window is gone). Cross-reference: Round-2 resilience pass.

### S3 — Low · Imported `partition` string is trusted verbatim (can force on-disk persistence)
**Confidence:** medium · **Effort:** S. `restoreSessionFile` stores `c.partition` as-is and later
calls `session.fromPartition(c.partition)`. A shared file can set `partition: "persist:cell-0"`,
forcing a **disk-backed** session the user never opted into (cookies persisted across runs), or
collide with a known persistent partition name. Low impact (no secret exposure), but imports should
namespace/sanitize partitions (e.g. reject a `persist:` prefix from imported files, or remint
partitions on import).

### S4 — Low · `ipEchoUrl` / `defaultUrl` accept any scheme
**Confidence:** medium · **Effort:** S. `sanitizeSettings`
([settingsSchema.ts:22-23](../../src/main/settingsSchema.ts#L22)) accepts any string. `ipEchoUrl` is
`ses.fetch`-ed on every proxy verification, so a `file://` value would read a local file and an
arbitrary `http(s)` value is a call-home with the proxy's exit IP. **Lower priority** than S1 because
settings are **local-only** (not part of shared workspace files) — the attacker would already need
local write access. Still, validate scheme = `http`/`https` here for symmetry with H1.

---

## 4. Hardening recommendations (ranked by risk)

| # | Recommendation | Risk addressed | Effort |
|---|---|---|---|
| **H1** | **Allow-list `url` schemes on import** (http/https/about:blank); normalize at every `loadURL` choke point. | S1 — malicious shared file drives non-web navigation. | **S** |
| **H2** | **Deepen import validation** beyond shape: type-check `cell.proxy` (host string, port 1–65535, username string), sanitize/namespace `partition` (S3), clamp `cells`/grid counts. Treat the imported file as fully untrusted input. | S3 + malformed-file robustness; shrinks the parse→apply attack surface. | S–M |
| **H3** | **Import preview/confirmation** — before applying a shared workspace, show what it contains (cell count, proxy endpoints, target URLs) so a careless user sees endpoints/URLs *before* anything loads or a keychain prompt appears. | "Careless user opens a stranger's file"; turns silent apply into informed consent. | M |
| **H4** | **Validate `ipEchoUrl`/`defaultUrl` scheme** in `sanitizeSettings` (http/https only). | S4 — local-file read / call-home via a poisoned settings value. | S |
| **H5** | **Surface "credentials won't persist"** when `safeStorage.isEncryptionAvailable()` is false (e.g. Linux without a keyring) instead of silently keeping creds in memory only. | Avoids a silent UX/security surprise; user can choose to re-enter or fix the backend. | S |
| **H6** | **`will-navigate`/`will-redirect` deny on the main (shell) window**, locking it to the bundled `file://` app. | Defense-in-depth: today the shell loads only local app code, but a guard removes any future top-level-nav escape. | S |
| **H7** | **Make `sandbox: true` explicit** in cell + main `webPreferences` (currently relying on the Electron default, runtime-verified true). | Prevents a silent regression if a future Electron default or option flips it off. | S |
| **H8** | **Keep Electron current** (build reports 36.9.x). Track Electron security releases; pin to the latest 36.x patch. | Upstream Chromium/Electron CVEs — the realistic remote surface for cell content. | ongoing |

**Deliberately NOT recommended** (out of proportion for a local tool): a CSP on cell sessions (cells
load arbitrary user-chosen web pages — a CSP there would break browsing and isn't the isolation
mechanism); signing/encrypting shared workspace files (they're meant to be shared and carry no
secret); sandboxing the import parser in a separate process (JSON.parse + validation is sufficient).

---

## 5. What still holds (positives worth keeping)

- **WebRTC leak protection ON by default** (`disableWebRtc: true` → `disable_non_proxied_udp`) — the
  right default for a proxy tool: STUN/UDP can leak the real IP around an HTTP proxy.
- **No call-home / telemetry** — dependencies are Fluent UI + React only; no analytics/crash/update SDKs.
- **Per-cell partition isolation** keyed on `cell-<slot>-<ts>` (never the proxy) — cookies/storage/cache
  never cross cells, even on a shared proxy; relaunch mints a fresh partition.
- **Credentials via `app.on('login')`** as a `Proxy-Authorization` header — never embedded in
  `proxyRules`, never in the URL.
- **Keychain refuses cleartext fallback** — better a lost-on-quit password than a plaintext file.

## 6. New / changed test assets (this branch)

- `tests/e2e/csp-enforcement.spec.ts` — **new.** Proves the production CSP header is served and
  enforced (closes the `<meta>`-only false negative in `electron-security.spec.ts`).
- `tests/e2e/import-url-scheme.spec.ts` — **new.** Regression sentinel for S1 (`test.fail()`; auto-flags
  when H1 lands).
- `qa/round2/security-findings.md` (this file) + `qa/round2/security-run.log`.
