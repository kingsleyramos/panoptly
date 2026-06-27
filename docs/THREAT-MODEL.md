# Panoptly — Threat Model & Privacy Architecture

> **Status:** v1, 2026-06-27. This is the canonical security/privacy reasoning for Panoptly.
> It is a **living document** — update it whenever a security control changes. Tactical bug findings
> live in [docs/qa-log.md](qa-log.md) (the "Security/Robustness Audit" section); this document is the
> *model* those findings hang off. Residual-risk rows below cross-link to those findings by ID
> (e.g. **C-1**, **H-4**, **M-5**).
>
> **Audience:** engineers and AI agents working on Panoptly. If you change anything in the
> proxy / verification / session / IPC / persistence paths, re-read the relevant section here and
> update it.

---

## 1. Purpose & scope

Panoptly runs a grid of independently-proxied Chromium browsers so a user can operate many isolated
browser identities at once (QA, proxy testing, multi-account/persona work). Its **reason to exist is
privacy and isolation**: each cell should present a distinct, proxy-masked identity, and one cell must
not contaminate another or the user's real identity.

This document answers four questions a security reviewer asks:
1. **What are we protecting?** (Assets)
2. **From whom, and across what boundaries?** (Adversaries, trust boundaries)
3. **What do we explicitly NOT defend against?** (Trust assumptions / out-of-scope)
4. **For each realistic threat, what control defends it, and what risk remains?** (Threat analysis)

It does **not** cover UI/UX quality (owned separately) or non-security performance (see the
Performance audit in the qa-log program).

---

## 2. System overview (security-relevant architecture)

- **Two privilege tiers.** The **main process** (Node + Electron, fully privileged) owns every native
  `WebContentsView`, every `Session`, the OS keychain access, the filesystem, and the network. The
  **renderer** (React) is sandboxed, has `contextIsolation` on and `nodeIntegration` off, and can only
  send **intents over IPC** (`window.panoptly.*`, bridged in the preload). The renderer is treated as
  **less-trusted** than main.
- **One session per cell.** Each cell is a `WebContentsView` on `session.fromPartition(partition)`.
  Ephemeral cells use a `cell-N` partition (memory-only); persistent cells use `persist:cell-N`
  (on-disk cookies/storage). Per-cell proxy is applied at runtime via `ses.setProxy(...)` — this is
  **runtime state, not persisted**, and must be re-applied every time a session is (re)used.
- **The verification pipeline.** On launch (and on a re-verify cadence) the main process fetches an
  IP-echo endpoint (default `https://ipapi.co/json/`) *through the cell's session* and compares the
  returned exit IP against the machine's **real** IP (fetched directly). Equal ⇒ the proxy isn't
  masking ⇒ **leak**. The comparison logic is the pure, unit-tested `evaluateEgress` in
  [src/shared/leakCheck.ts](../src/shared/leakCheck.ts).
- **Credentials.** Proxy passwords live only in the OS keychain (Electron `safeStorage`); they are
  redacted out of every file and IPC payload by default.

---

## 3. Assets (what we protect, in priority order)

| # | Asset | Why it matters | Worst-case compromise |
|---|-------|----------------|-----------------------|
| A1 | **The user's real IP / network identity** | The entire point of the app. | A site learns the user's real IP despite a configured proxy → deanonymization. |
| A2 | **Integrity of the privacy *signal*** | Users make trust decisions from the UI ("WORKING / verified"). | A leaking cell reads as safe → user acts on false assurance (worse than no signal). |
| A3 | **Per-cell session isolation** | Multi-account/persona work depends on cells not sharing cookies/storage/cache. | Two personas linked via shared cookies/cache/fingerprint → account correlation/ban. |
| A4 | **Proxy credentials** | Often paid/residential; reuse is sensitive. | Credentials leak to a plaintext file, log, or another cell. |
| A5 | **The non-IP fingerprint surface** | Timezone, locale, WebRTC, client hints can deanonymize even with a perfect proxy. | A mismatch (e.g. Tokyo IP + New York timezone) flags the session as proxied/fake. |
| A6 | **Local data at rest** (settings, workspaces, persistent cookies) | Reveals the user's proxies, personas, browsing. | A co-resident process or stolen file exposes the user's operation. |
| A7 | **Software integrity** (the installed app + its deps) | A compromised binary/dep defeats every control above. | Supply-chain or unsigned-installer tampering. |

