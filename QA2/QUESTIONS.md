# QUESTIONS — resolved 2026-07-02 (PM review, round 1)

All three questions were answered; the affected findings and mockups have been updated in place. Decisions recorded here verbatim-in-spirit; implementation notes flag the interpretations engineering should confirm in the PR.

---

### Q1 · Is "Reset grid" *supposed* to destroy parked cells? — **ANSWERED: yes**
- **Decision**: Reset grid destroys parked cells; the code is the intent.
- **Consequence**: [DLG-01](02-screens/08-dialogs.md) is a **copy-only** fix — the confirm dialog must enumerate the damage ("closes all N cells, **including M parked** — their sessions are deleted") instead of promising safety. The Help guide's matching passage (DLG-02 item 4) gets the same correction. No behavior change.

### Q2 · Should a single URL broadcast to every row? — **ANSWERED: yes, via dedicated broadcast buttons, for URLs *and* Proxies**
- **Decision**: Implement broadcast as an **explicit, dedicated button** rather than silent magic — and provide it on **both** the URLs column and the Proxies column.
- **Consequence**: [LAUNCH-01](02-screens/05-launch-sheet.md) updated: each column header gets an "Apply to all rows" (⇊) button; the preview shows the filled values immediately; the misleading "single URL is applied to every row" tooltip is rewritten to describe the button. [Mockup 06](mockups/06-launch-sheet-broadcast.html) revised to match.
- **Implementation note (confirm in PR)**: assumed the button is enabled when its column has ≥1 non-empty line and broadcasts the column's **first** line to all rows (disabled when the column is empty). If it should instead only appear for exactly-one-line columns, that's a one-condition change.

### Q3 · What is the intended home of proxy pools? — **ANSWERED: the Launch sheet — and the feature grows into "Launch presets"**
- **Decision**: Go with the recommendation (pools live on the Launch sheet), **and** evolve the concept: not proxy-only pools but **Launch presets** — named sets of *labels + proxies + URLs* — so users can switch between whole working sets. Presets are saved **inside the workspace file** (not the current global `proxy-pools.json` store).
- **Consequence**: [NAV-01](01-navigation.md) and [04-workspace-rail.md](02-screens/04-workspace-rail.md) updated: the rail section becomes **Launch presets** (load = fill all three sheet columns; save = snapshot the sheet's current columns under a name); the Launch sheet gets Load/Save-preset controls; workspace schema carries `presets[]`.
- **Implementation notes (confirm in PR)**: (1) migration — existing global proxy pools should import into the current workspace as proxy-only presets on first run; (2) workspace *export* should include presets by default with a field chip like the others (they may contain proxy endpoints — same password-stripping rules apply).

---

### NAV-06 follow-up · Where does Emulation move to? — **ANSWERED: it doesn't (for now)**
- **Decision** (2026-07-02, final after clarification): Emulation **stays in the top bar for now**; relocation was considered and deferred. The actionable part of NAV-06 is just the trigger label ("EMUL" → "Emulation" or icon + current value).
- **Consequence**: [NAV-06](01-navigation.md) reduced to the label fix (Effort S); [mockup 01](mockups/01-toolbar-hierarchy.html) shows the pill staying in the toolbar with the full label.

Nothing remains open. All review-round decisions are logged in [DECISIONS.md](DECISIONS.md) §15–23.

---

# Review round 2 (2026-07-02)

### R2 · Remove the OS credential store (and the Missing-passwords dialog) — **DECIDED**
- **Question answered first**: yes, the credential store exists **solely** to persist proxy passwords across sessions (verified: `safeStorage` appears only in [credStore.ts](../src/main/credStore.ts), whose whole API is proxy-cred remember/lookup/resolve).
- **Decision**: remove the feature. Rationale (PM): proxies rotate constantly — endpoints, usernames, and passwords churn — so cross-session password persistence isn't worth the machinery.
- **Removal scope** (one PR):
  - [credStore.ts](../src/main/credStore.ts) keychain persistence (`safeStorage` encrypt/decrypt, the on-disk blob, `wasCredsReset`).
  - [MissingCredsDialog.tsx](../src/renderer/src/surfaces/MissingCredsDialog.tsx) + `useProxyCredentials` + the `proxy.missingCreds`/`proxy.setCred` IPC pair (resolves DLG-08).
  - Settings ▸ "Credential store" section + the `credStoreUnavailable` plumbing through App/AppOverlays.
  - Help ▸ "Credential store" section; README credential passages (fold into the COPY-10 docs pass).
  - Startup notice toast "Saved proxy passwords could not be read…".
- **Must KEEP** (this is what makes proxy auth work at all — it is not "the store"):
  - The **in-memory** per-session credentials map in main + the `app.on('login')` attach path.
  - Password **stripping before IPC** — the renderer keeps seeing `host:port:user` + label only (this was the other half of the A0 security work and is independent of persistence).
  - The Export dialog's opt-in **"Proxy passwords"** chip — with the keychain gone it becomes the only way to write a file that reopens with working auth; its tooltip/warning copy needs rewording (no more "stays in your OS credential store" language).
- **Persistence model (decided, second clarification)**: **passwords live in the workspace file.** A workspace file is a fully portable snapshot — copy it to another machine, open it, and everything comes back exactly as left, proxy auth included. Concretely:
  - **Save / Save As / named workspaces / `last-session.json` auto-save** all embed proxy passwords (cleartext JSON). No rehydration machinery, no re-entry prompts, no missing-creds scenario — which is why the dialog can go.
  - **Export…** keeps the field-selection "Proxy passwords" chip so a user can still produce a *stripped* share copy deliberately; the cleartext warning stays on the chip while ticked, reworded to drop the "stays in your OS credential store" clause (there is no store). A stripped file that's opened elsewhere simply yields auth-failed (fail-closed) cells until the user edits the proxies — no dialog.
  - **Posture note for the docs pass**: workspace files become credential-bearing by design — the README/Help should say "treat a saved workspace like a credentials file; use Export without passwords for sharing" instead of today's share-safe-by-default framing.
- **Note**: this consciously reverses the *persistence* half of the signed-off A0 phase of the persistence redesign (2026-06-19); the IPC-hygiene half (renderer never sees passwords) stays.
