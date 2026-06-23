# Round 2 — IA/Microcopy proposed-name trademark & brand-collision check

> **This is a knowledge-based check for obvious brand/product collisions, not a legal
> trademark-clearance search.** It flags proposed wording that a reasonable person would
> recognize as someone else's product, feature, or coined name. It does not search any
> trademark register, is not legal advice, and a clean result here is not clearance.

**Scope.** Every *proposed replacement* name or label across all six Session 3 IA/microcopy
passes in [ia-microcopy-passes/](ia-microcopy-passes/) — Claude (5 files) and Codex (1 file).
Only the *new* wording being suggested was assessed; existing labels merely being criticized
were not (see "Out of scope" below). Generic, descriptive, industry-standard UI terms
(Export, Import, Save, Settings, Workspace, Pool, Mirror, Throttle, Relaunch, Verify, Profile,
Layout, Performance, Viewport, Zoom, Leader, etc.) are **not** collisions and were not flagged.

---

## Flagged terms

### 1. "Keychain" — collides with Apple Keychain

- **Proposed wording:** `Save to keychain` / `Save passwords to keychain`, plus supporting copy
  "Stored in your OS keychain, not in the workspace file." (MissingCredsDialog buttons.)
- **Proposed in:** [ia-microcopy-codex-20260620-210519-1ao5.md](ia-microcopy-passes/ia-microcopy-codex-20260620-210519-1ao5.md)
  (Codex pass) — sole source.
- **Conflicting product:** **Apple Keychain / iCloud Keychain** — Apple's named credential-storage
  feature on macOS/iOS. "Keychain" is a distinctive, recognizable feature name, not a generic term
  for an OS credential store.
- **Why it matters here beyond the name clash:** Panoptly is a **Windows** app, and the OS
  credential store on Windows is **Credential Manager / Credential Locker** — not a "keychain."
  So the term is both a brand borrow *and* factually wrong on the target platform (Electron
  `safeStorage` uses the Windows credential vault here, the macOS Keychain only when run on a Mac).
- **Clean generic alternative:** **"Save to the system credential store"** (or "Save passwords to
  your OS credential store"). If platform-specific copy is wanted, "Saved with Windows Credential
  Manager." Avoid naming any one vendor's vault.

---

## Out of scope (considered, not a proposed term)

- **"Copilot" / "Co-pilot".** The obvious Microsoft Copilot / GitHub Copilot collision exists in
  the *current* product (the Mirror toggle's tooltip/aria-label reads "Mirror / Co-pilot mode"),
  but every pass that touches it proposes **removing** "Co-pilot" and standardizing on the generic
  **"Mirror mode."** It is an existing label being retired, not a proposed replacement, so it falls
  outside this check's scope — and the recommended direction happens to eliminate the collision.

---

## Everything else: clear

All other proposed replacements across the six passes are generic, descriptive UI vocabulary with
no distinctive-brand collision, e.g.: Export data / Export results / Export workspace / Share
workspace / Export proxies; New workspace / Start over / Restore last workspace; Privacy &
performance; Cells menu / Actions menu / Layout menu; Cell address bars / Per-cell toolbars;
Browser status; Mirror mode; Saved sets / Saved proxy lists; Exit / Full screen; Relaunch cells
with failed proxies / Retry failed-proxy cells; Persistent / Fresh / Temporary; Per-cell setup /
Setup table; Viewport / Browser location; Exit IP & location; Proxy verification URL / Exit IP
check URL; Make leader / Take lead; Load pool / Save proxy pool / Import proxies; Discard / Remove
/ Delete saved session; Viewport… / Zoom…; "URLs and layout only" / "Proxy endpoints only."

None of these reads as a coined or trademarked product name.

---

## Summary

| Proposed term | Conflicts with | Pass file(s) | Clean alternative |
|---|---|---|---|
| Keychain (`Save to keychain` / `Save passwords to keychain`) | Apple Keychain / iCloud Keychain (also wrong on Windows) | Codex (`…-1ao5.md`) | "Save to the system credential store" |

**One** proposed term flagged. The Copilot collision that exists in the app today is being removed
by the passes, not introduced, so it is noted but not flagged here.