---

## 4. Trust boundaries

```
                    ┌──────────────────────────────────────────────────────────┐
                    │  Panoptly main process (FULLY TRUSTED: net, fs, keychain) │
                    └──────────────────────────────────────────────────────────┘
   (B1) IPC  ▲ less-trusted          │ owns                    ▲ (B5) reads/writes
            │                        ▼                          │
   ┌────────┴───────┐   ┌────────────────────────┐   ┌─────────┴─────────────┐
   │  Renderer (UI) │   │  Cell WebContentsView   │   │ Local disk: settings, │
   │  sandboxed     │   │  = UNTRUSTED web page   │   │ workspace files, creds│
   └────────────────┘   └────────────┬───────────┘   └───────────────────────┘
                                      │ (B2) traffic
                                      ▼
                          ┌───────────────────────┐   (B3) the proxy can see/alter
                          │  Proxy server (UNTRUSTED, │  all plaintext it forwards,
                          │  possibly transparent/    │  incl. the echo response
                          │  malicious/logging)       │
                          └───────────┬───────────────┘
                                      ▼
                          ┌───────────────────────┐   (B4) echo service: semi-trusted,
                          │  IP-echo service          │  MITM-able by a transparent proxy
                          │  (ipapi.co default)       │
                          └───────────────────────────┘
```

- **B1 — Renderer ↔ Main (IPC).** The renderer is first-party but sandboxed and is the lower-trust
  side. Main must validate renderer-supplied inputs (`slotIndex`, `partition`, `url`) rather than
  trust their TypeScript types. *Currently under-validated — see M-6/M-7.*
- **B2 — Cell page → everything.** The page loaded in a cell is **fully adversarial**. It actively
  tries to deanonymize (fingerprint, WebRTC, geolocation, timezone, client hints) and to break out
  (popups, scheme abuse, navigation).
- **B3 — App → Proxy.** The proxy is **untrusted infrastructure**. It can log all plaintext, fail
  open, be transparent (forward directly), or actively rewrite responses (incl. the echo). The user
  *chose* to route traffic through it, but Panoptly must not let it silently defeat the privacy signal.
- **B4 — App → IP-echo service.** Semi-trusted: the default (ipapi.co over HTTPS) is reputable, but
  the response can be MITM'd by a transparent proxy on B3, and `ipEchoUrl` is user-overridable.
- **B5 — App → local disk.** Files Panoptly writes are trusted; files it **imports** (portable
  workspace files) are **untrusted input**.

---

## 5. Adversaries

| ID | Adversary | Capability | Goal |
|----|-----------|-----------|------|
| ADV-1 | **Hostile website** (in a cell) | Run arbitrary JS in the cell; fingerprint; attempt WebRTC/geo/timezone/client-hint probes; trigger popups/navigation. | Deanonymize the user or correlate personas. |
| ADV-2 | **Transparent / malicious proxy** | See + rewrite all plaintext it forwards (incl. the echo JSON); fail open; not actually proxy. | Make a leaking/MITM'd cell look "verified," log traffic. |
| ADV-3 | **Malicious workspace/settings file** | Crafted JSON the user is tricked into opening. | Inject settings, collide/escape session partitions, apply hostile overrides. |
| ADV-4 | **Co-resident local process / local attacker** | Read the user's files; observe processes. | Steal proxy creds, persona data, or the user's operation. |
| ADV-5 | **Supply-chain attacker** | Compromise a dependency or the distributed installer. | Defeat all in-app controls. |
| ADV-6 | **Network observer** (ISP / LAN) | See connection metadata. | Learn the user runs Panoptly / connects to proxies. |

---

## 6. Trust assumptions & explicitly OUT OF SCOPE

