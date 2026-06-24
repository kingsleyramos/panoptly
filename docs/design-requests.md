# Panoptly — Design Requests (designer to-do)

A **running queue of specific design work the app needs but doesn't have yet** —
surfaces, controls, or states that come up during the build and need the designer
to draw them before (or as) engineering builds them. When an engineer hits a
"this has no design" moment, they add an entry here; the designer picks items up.

This is the lightweight **intake queue for new asks**. It is intentionally NOT
the big one-time brief — for that, and for the full feature inventory / open
product decisions, see the related docs below.

**Related docs (context):**
- [`design-gap-review.md`](design-gap-review.md) — the comprehensive **Designer Brief**:
  full feature inventory, coverage gaps, missing screens, and open product
  decisions. The large standing backlog lives there; *this* doc is for new,
  specific requests that surface afterward.
- [`design-fidelity-audit.md`](design-fidelity-audit.md) — engineering's
  prototype-vs-implementation audit + the owner's resolved capability decisions.
- [`design/`](design/) — the delivered design bundle (tokens, components,
  `ui_kits/workspace/*.html`, `engineering-handoff.md`, `interaction-map.md`).

**Status key:** `Requested` (needs design) · `In design` · `Designed` (ready to
build) · `Deferred` · `Built`.

**How to use:** append new requests at the bottom with the next `DR-N` id. When a
request is designed, flip its status and link the design file under `design/`.

---

## Requests

### DR-1 · Verify proxies before launch (Import sheet)
- **Status:** `Requested` — build deferred by owner (2026-06-23)
- **Surface:** the "Launch from list" Import sheet (`ImportSheet.tsx`).
- **What's needed:** a design for a **"Verify / Test proxies"** control in the
  Import sheet — the button itself, plus how per-row results render (pass/fail,
  real GEO, exit IP, latency, failure reason) in the preview table, and the
  loading / all-clear / some-dead states.
- **Why it matters:** lets the operator catch dead or misconfigured proxies
  **before** committing to launch, and fills the preview's **GEO** column with
  the real location (today GEO shows "—" until after a cell launches).
- **Notes for the designer:** the capability already exists end-to-end — no
  engineering blocker. `window.panoptly.testProxies(lines)` returns per line
  `{ ok, ip, geo, latencyMs, error }` (geo = city/region/country fetched through
  the proxy; bounded 5-concurrent). The Inspector's existing verification
  treatment ("trust checklist" + Re-test + exit IP/geo/latency) is a good
  reference for result styling. Decide: button placement (footer vs the grid-mode
  controls row), how a dead row reads, and whether "Launch N cells" should
  skip/park dead rows after a verify.
- **Context:** owner requested then deferred; `design-fidelity-audit.md`
  capability decision #7.

### DR-2 · "Same URL across all cells" broadcast — where does it live?
- **Status:** `Requested` (open decision)
- **Surface:** toolbar / launch entry points.
- **What's needed:** a home for the **"broadcast one URL to every cell at once"**
  action for a *returning* user. After the launch restructure, the toolbar
  `Launch ▾` opens the Import sheet (one line per cell) and the only
  "Same URL · all cells" entry point is the first-run onboarding card — so a
  returning user has no quick broadcast.
- **Options to consider:** a small affordance inside the Import sheet; the
  toolbar search/URL bar; a Launch-menu item; or drop it (per-cell only).
- **Context:** flagged during `design-refresh/07c-launch-import-restructure`;
  `design-fidelity-audit.md` capability decision #6.

### DR-3 · Refresh the F1 user-guide content for the redesigned UI
- **Status:** `Requested` (content, not visual)
- **Surface:** the F1 user guide (`HelpDialog.tsx`).
- **What's needed:** the guide's *copy* predates the design refresh and still
  describes UI that no longer exists — a **Menu Bar** (File/Cells/Layout), a
  **"Quick Launch" field**, **Rows/Cols** toolbar spinners, and the **Config
  panel**. It needs a rewrite to match the current app: the **Launch ▾ → Import
  sheet** flow, the **flat toolbar** (no menu bar), **grid presets + Custom…**,
  the **Table view + Columns ▾**, the **right inspector**, the **left rail**
  (workspace/pools/parked/credential-store), and **Mirror**. The keyboard
  shortcuts also need re-verifying against what actually survived the redesign.
- **Why:** the F1 overlay's skin was migrated off Fluent (`07f`) but the content
  is now misleading. Several still-accurate sections (Mirror, Proxy Formats,
  Verification, Parked) can stay; ~3 (Quick Start, Menu Bar, Config Panel) are
  stale.
- **Context:** flagged during the `design-refresh/07f-help-overlay` skin
  migration. Needs owner input on which shortcuts/flows are current.

---

*Next id: DR-4.*
