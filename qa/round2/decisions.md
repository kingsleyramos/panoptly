# Panoptly Round 2 — resolved decisions (for the fix phase)

Read alongside `qa/round2/backlog.md`. This records the resolved direction for every item the backlog
flagged as needing a decision, plus the approach for the security and feature work.

## Guiding principle (apply throughout)

User-facing **preferences about their own machine and workflow** are configurable, with a sensible
default chosen for them (e.g. D4, D6, D8). **Hard security and quality guarantees the software must
uphold for anyone** are NOT user-configurable (e.g. D1 and the whole security cluster). When in
doubt: if a wrong setting only affects this user's own experience, it can be an option; if it creates
a real risk or breaks a guarantee, it is just the behavior.

## Decisions

- **D1 (B1) — invalid-proxy real-IP leak.** Fail-closed, not configurable. If a proxy is *specified
  but invalid/unparseable*, the cell does not launch on the real IP. Implement via the layered
  hardening below plus a standing leak test. Keep the "UNPROTECTED · direct IP" danger state only for
  the *deliberate no-proxy* case (the Round-1 #19 passive warning), not for the invalid-proxy case.

- **D2 (M9, M10) — one workspace model.** Workspaces is the single named home (Save / Open / Save
  As). Exactly one "to a file" command, named by object: "Share Workspace…" (the arrangement) vs
  "Export Data/Results…" (QA output). Reserve "session" only for the cookie store. The M10 rename
  follows from this.

- **D3 (M6) — StarterDialog on-ramp.** The primary card must make the proxy choice explicit before
  any launch: proxy entry on the card, or at minimum an explicit proxied-vs-direct step. No real-IP
  traffic without the user having seen the choice. (Pairs with D1.)

- **D4 (M11) — dense-grid cell label.** Fix the default first: keep status dot + favicon/host +
  truncated exit IP + close, collapse secondary controls into ⋯. Add a `View ▸ Cell label: URL /
  Exit IP / Both` toggle as a secondary option (a genuine View item). The default must look right
  with zero configuration.

- **D5 (N12, folds into N10) — cookie precedence.** Eliminate the conflict, don't just document it:
  make clear-cookies a sub-option of session mode, co-located in one Settings group. Fold into the
  N10 Settings restructure (General / Sessions & Privacy / Performance / Verification).

- **D6 (N20) — memory governor.** Build it, optional, phased. See the governor spec below. Feature,
  not a fix. **No per-cell RAM limit.**

- **D7 (N18, M14, N39) — throttle inactive cells.** Cut it entirely. Remove the View toggle, the
  toolbar toggle, the setting, the indicator, and the per-cell CDP debugger-attach code. This moots
  M14 (move setting to Settings) and N39 (define "inactive") — remove those too.

- **D8 (N17) — crash auto-recovery.** A setting, ON by default, with a max-retries field (default 2)
  and a retry-delay field (default a few seconds, growing with backoff), switchable to manual.
  Feature.

- **D9 (N24) — parked bulk actions.** Build Remount-all + row multi-select. Destroy-all gated behind
  N9's destructive-action protection (arm-to-confirm / undo). Feature.

- **D10 (N25 / E2) — grid keyboard nav.** Build now: grid landmark + roving tabindex + arrow-nav +
  "focus cell N". Do the cheap prerequisites alongside (N15 drop the status-dot tab stop; N26 batch
  accelerators). Feature, large effort, highest a11y value.

- **D11 (M2 label, P18) — contested labels.** "Launch / Navigate All": drop the slash; use
  context-aware "Launch all" / "Navigate all" (or "Launch all" + tooltip). The M2 behavior fix
  (keep an enabled Launch in its fixed slot) stands regardless. Export preset names (Share-safe /
  Whole setup / Proxies only): keep them, add a one-line subtitle to each spelling out what's
  included (especially that Share-safe excludes credentials).

- **D12 (P6) — dark top bar in light theme.** Theming bug, not brand (no brand guide yet). Theme the
  top menu bar and status bar to follow light mode.

- **D13 (DOC1, DOC2) — stale docs.** Fix both. Remove the CLAUDE.md "Known-failing by design"
  auto-restore note (false since #13, and it loads into every session's context). Correct the
  QA_PLAN 2.2.1 "off by default" line. Internal QA docs only; the README and user manual stay
  untouched.

## B1 / real-IP leak — layered hardening (non-negotiable)

Treat as a security guarantee, not a bug to confirm. Verification becomes a *standing test*, not a
gate. Build all layers regardless:

1. **Fail-closed at entry** — validate the proxy string before launch; if it won't parse, the cell
   doesn't launch.
2. **Fail-closed at the network layer (the key one)** — configure Chromium's proxy rules with NO
   implicit DIRECT fallback, so a broken or unreachable proxy makes the request fail rather than go
   direct. Closes the leak even for unanticipated cases.
3. **Status tells the truth** — a cell is "verified/live" only once the exit-IP echo confirms a
   non-real IP; loading a page is not enough. (Directly kills B1's symptom.)
4. **Close the side-channels** — set the WebRTC IP-handling policy so it can't leak non-proxied
   addresses; force DNS through the proxy.
5. **Standing leak test** — assert that across invalid-proxy, proxy-down, and mid-session
   proxy-death, no request goes out on the real IP and the cell never reads "live."

## Security cluster — same robust treatment, each with a standing test

Non-negotiable hardening, not ordinary fixes: **B1** (above), **M7** (redact credentials on the pool
export path), **M8** (scheme allow-list on imported URLs), **N19** (scheme validation on settings
URLs), **N21** (reject or remint imported partitions), **N22** (`isDestroyed()` guard on teardown).

## D6 — memory governor spec

- **Optional, off by default.** Parks cells automatically when ANY enabled limit trips.
- **Triggers (enable any combination):** max N awake cells; total-app RAM budget; system-memory %
  threshold (e.g. park when system memory exceeds 90%). **No per-cell RAM limit.**
- **Customizable RAM-usage alert** — user sets the threshold and how they're warned.
- **Access:** lives in Settings; a button in the Parked-cells menu deep-links to that Settings
  section (opens Settings, scrolls to / highlights the control).
- **Implementation realities to honor:** app RAM is an approximate sum across processes (shared pages
  double-count), so word the setting as "keep memory around X," not "never exceed X." Add a
  hysteresis/cooldown (park at the limit, don't auto-unpark until well under it) so it doesn't flap.
  Parking frees memory with a short lag. It's a soft governor, not a hard cap.
- **Phasing:** Phase 1 = max-N-awake + the customizable warning (most of the value, cheap). Phase 2 =
  the RAM-budget and system-% triggers + the deep-link button.

## Work-type tags for the fix phase

- **Hardening** (defense-in-depth + standing tests, not minimal patches): the security cluster above.
- **Feature builds** (new functionality; propose a short design first for the big ones, then build):
  D6 (phased), D8, D9, D10.
- **Fixes** (minimal scoped change, red-green): every other 🔧 item.
- **Verify first** (🔬, confirm before changing): B1 (folds into the leak test), M12, N40 (Esc),
  P14 (scrim), P15 (slot).

## Suggested order

Real regressions and the security/hardening cluster first (M1 the leak, M17 the aria-valuenow
regression, then B1 + M7/M8/N19/N21/N22), then the workspace/IA cluster (D2, M10, M13, plus the
D7 throttle removal), then the a11y work (D10 and friends), then the feature builds (D6, D8, D9),
then the polish tail.