We do **not** attempt to defend against:
- **A compromised OS / kernel-level or physical attacker** (ADV-4 at root). If the OS is owned, the
  keychain and memory are too.
- **A proxy the user trusts for traffic logging.** The user chose the proxy; we surface leaks and
  fail-closed behavior, but we cannot stop a proxy the user routes through from logging their traffic.
- **The fact that the user is *using a proxy tool* being visible to their ISP** (ADV-6). We protect
  the *contents/identity*, not the meta-fact of proxy use.
- **A determined fingerprinter with a perfect non-IP surface.** We aim to *reduce* fingerprint
  mismatch (timezone/locale/WebRTC/UA-hints), not to guarantee perfect indistinguishability — that is
  an arms race, tracked as a hardening backlog (see A5 residual risks).
- **The default echo endpoint's privacy.** Using a third-party echo (ipapi.co) reveals the exit IP to
  that service; this is inherent to IP verification. Mitigation: self-hostable via `ipEchoUrl`.

These are stated so reviewers know where the line is, not to excuse gaps inside the line.

---

## 7. Threat analysis (asset × adversary → control → residual risk)

Each row: the threat, the control that defends it, whether the control **holds today**, and the
residual risk (cross-linked to the qa-log security findings).

### A1 — Real IP exposure

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| Invalid/garbage proxy → traffic egresses direct | Fail-closed: an unparseable-but-specified proxy is routed to `FAILCLOSED_PROXY` (a dead loopback with `<-loopback>` bypass removed). Direct fallback is an explicit opt-in DANGER setting. | ✅ Yes | Low. IPv6 proxies mis-parse as invalid → fail-closed (safe but unusable) — **L-2**. |
| Configured proxy silently fails / is transparent → real IP exposed but UI says "WORKING" | **Leak detection**: compare the cell's verified exit IP to the real IP (`evaluateEgress`); equal ⇒ `direct:true` ⇒ flagged as leak across inspector/table/chrome/status-legend/export. | ✅ Yes (for *launched, verified* cells) | **Restored cells are NOT protected — C-1 (CRITICAL):** `remountCell` never calls `setProxy` *or* `verifyProxy`, so cells restored on startup / via workspace-open egress on the real IP and the leak detector never runs. **Top priority.** |
| A proxied cell that starts leaking *after* launch | Auto-verify re-checks on a cadence (`useAutoVerify`). | ⚠️ Partial | Stale window up to ~3 min between healthy re-checks (**H-2**); a relaunched cell shows the prior proxy's verdict until the new verify lands. |
| WebRTC reveals the real/local IP out-of-band of the proxy | `setWebRTCIPHandlingPolicy('disable_non_proxied_udp')` at launch. | ⚠️ Weak | **H-3:** the UI "WebRTC no leak" check is green from the *setting*, not a measurement; the policy only constrains UDP routing (not STUN/mDNS/IPv6 fully); failure is swallowed; not re-applied on toggle. |

### A2 — Integrity of the privacy signal

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| A leak reads as "verified/safe" | Leak state is derived from the **real exit-IP comparison**, not config; "Real IP hidden" passes only when `verified && !direct && leakChecked===true`; an unverifiable real IP yields `leakChecked:false` (shown as "could not verify," not a pass). | ✅ Yes | The *inspector rendering* of this machine is untested (test gap **TC-U1**); a regression could mis-render. |
| Transparent proxy forges the echo response so exit IP ≠ real IP (fakes "masked") | HTTPS-by-default echo. | ⚠️ Weak | **M-5:** the echo `ip` field is trusted with no IP-shape validation; a transparent proxy on B3 can rewrite the JSON and the comparison can't see it. Mitigate: validate the IP literal + pin a trusted HTTPS echo. |
| Stale "verified" badge after a proxy dies or a cell is relaunched/restored | — | ❌ Gap | **H-2** (stale window), compounded by **C-1** (restored cell can show a carried-over green badge while leaking). |

