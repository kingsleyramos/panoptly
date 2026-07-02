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

Nothing remains open. All review-round decisions are logged in [DECISIONS.md](DECISIONS.md) §15–22.
