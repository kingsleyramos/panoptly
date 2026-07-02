# DECISIONS — judgment calls made during the audit

Logged per the brief: what the question was, what I decided, and why. None of these blocked a recommendation; the three that genuinely need your answer are in [QUESTIONS.md](QUESTIONS.md).

1. **What counts as "the app" when docs and code disagree?** Decided: the shipped renderer is ground truth; README/Help/design docs are treated as claims and verified. Reason: the brief says judge fresh; the redesign clearly outran the docs (stale claims are themselves findings — COPY-01/-10).

2. **How to run the app.** Decided: run the **built** app offline with stub IP-echo + content servers (the E2E harness pattern), driven via CDP, rather than `npm run dev` or real proxies. Reason: deterministic states, no external traffic, and it exercises exactly what ships. 68 states captured across both themes.

3. **The "REAL IP EXPOSED" screenshots are a harness artifact, not a bug.** My dead-proxy test cell verified "leaked" because the stub echo runs on 127.0.0.1 and **Chromium bypasses proxies for loopback** (documented in the repo's own CLAUDE.md). Decided: use those screenshots to review the leak-state visuals, and do **not** report a leak bug. A true dead proxy on a real network yields DOWN (fail-closed), per the main-process code.

4. **Severity of the Reset-grid copy (DLG-01).** Decided: Blocker. Reason: it's a false safety statement at the exact moment of an irreversible destructive choice, verified against `CELLS_CLOSE_ALL` in main. I did not soften it to "copy polish" because the loss (parked sessions) is real user data.

5. **Proxy-pools dead end (NAV-01) verified by code trace, not live repro of every path.** I confirmed in the running app that the rail renders no launch box, and by grep that nothing consumes `proxyText`. Decided that suffices for Blocker; a live click-through adds nothing (the error toast copy itself names the missing UI).

6. **Broadcast semantics (LAUNCH-01): recommend implementing, not just re-wording.** The copy could be "fixed" by deleting the promise. Decided to recommend implementing broadcast because three sources (tooltip, component docstring, README) and the legacy parser all treat it as intended behavior, and the product's core workflow depends on it. QUESTIONS.md Q2 records the alternative.

7. **Issue-ID scheme.** The brief's examples (NAV-01, COMP-04) are per-area; for the per-screen files I used per-screen prefixes (ONB/GRID/INS/RAIL/LAUNCH/TBL/SET/DLG/SEL) so IDs stay stable if files are split further. Cross-references always use the full ID.

8. **Where duplicate-area findings live.** Rail/inspector belong to both "sidebars" (navigation) and "screens". Decided: IA/flow-level findings in 01-navigation.md, content-level findings in 02-screens/, with explicit pointers instead of duplication (e.g. NAV-01 ↔ RAIL-01).

9. **Did not add audit items to docs/qa-log.md.** The repo convention tracks QA batches there, but the brief specifies QA2/ as the only output and forbids touching app files; docs/qa-log.md edits felt out of scope for an outside audit. Flagging so you can reconcile the two trackers.

10. **States audited from code only** (couldn't be staged offline/headless): Missing-credentials dialog, crashed-cell overlay, governor-park card variants, macOS traffic lights. Each is marked in the relevant finding (e.g. DLG-08 explicitly carries a "needs verification" note).

11. **Em dashes (COPY-06) rated Minor, not Major.** They're pervasive but harmless to comprehension; rated per the product owner's standing style preference rather than as a usability defect.

12. **Mockups scope.** The brief says top 5–10 *layout/component* changes, no mockups for copy/token issues. Chose 7: toolbar hierarchy, first-run, cell chrome, pager, inspector, launch-sheet broadcast, destructive-confirm pattern. Visual-token fixes (VIS-*) are tables/values by nature, so none were mocked.

13. **Contrast method.** Ratios computed from token hex values (WCAG relative luminance), not sampled from screenshots, so anti-aliasing and PNG compression can't skew them. Where a color sits on multiple surfaces I reported the range.

14. **Screenshot set committed to the branch.** 68 PNGs (~full-window, both themes) are part of QA2/ because the audit files cite them as evidence. They are illustrative, not visual-regression baselines (those live in tests/e2e and are unaffected).

---

## Review round 1 — PM decisions applied (2026-07-02)

15. **Q1/Q2/Q3 resolved** and folded into the finding files ([QUESTIONS.md](QUESTIONS.md) now records the answers): Reset destroys parked cells (DLG-01 → copy-only); broadcast becomes **dedicated ⇊ buttons on both the URLs and Proxies columns** (LAUNCH-01); pools become **Launch presets** (labels+proxies+URLs, stored in the workspace file) loading into the Launch sheet (NAV-01/RAIL-01).

16. **ONB-01 in-grid hint withdrawn** per PM: grid space is scarce, and per-view hints would need a Table twin and double up in Split. Revised to a view-agnostic fix: auto-open the Welcome starter once + optional coach mark on the toolbar Launch button. Mockup 02 reworked.

17. **Hard constraint reaffirmed: nothing may overlay the native cell views** (already attempted in the past; and cell content must stay unobstructed even if it were possible). GRID-03's floating pager pill withdrawn → view-bar pager + reserved bottom strip (existing inset mechanism). GRID-10's floating solo chip likewise moved into the view bar. Mockup 04 reworked. Any future recommendation that floats UI over the grid should be rejected on sight.

18. **NAV-07 approved with modification**: search capped *and centered* (VS Code command-center pattern) rather than right-aligned. Mockup 01 reworked.

19. **INS-02/03 restructured to the PM's design**: split into an always-relevant **Exit IP** section (with a source pill: via proxy / direct) and a collapsible, persisted **Proxy** section holding endpoint + verification + all checks — so no-proxy users are never scolded. Tri-state geo check kept within the Proxy section.

20. **NAV-06 destination left open** — the review note was cut off mid-sentence ("moving it into…"); finding updated to "move out of the top bar, destination TBD" with candidates listed. Awaiting the PM.

21. **Q2 interpretation noted for engineering**: "dedicated button … also broadcasting Proxies" implemented in the docs as a per-column header button that fills the column's first line down to all rows, enabled when the column is non-empty. If the PM intended *both* implicit single-line broadcast *and* a button, that's an additive change — flagged in QUESTIONS.md's implementation notes.

22. **NAV-06 resolved (final, after two clarifications)**: Emulation **stays in the top bar for now** — a view-bar move was briefly chosen, then reverted by the PM in the same review. Only the trigger label changes ("EMUL" → "Emulation" / icon + value). Relocation is explicitly deferred, not rejected.

23. **Review round 2: the OS credential store is removed** (PM decision — proxy passwords rotate too fast to be worth persisting). Verified first that `safeStorage` stores nothing but proxy passwords. DLG-08 resolved by removal. Full scope + keep-list (in-memory auth path, IPC password-stripping, the export Passwords chip) in QUESTIONS.md round 2. This reverses the persistence half of the previously signed-off A0 phase — flagged in the project memory so it doesn't get "restored" as a regression later.

24. **Round 2 clarification: passwords live in the workspace file.** My "strip shared files by default" recommendation was overruled — the PM's model is a **fully portable workspace file**: move it to another machine, open it, everything (proxy auth included) resumes as left. Save/Save As/named workspaces/last-session all embed passwords; Export… keeps the untick-passwords chip as the deliberate share-safe path; the README's share-safe-by-default framing flips to "treat a workspace file like a credentials file".
