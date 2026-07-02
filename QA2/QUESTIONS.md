# QUESTIONS — the three calls only you can make

Each has my best-guess answer; the audit's recommendations assume the best guess. If you decide differently, the affected findings note what changes.

---

### Q1 · Is "Reset grid" *supposed* to destroy parked cells?
- **Context**: The confirm dialog promises parked cells and saved sessions are untouched; the code destroys both ([DLG-01](02-screens/08-dialogs.md)). The internal design doc (grid-sizing redesign §15) says parked cells are included in Reset — which matches the code.
- **Best guess**: Yes, the code is the intent — Reset means "empty the whole grid". **Fix the copy** to enumerate the damage ("closes all N cells including M parked; their sessions are deleted").
- **If instead parked cells should survive**: change `CELLS_CLOSE_ALL` (or add a Reset-specific variant) to skip `parkedCells`, keep the dialog copy, and revisit bulk-Close semantics for consistency (SEL-01's confirm copy would also change).

### Q2 · Should a single URL broadcast to every row in the Launch sheet?
- **Context**: Tooltip, docstring, and README promise it; the parser deliberately doesn't do it ([LAUNCH-01](02-screens/05-launch-sheet.md)). The strict-by-line model was chosen for edit-in-place correctness (line N ↔ cell N).
- **Best guess**: Yes — implement broadcast for the special case "exactly one non-empty URL line, more rows elsewhere" (and the same for one proxy). It restores the core one-URL×N-proxies workflow without breaking line-alignment for multi-line input. Mockup 06 shows how the preview keeps it unambiguous.
- **If instead strict-by-line is the product**: delete the broadcast claims (3 places), add a "Fill down" button to the URLs column header, and reword the starter card (ONB-02) — the feature promise has to go somewhere visible.

### Q3 · What is the intended home of proxy pools?
- **Context**: Pools currently read/write a launch box that no longer exists ([NAV-01](01-navigation.md)). My recommendation wires them to the Launch sheet's Proxies column (load into sheet / save from sheet).
- **Best guess**: The Launch sheet is the successor surface — pools load into it and save from it; "New pool…" gets its own small editor dialog.
- **If instead pools should assign directly to cells** (the starter card's "then assign to cells" wording hints at a bigger design): that's a larger feature (per-cell pool binding, pool→grid apply) — in that case treat my recommendation as the interim fix so the feature at least functions, and spec the assignment flow separately.
