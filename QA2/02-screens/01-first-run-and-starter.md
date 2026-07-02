# 02-screens · 01 First run & the Welcome starter

Evidence: [screenshots/00-first-run--dark.png](../screenshots/00-first-run--dark.png), [screenshots/00-starter--dark.png](../screenshots/00-starter--dark.png) (+ light variants).
What happens today: a brand-new profile opens on an empty 2×2 dark grid. **No welcome dialog appears** (the starter opens only via menu ▸ New session), and the in-grid hint that was supposed to point at the Launch button is permanently switched off in code. The only affordances are a small "+ Add cell" on the first pad and the chrome itself.

---

### ONB-01 · First-run screen gives a new user nothing to react to
- **Severity**: Major
- **Location**: [App.tsx](../../src/renderer/src/App.tsx) L238–249 (first-run block, comment says "let the empty-grid hint guide the user to the Launch button"); [CellGrid.tsx](../../src/renderer/src/cells/CellGrid.tsx) ~L214 (`showHint={false}` — that hint can never render)
- **Problem**: The design intent was "no auto-modal, the empty grid hints you toward Launch" — but the hint is disabled, so the fallback plan silently vanished. A first-time user gets a dark empty grid, a dominant search box for zero cells, and jargon chips ("EMUL Auto", "Fail-closed"). Nothing says what the product does or what to do first. For an unreleased tool this is the single highest-leverage screen and it's currently blank.
- **Recommendation** *(revised after PM review 2026-07-02 — the in-grid hint idea was rejected: grid space is scarce, and a per-view hint would have to be duplicated in Table and doubled-up in Split)*: keep the views clean and solve it **once, above all views**: auto-open the Welcome starter exactly one time when `onboardingSeen` is false. It's view-agnostic, costs zero grid/table space, is dismissible in one keypress, and its four cards become truthful once ONB-02/03 land. Optionally pair with a one-time coach mark on the toolbar **Launch** button after the starter closes (a small anchored popover in the chrome — not over the grid), so the thread isn't lost when a user dismisses the dialog unread. Mockup: [mockups/02-first-run.html](../mockups/02-first-run.html) (updated to this approach).
- **Effort**: S

### ONB-02 · "Same URL · all cells" card promises a flow that doesn't exist
- **Severity**: Major
- **Location**: [StarterDialog.tsx](../../src/renderer/src/surfaces/StarterDialog.tsx) L29–35; handlers [App.tsx](../../src/renderer/src/App.tsx) L597–611 (comment: "Both starter cards open the Import sheet for now… bodies are currently identical")
- **Problem**: The starter's most prominent card (accent-bordered, "fastest way to start") says "Enter one URL and launch it across every cell simultaneously." Clicking it opens the same Launch-from-list sheet as the "Import list" card — and that sheet does **not** broadcast a single URL to all rows (see [05-launch-sheet.md](05-launch-sheet.md) LAUNCH-02). The first promise the product makes to a new user is broken twice over.
- **Recommendation**: Implement single-URL broadcast in the sheet (LAUNCH-02) and have this card open the sheet with the URLs column focused and a one-line banner ("One URL fills every row"). Until then, merge cards 1+2 into one honest card ("Launch from a list — paste URLs and proxies").
- **Effort**: S (copy) / M (with LAUNCH-02)

### ONB-03 · The RECOMMENDED path routes new users into a broken feature
- **Severity**: Blocker (inherits NAV-01)
- **Location**: [StarterDialog.tsx](../../src/renderer/src/surfaces/StarterDialog.tsx) L43–49; [App.tsx](../../src/renderer/src/App.tsx) L613–619
- **Problem**: "Set up proxies first" (tagged RECOMMENDED) opens the rail and toasts "Create a proxy pool in the left sidebar: Proxy Pools, then New pool". Following that instruction ends in an error toast about a "launch box" that doesn't exist ([01-navigation.md](../01-navigation.md) NAV-01). The guided path for the security-conscious user — the audience this product is for — dead-ends inside two clicks.
- **Recommendation**: Fix NAV-01 first; then have this card open the pool-creation dialog directly instead of toasting instructions ("show, don't tell": open the New pool editor with focus in the textarea).
- **Effort**: follows NAV-01 (M)

### ONB-04 · Two competing "pick me" signals on different cards
- **Severity**: Minor
- **Location**: [StarterDialog.tsx](../../src/renderer/src/surfaces/StarterDialog.tsx) L29 (`starter__card--accent` on card 1) and L44 (`RECOMMENDED` tag on card 3)
- **Problem**: Card 1 gets the accent border (visual "default choice"); card 3 gets the explicit RECOMMENDED badge. Users get two contradictory recommendations, and the visually louder one is the broken promise (ONB-02).
- **Recommendation**: One signal: put the accent treatment on whichever card is genuinely recommended and drop the other. If proxies-first stays the recommendation, move the accent style to card 3 and delete the badge, or keep the badge and remove `--accent` from card 1.
- **Effort**: S

### ONB-05 · Reopening the welcome requires destroying your session
- **Severity**: Minor
- **Location**: [App.tsx](../../src/renderer/src/App.tsx) L889–893 / L932–936 — `onNewSession` = `session.newSession()` (closes all cells) **then** opens the starter
- **Problem**: The only trigger for the Welcome dialog is "New session", which also wipes the current grid. A user who wants to re-read the four on-ramps has no harmless way to do it; a user who clicks it casually loses their cells with no confirm.
- **Recommendation**: (1) Add a confirm to "New session" when active cells exist (reuse the Reset-grid dialog with title "Start a new session?"); (2) also link the starter from Help ("Show welcome screen") so it's reachable without side effects.
- **Effort**: S

### ONB-06 · Every launch eats a forced 2.5-second splash
- **Severity**: Major
- **Location**: [main.tsx](../../src/renderer/src/main.tsx) L19 (`MIN_SPLASH_MS = 2500`), [index.html](../../src/renderer/index.html) L85–88
- **Problem**: The splash has a *minimum* display time of 2.5s — the app deliberately waits even when it's ready in a few hundred ms. For a daily tool this is pure added latency on every single start, and it makes the app feel slower than it is.
- **Recommendation**: Drop `MIN_SPLASH_MS` to ~500ms (enough to avoid a flash) or remove the minimum entirely and fade out on ready. Keep the splash itself — it's well made.
- **Effort**: S

### ONB-07 · Default grid is 2×2 but the docs and presets say 2×3
- **Severity**: Polish
- **Location**: [App.tsx](../../src/renderer/src/App.tsx) L88–89 (`DEFAULT_COLS/ROWS = 2`); README "preset table" says 2×3 is default; native menu Ctrl+2 = "2×2 Grid (default)"
- **Problem**: Not user-visible harm, but the product's own definition of the default grid differs between code (2×2), README (2×3), and no in-app preset UI exists to see either. Pick one before release notes get written.
- **Recommendation**: Decide (2×3 gives a more convincing first grid on 16:9) and align `DEFAULT_*`, the native Layout menu label, Settings default, and README.
- **Effort**: S