### A3 — Per-cell session isolation

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| One cell's cookies/storage/cache bleed into another | One `session.fromPartition` per cell; `freshCellPartition` excludes names held by active/parked cells. | ✅ Yes (covered by `session-isolation`/`session-leak` E2E) | — |
| A "clear all storage" reload leaves trackable residue | Reload clears cookies/localStorage/indexeddb/serviceworkers/cachestorage. | ⚠️ Partial | **L-4:** omits the HTTP cache + some buckets (narrower than teardown) → ETag/cache fingerprinting survives. |
| A malicious workspace file collides two cells onto one persistent store | Non-persistent imported partitions are reminted. | ⚠️ Partial | **M-6:** a *persistent* (`persist:`) partition name is trusted verbatim from the untrusted file → possible shared cookie jar / odd on-disk path. Mitigate: allow-list the pattern, remint anything else. |

### A4 — Proxy credentials

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| Password written to a file (workspace/session/last-session) | Keychain-only (`safeStorage`); every disk/IPC exit is redacted; `passwords:false` export redacts **both** the field and the embedded `raw` line; the opt-in cleartext export shows a loud warning. | ✅ Yes (covered by `credential-safety` E2E) | Defense-in-depth gap **L-6**: the store trusts the caller's redaction rather than re-redacting; safe today. |
| Credential leaks to a log | No `console.*` anywhere in `src/main`. | ✅ Yes | When observability/logging is added (audit #2), it **must** be redaction-aware — call this out there. |
| Wrong cell authenticates with another cell's credentials | Keychain keyed by `host:port:user`. | ⚠️ Partial | **L-1:** the in-memory `app.on('login')` answer-map is keyed by `host:port` only (drops username) → same-endpoint/different-cred cells cross-wire (last writer wins). |
| Corrupt cred store silently empties → cells fall back unexpectedly | Fails safe (resets to empty). | ⚠️ Partial | **L-5:** silent (no startup notice like settings reset); combined with **C-1**, a restored cell could fall to direct egress with zero warning. |

### A5 — Non-IP fingerprint surface

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| Timezone mismatch (proxy country ≠ browser timezone) | — | ❌ Gap | **H-4:** timezone is never spoofed; a Tokyo-proxied cell reports the host timezone. Add CDP `Page.setTimeZoneOverride`. |
| `navigator.geolocation` not spoofed / spoof bypassable | `injectGeo` overrides coordinates. | ⚠️ Weak | **M-2:** injected at `dom-ready` (after early page scripts) → race + detectable; **M-1:** the "Geo matches proxy" check never compares spoofed geo to the proxy location. |
| Client hints (`Sec-CH-UA*`, `navigator.userAgentData`) contradict the spoofed UA | UA string is overridden. | ⚠️ Weak | **M-3:** `setUserAgent` is called without `userAgentMetadata` → client hints still report the real platform. |
| `navigator.language(s)` leaks the real locale | `Accept-Language` header is spoofed. | ⚠️ Weak | **M-4:** the JS-readable `navigator.language(s)` is not overridden → contradicts the header. |
| One spoofed identity applied to all cells | — | ⚠️ Partial | **M-13:** geo/locale are driven by a single global `locationId`, but cells have different proxies → guaranteed mismatch for at least one. Make identity per-cell. |

### A6 — Local data at rest

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| Malicious workspace file injects settings / hostile overrides | `isValidSessionFile` validates+clamps before mutating live state; the file-dialog load runs `restorableSettings` (strips all 7 Tier-2 machine-resource keys); settings merge is a strict key-by-key whitelist (no prototype pollution). | ✅ Mostly | **M-11:** the *non-dialog* restore paths (auto-restore, workspace-restore) bypass `restorableSettings` (drop the settings block wholesale today, but a latent Tier-2 hole if wired later); **L-7:** imported per-cell overrides aren't range-validated. |
| Renderer drives an out-of-range/garbage `slotIndex`/`partition` | Some handlers validate; `restoreSessionFile` clamps imported indices. | ⚠️ Partial | **M-7:** live IPC handlers take `slotIndex` unbounded → `cell-NaN`/`cell--5` creatable (first-party renderer limits impact). Audit #7 (IPC validation) covers this. |
| Settings file corruption | Fails safe to defaults + a startup notice. | ✅ Yes | — |

### A7 — Software integrity / page breakout

| Threat | Control | Holds? | Residual risk |
|--------|---------|--------|---------------|
| Cell page breaks out / escalates | `contextIsolation` on, `nodeIntegration` off, sandbox, a broad permission **deny-list** (request + check handlers), a tight production **CSP** on the renderer session, and `sanitizeWebUrl` gating every `loadURL` to http(s)/about:blank. | ✅ Strong | **M-9:** the popup re-navigation uses a weaker inline regex than `sanitizeWebUrl`, and there is **no `will-navigate` guard** on cell views (a loaded page's own top-level navigation isn't re-checked). |
| Compromised dependency / unsigned installer | — | ❓ Unaudited | Covered by audit #5 (supply-chain) + audit #6 (signing/notarization). The shipped installers' signing status is **unverified** — treat as a gap until audit #6. |

---

## 8. Security controls inventory (the defenses that exist today)

A quick reference of what's in place, so a reviewer sees the posture at a glance:

- **Fail-closed proxy routing** — invalid-but-specified proxy → dead loopback; direct fallback is an
  opt-in DANGER setting only.
- **Real-IP leak detection** — exit-IP-vs-real-IP comparison (`evaluateEgress`), surfaced on every
  proxy-status surface; `leakChecked:false` is never treated as a pass.
- **Keychain-only credentials** — `safeStorage`; redacted from all files/IPC by default; dual-field
  redaction on export; loud warning on opt-in cleartext.
- **Process isolation** — `contextIsolation`, `nodeIntegration:false`, sandbox, renderer CSP,
  permission deny-list, no `console.*` in main.
- **Per-cell session partitioning** — one `fromPartition` per cell; fresh-partition name exclusion.
- **Untrusted-input validation** — `sanitizeWebUrl` at every navigation choke point; `isValidSessionFile`
  before live-state mutation; Tier-2 settings stripping on dialog load; strict settings whitelist.
- **WebRTC routing policy** — `disable_non_proxied_udp` (weak; see H-3).

---

## 9. Residual risks & prioritized recommendations

Ordered by risk. Each maps to a qa-log finding; **none are fixed yet** (audit findings await owner
triage). This is the "what to fix to actually meet the model" list.

1. **C-1 (Critical) — Restore path leaks the real IP.** Re-apply the proxy + re-verify in `remountCell`.
   This is the highest-impact gap: it directly defeats A1/A2 on the most common flows (app restart,
   workspace open). Regression test: **TC-E1**.
2. **H-3 + H-4 + M-1..M-4 + M-13 (fingerprint surface, A5).** Treat as a coherent "make the non-IP
   identity consistent with the proxy" workstream: real WebRTC measurement, timezone override, client
   hints, `navigator.language`, geo-at-document-start, per-cell identity. A perfect proxy with a
   mismatched timezone still deanonymizes.
3. **M-5 (echo integrity, A2).** Validate the echo IP literal and pin/verify a trusted HTTPS echo so a
   transparent proxy can't forge "masked."
4. **H-2 (stale verdict, A2).** Clear the verified state at relaunch start; tighten the recheck window.
5. **M-6 + M-11 + M-7 + L-7 (untrusted-input hardening, A3/A6).** Allow-list imported partitions; route
   all restore paths through `restorableSettings`; validate `slotIndex`; clamp imported overrides.
6. **L-1 + L-4 + L-5 (A3/A4 hygiene).** Per-partition cred answering; full storage clear on "clear all";
   surface a cred-reset notice.
7. **Audit #5/#6 (A7).** Verify dependency hygiene + installer signing/notarization.

---

## 10. Maintenance

- Re-review this document on any change to: proxy routing, the verify/leak pipeline, session
  partitioning, the IPC trust boundary, credential handling, or the persistence/restore paths.
- When a residual-risk item is fixed, update its row from a gap to a holding control and note the
  commit; keep the cross-links to the qa-log findings accurate.
- New controls or new adversary capabilities → add rows; don't let the model drift from the code.
