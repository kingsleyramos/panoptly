# Panoptly — Design Gap Review & Designer Brief

**Purpose of this document.** A new design prototype was produced for Panoptly, and it is a strong step up. This document exists to give the designer (a) enough context to understand what the product actually does, (b) a complete map of every feature the product has today, (c) an honest read of which of those features the new design represents, partially represents, or omits, and (d) a set of open decisions where the design direction is genuinely yours to choose.

**A note on intent.** Wherever this document raises a gap, it is describing a *capability that needs a home somewhere in the design*, not a demand that it look or work a particular way. Where a choice exists, options are listed rather than a single answer. You have full reign over the design language, layout, and interaction model. The one thing this document asks you to preserve is the set of **trust guarantees** in Section 3, because those are the reason the product exists.

**You may also cut, merge, or rethink.** This document lists what the product does *today*; it is not a contract to keep all of it. If a feature, menu item, setting, or control reads as clutter, overlaps with something else, serves too narrow a need, or would be better expressed as a different idea entirely, you are explicitly invited to say so. "This should not exist," "these three things are really one thing," "this belongs somewhere else," and "most users will never need this, so bury or remove it" are all valid conclusions. The only ask is that when you propose removing or merging something, flag it (see Section 14) so the trade-off is a conscious product decision rather than an accidental omission. Trust guarantees (Section 3) are the sole exception: their *meaning* must survive, though how they are expressed is entirely open. Treat the inventory as raw material to shape, not a checklist to satisfy.

---

## 1. What Panoptly is (context)

Panoptly is a desktop application (Windows and macOS) that shows a **grid of many independent web browsers at once**, where **each browser can route its traffic through its own separate proxy server**. Think of it as a control room: instead of one browser window with many tabs that all share one identity and one IP address, Panoptly gives you many small browsers side by side, each of which is a completely separate identity (separate cookies, separate storage, separate network path).

**Who uses it and why.** People whose work depends on *being many different, separated web identities at the same time, and proving that separation holds.* In practice that means:

- **Multi-account operators** running many accounts on the same platforms, where each account must look like a distinct person in a distinct place.
- **Proxy quality testers / resellers** who need to confirm a batch of proxies works, where each one exits, and how fast.
- **QA and localization testers** checking how a website behaves across regions, devices, and network paths.
- **Ad / SEO / market researchers** checking how content, pricing, or results differ by location and identity.

The product is **dual-use**. The same features serve legitimate testing and account management. The design does not need to take a side on that; it only needs to make the tool clear, trustworthy, and efficient at scale.

**The single most important idea.** The user is operating *at scale*. A typical session is not 1 browser, it is 12, 20, or 30. Every design decision should be read through that lens: "does this still work, and stay legible, when there are 30 of them and 3 are broken?"

---

## 2. Core concepts & vocabulary

The product has accumulated several overlapping terms. Part of your remit (see Section 11, Decision 1) is to settle on one vocabulary. For now, here is what each concept means so the rest of this document is readable:

| Term | What it means |
|---|---|
| **Cell** | One independent browser in the grid. The fundamental unit. (Also called "tab", "browser", or "slot" in older copy; these should be unified.) |
| **Slot** | A position in the grid. A slot can be empty or hold a cell. |
| **Proxy** | A server that a cell's traffic is routed through, giving the cell a different IP address and location. Formats: `host:port`, `scheme://host:port`, or `user:pass@host:port`. Types: HTTP, HTTPS, SOCKS4, SOCKS5. |
| **Proxy pool** | A saved, named list of proxies (e.g. "US Residential", 240 proxies) that can be drawn from. |
| **Exit IP** | The IP address the outside world sees for a cell. Confirms the proxy is working. The product fetches this from an "IP echo" service to verify each cell. |
| **Verification** | The check that proves a cell's proxy actually works and is not leaking the user's real IP. Produces: working/broken, exit IP, geo location, latency. |
| **Session mode** | Whether a cell's cookies/storage are kept (**Persistent**) or wiped on close (**Fresh / Ephemeral**). |
| **Parked** | A cell that has been set aside in a dormant state. It keeps its identity and can be restored later. Parking is how the product avoids destroying work and how it relieves memory pressure. |
| **Workspace** | A saved arrangement of the whole grid (all cells, proxies, layout). Can be saved, reopened, duplicated, and shared as a file (passwords excluded). |
| **Mirror mode** | A mode where one cell is the **leader** and all other live cells are **followers**: actions in the leader (navigation, clicks, scrolling, typing, cursor) replay across every follower at once. |
| **Memory governor** | A background safety system that caps how many cells stay "awake" and auto-parks the least-recently-used ones when memory runs high. |
| **Credential store** | The operating system's secure password vault, where proxy passwords are stored so they never sit in plain files. (On macOS this is Keychain; on Windows it is Credential Manager. Use the neutral phrase "system credential store".) |

---

## 3. Non-negotiable trust guarantees (please preserve these)

These are behaviors, not screens. They are the product's reason to exist, and the design must never undermine them, even accidentally. They can *look* however you want, but the meaning must survive.

1. **Fail-closed proxying.** If a cell's proxy is broken, the cell must NOT silently fall back to the user's real connection. A broken proxy means the cell stays dead or is clearly marked unprotected. The current design handles this well with the `⚠ DIRECT` state. Whatever the redesign, "this cell is exposing your real IP" must be impossible to miss.
2. **Leak prevention is visible and provable.** The product blocks WebRTC IP leaks and verifies the real IP is hidden. The current Inspector "trust checklist" (Traffic proxied / WebRTC no leak / Geo matches proxy / Real IP hidden) is the best expression of this; keep that idea in some form.
3. **Passwords never leak into files.** Proxy passwords live in the system credential store and are stripped from every save, export, and share. Any UI that writes a file must make it obvious that passwords are excluded.
4. **Park instead of destroy.** The product never silently throws away a configured cell. Cells that do not fit are parked, and destructive actions have an undo window. The design should keep destruction reversible and clearly separated from routine actions.

---

## 4. How to read the coverage tables

For each feature the status against the *current* prototype is one of:

- **Present** — the design represents this clearly.
- **Partial** — some of it is represented, but a meaningful piece is missing.
- **Missing** — no home for it in the design.
- **Unclear** — represented, but likely to confuse users as drawn.

"Missing" does not mean the prototype is wrong. It means the capability needs a home *somewhere*, and you get to decide where and how.

---

## 5. Full feature inventory with coverage status

### 5.1 Cells (the core unit)

| Feature | Status | Notes |
|---|---|---|
| Launch a single cell at a URL | Present | |
| Batch-launch many cells (staggered, concurrency-limited) | Present | "Launch ▾" |
| Close a cell | Present | per-cell `✕` |
| Park a cell | Present | per-cell `⏸ Park`, Inspector |
| Solo / expand a cell to fill the grid | Present | `⤢ Solo` |
| Reload a cell (normal) | Present | `↻ Reload` |
| **Reload escalation** (hard reload / hard + clear cookies / clear all storage) | **Missing** | Only single "Reload". The four-level model has no home. |
| **Back / forward navigation within a cell** | **Missing** | No history nav anywhere. See 6.1. |
| Navigate a cell to a new URL | Present | Inspector "Edit URL" / "Live page" |
| **Per-cell audio mute + muted indicator** | **Missing** | Only "Mute all" exists globally. See 6.3. |
| **Open developer tools for a cell** | **Missing** | Power-user feature; no affordance. |
| Two session modes (Persistent / Fresh) | Present | Inspector "Mode"; cell badge `P` / `E` (see 7) |

### 5.2 Cell health, status & errors

| Feature | Status | Notes |
|---|---|---|
| Live status per cell (live / loading / idle / dead / crashed) | Present | Strong; status pills + counts |
| Crash detection + the crashed state | Present | `⚡ CRASHED` |
| Auto-recovery of crashed cells (with backoff) | Present | "Auto-recovering attempt 1" shown inline; nice |
| Plain-language load errors | Present | e.g. `ERR_PROXY_AUTH_FAILED` + "Proxy rejected credentials (407)" |
| Retry a failed load | Present | "Retry load" |
| "Direct / unprotected" danger state | Present | `⚠ DIRECT`; preserve (Section 3) |
| Aggregate status counts (live/loading/idle/dead/crashed/parked) | Present | top strip |

### 5.3 Proxy management

| Feature | Status | Notes |
|---|---|---|
| Assign a proxy per cell | Present | Inspector "Proxy" |
| Multiple formats + 4 proxy types (HTTP/HTTPS/SOCKS4/SOCKS5) | Present | type badge (e.g. `SOCKS5`) |
| Import many proxies at once | Present (template) | Import dialog: "paste URLs and proxies…" |
| Fail-closed behavior + opt-in direct fallback | Present | Settings "Allow direct fallback"; status bar "Fail-closed" |
| Named proxy pools (create / rename / delete) | Partial | Pools listed with counts; **"New pool…" has no create flow** (see 8) |
| Per-proxy nickname / label | Present | "Nickname" / cell nick |
| **Pre-launch proxy health test** (test a pool before assigning) | **Partial** | Per-cell "Re-test" exists; bulk pre-flight test of a pool is not shown |

### 5.4 Proxy verification & identity

| Feature | Status | Notes |
|---|---|---|
| Verify one cell / verify all cells | Present | "Verify all"; Inspector "Re-test" |
| Working/broken + exit IP + geo + latency | Present | Excellent Inspector treatment |
| Detect a cell connecting directly (not proxied) | Present | `⚠ DIRECT` |
| Failure categories (timeout / network / auth / http) | Present | auth case shown explicitly |
| Show each cell's real exit IP and location | Present | |
| Distinguish the user's true IP from proxied exits | Present | "Real IP hidden" check |
| Configurable verification endpoint (IP echo) | Present | Settings "Verification endpoint" |

### 5.5 Credentials & security

| Feature | Status | Notes |
|---|---|---|
| Passwords stored in system credential store | Present | but labeled "Keychain" (see 7, trademark) |
| Passwords redacted from saves/exports/shares | Present | "Choose fields · passwords excluded" |
| **Re-enter missing passwords after opening a shared workspace** | **Missing** | An error cell says "Re-enter password" but there is no flow/dialog. See 6.7. |
| Warn when no secure credential store is available | Partial | healthy state shown; the "unavailable" state is not |

### 5.6 Identity & environment emulation (per cell)

| Feature | Status | Notes |
|---|---|---|
| Device emulation (desktop / mobile) | Present | Inspector "Device"; cell badge `DSK`/`MOB` |
| Viewport width + zoom | Present | Inspector "Viewport / zoom" |
| Geolocation spoofing to a city + locale | Present | Inspector "Geolocation"; e.g. "Singapore · en-SG" |
| WebRTC leak protection | Present | Inspector + Settings |
| Image/media blocking | Present | Inspector + Settings |
| **Apply emulation to ALL cells at once (global)** | **Missing** | Emulation is per-cell only; no bulk apply. See 6.6. |
| Per-cell override of a global default | Present (implicitly) | per-cell is the only level today |

### 5.7 Grid & layout

| Feature | Status | Notes |
|---|---|---|
| Resize the grid (presets + custom) | Present | 1×1, 3×3, 4×4, 6×5, Custom |
| Custom grid by cell count with best-fit | Present | "Number of cells" + "Grow grid to fit" |
| Grid view and Table view | Present | "⊞ Grid" / "☰ Table" toggle |
| Drag-resize individual rows/columns | Unclear | not obviously represented (static) |
| Auto-park overflow when grid shrinks; auto-restore when it grows | Partial | parking exists; the automatic relationship is not explained |

### 5.8 Parking (dormant cells)

| Feature | Status | Notes |
|---|---|---|
| Park a cell | Present | |
| Restore a parked cell | Present | parked `↺` |
| Discard a parked cell | Present | parked `✕` |
| **Undo window on discard** | **Missing** | No toast/undo surface exists (see 6.8) |
| Bulk actions on parked cells (restore all / discard all / multi-select) | Unclear | parked list shown; bulk controls not evident |

### 5.9 Saving, loading & sharing

| Feature | Status | Notes |
|---|---|---|
| Named workspaces (save / open / duplicate) | Present | "Named workspaces", "New workspace", "Duplicate" |
| Auto-restore last session on startup | Partial | parked-restore exists; the startup auto-restore *setting* is missing (see 6, Settings) |
| Share/export a workspace to a file (choose fields, passwords excluded) | Present | "Export / Share" |
| **Export verification results as data (CSV / TSV / JSON)** | **Missing** | Distinct from workspace share; no home. See 6.4. |

### 5.10 Operating at scale

| Feature | Status | Notes |
|---|---|---|
| Bulk verify / reload / mute / close | Present | "Verify all", "Reload all", "Mute all"; Select mode for subsets |
| Relaunch only the failed cells | Present | status bar "Relaunch 3 failed" |
| Filter cells | Present | "Filter:" + search box |
| Sort cells | Present | "Sort: Slot ▾" |
| Scope bulk actions to the current filter | Unclear | filtering exists; whether bulk actions respect it is not shown |
| **Copy affordances** (click IP to copy, copy proxy, bulk copy exit IPs) | **Missing/Partial** | IPs shown but not visibly copyable; no bulk copy |

### 5.11 Monitoring & resource management

| Feature | Status | Notes |
|---|---|---|
| Per-cell + total CPU / RAM | Present | Inspector + status bar |
| Memory governor (cap awake cells; auto-park under pressure) | Present | Settings + status bar |
| Memory-pressure warnings | Partial | governor state shown; the *warning* moment needs the toast system (6.8) |

### 5.12 Mirror mode (synchronized browsing)

| Feature | Status | Notes |
|---|---|---|
| Leader + followers | Present | "Mirror · 7 followers", `LEADER` / `SYNC` badges |
| Broadcast nav/clicks/scroll/typing/cursor | Present (implied) | the mode is represented; per-action detail is engine-level |
| Promote a follower to leader | Unclear | no obvious "make leader" control |
| Relationship legend (which cells are following whom) | Unclear | see 7 |

### 5.13 Window, settings & help

| Feature | Status | Notes |
|---|---|---|
| Window controls (min / max / close) | Present | |
| Theme toggle (dark / light) | Partial | toggle present; **only dark is rendered** (see 9) |
| Settings (defaults, privacy, memory, crash recovery, verification) | Present | strong; gaps listed in Section 6 |
| **Help / user guide** | **Missing** | no entry point |
| First-run onboarding | **Missing** | not in this file (see 9) |

---

## 6. Detailed gap analysis (with context and options)

Each item below explains what the feature is, why it matters at scale, and **a few directions you could take**. None is mandatory.

### 6.1 Per-cell back / forward navigation — *Missing (high priority)*
**What it is.** Each cell is a real browser; users navigate within it and need to go back and forward through history.
**Why it matters.** Without history nav, a user who clicks into the wrong page in a cell has no way back except retyping the URL. In a 20-cell session this is constant friction.
**Options.** (a) Put back/forward in the Inspector next to Reload. (b) Show a minimal in-cell control strip on hover. (c) Offer it only in Table-row actions and the Inspector. (d) Make it a Mirror-aware control so it can broadcast. Your call on where it lives.

### 6.2 Reload escalation — *Missing (medium)*
**What it is.** Reload has four levels: normal, hard (bypass cache), hard + clear cookies, and clear all storage. They escalate how much identity/state is wiped.
**Why it matters.** Operators use the heavier levels to recover a stuck or "fingerprinted" cell without fully relaunching it.
**Options.** (a) A split control (primary reload + a menu of stronger options). (b) A single reload plus the stronger options living in an overflow menu. (c) Fold the destructive levels into a "reset cell" concept separate from reload. Consider whether the labels should describe the *outcome* ("Reload and clear cookies") rather than the mechanism.

### 6.3 Per-cell mute + muted indicator — *Missing (medium)*
**What it is.** Mute audio for one cell, and show which cells are muted. Today only "Mute all" exists.
**Why it matters.** Many cells playing audio at once is common; users mute selectively.
**Options.** (a) A mute control in the Inspector + a small muted badge on the cell. (b) Mute in Table-row actions only. (c) Keep "Mute all" as the headline and add per-cell mute on hover.

### 6.4 Export results as data — *Missing (medium)*
**What it is.** Export the verification results (status, proxy, exit IP, geo, latency, URL) as CSV / TSV / JSON, choosing columns and all-vs-live scope. This is *different* from "Export / Share workspace," which shares the setup.
**Why it matters.** Proxy testers and researchers need the *data* out of the tool, not the workspace. This is a primary job for one of the main user types.
**Options.** (a) A dedicated "Export data" action separate from "Export / Share." (b) A single "Export" hub with two clearly different modes: "Share this setup" vs "Export the results table." (c) Make the Table view itself exportable. Distinguishing "share the setup" from "export the data" is the key clarity point.

### 6.5 Copy affordances — *Missing/Partial (medium)*
**What it is.** Click an exit IP to copy it; copy a proxy line; bulk-copy all verified exit IPs.
**Why it matters.** Copying IPs/proxies out is a frequent micro-task; today the IP is shown but reads as static text.
**Options.** (a) Make values copy-on-click with subtle feedback. (b) Add explicit copy icons on hover. (c) Provide a "Copy all exit IPs" bulk action near the other batch actions.

### 6.6 Global emulation controls — *Missing (medium)*
**What it is.** Apply a device, viewport, or location to *all* live cells (or as the default for new cells), not one at a time.
**Why it matters.** "Make all 20 cells mobile in Singapore" is a common setup. Doing it per cell, 20 times, is painful.
**Options.** (a) A toolbar cluster with explicit scope ("Apply to all live cells"). (b) Emulation defaults in Settings that seed new cells, with per-cell overrides shown as distinct. (c) Both: a global default plus a one-click "apply to all now." A recurring product question (Section 11, Decision 4) is how to make "global default vs per-cell override" legible; whatever you choose for emulation should answer it.

### 6.7 Missing-credentials flow — *Missing (medium)*
**What it is.** When a user opens a *shared* workspace, the proxies arrive without passwords (passwords never travel in files). The app must prompt the user to re-enter the missing passwords, which then go into the credential store.
**Why it matters.** This is the moment the whole "safe sharing" story either works or breaks. Today a cell can say "Re-enter password" with nowhere to do it.
**Options.** (a) A dedicated dialog listing the proxies needing a password, with per-field entry and show/hide. (b) Inline re-entry on each affected cell. (c) A "fix credentials" banner that opens a focused list. Buttons should name outcomes ("Save to system credential store" / "Keep cells parked"), not generic "OK / Skip."

### 6.8 Notifications / toasts — *Missing (medium)*
**What it is.** A transient feedback surface for: launch/verify summaries ("9 launched, 2 navigated"), the **undo window** when discarding a parked cell, memory-pressure warnings, and the "launched without a proxy" warning.
**Why it matters.** Several existing behaviors *depend* on this surface. The undo window (a trust guarantee) and memory warnings have nowhere to appear without it.
**Options.** (a) A standard toast/snackbar stack. (b) A persistent activity/log area. (c) A hybrid: transient toasts for momentary events plus a small status/log the user can reopen. At minimum, undo-on-discard and memory warnings need a home.

### 6.9 Developer tools, pre-launch proxy test — *Missing/Partial (low)*
**DevTools.** A per-cell "open developer tools" action for technical users. Low priority; a single menu item.
**Pre-launch proxy test.** A way to test a pool's proxies (working/broken + latency) *before* assigning them, so users do not launch onto dead proxies. Per-cell re-test exists; a bulk pre-flight does not.

---

## 7. Clarity & ambiguity issues

These are places where the current drawing is likely to confuse users. Solving them is open to you.

1. **Single-letter session badge `P` / `E`.** On cells, session mode is a lone letter (Persistent / Ephemeral). The Inspector says it clearly ("Persistent (cookies survive)"), but the grid glyph is cryptic. Consider a clearer mark or a small word.
2. **`↺` vs `↻`.** Restore (on parked items) and reload (on live cells) use near-identical glyphs for very different actions. Easy to misfire. Consider distinct shapes or labels.
3. **Large, unlabeled status taxonomy.** Live / Loading / Idle / Dead / Crashed / Parked / Direct is seven states with no legend. "Idle" vs "Dead" vs "Parked" especially will be unclear. Consider a small key, consistent shapes-per-state (not color alone, for accessibility), and plain definitions.
4. **Mirror relationship is opaque.** "Mirror · 7 followers" alongside nine live cells, with `LEADER` and `SYNC` badges, does not explain who follows whom or how to change the leader. Consider a clearer leader/follower visual language and a "make leader" control.
5. **Dense, clipping status bar.** The bottom bar packs governor stats, fail-closed state, CPU/RAM, and "Relaunch 3 failed" into one cramped row that truncates. Consider hierarchy: what must always be visible vs what can collapse.
6. **Icon-only actions need labels/tooltips.** `↻ ⤢ ✕ ⏸` on cells and parked rows are icon-only. At a minimum they need tooltips; consider labels in lower-density layouts.
7. **Trademark / platform correctness.** The design says **"Keychain"** ("Keychain available", "Password · Keychain"). "Keychain" is an Apple term and is wrong on Windows (Credential Manager). Use a neutral phrase like **"system credential store."** (This is already a known issue internally.)
8. **"Grow grid to fit"** is not self-explanatory; it currently relies on an inline explainer. Consider whether the label can carry its own meaning.

---

## 8. Affordances that lead nowhere (states to design)

Beyond expected prototype placeholders, these controls imply a destination that is not designed:

- **"New pool…"** — implies a create-a-pool flow that does not exist.
- **"New workspace" / "Duplicate"** — menu items with no create/duplicate flow shown.
- **"Edit" proxy** (Inspector) — implies an edit-proxy dialog; the app supports inline editing, so this should resolve to a real editing state.
- **Filter search box** — no "filtered" or "no matches" result state shown.

For each, the question is simply: when the user clicks it, what do they see? Those moments are worth designing because they are where setup and recovery actually happen.

---

## 9. Whole screens / states absent from the prototype

These were not in the file at all and should be produced. Each is an opportunity, not a constraint.

1. **First-run onboarding.** New users need a path from "empty app" to "first cells launched." The product currently offers a few on-ramps (same URL across N cells, a list of URLs, advanced setup, or skip). You are free to reimagine this entirely; the goal is to get a user safely to a proxied launch without accidentally launching on their real IP.
2. **Light theme.** The toggle exists but only dark is drawn. A light variant is needed (and is a known weak spot historically, so it deserves real attention, including contrast).
3. **Empty / zero-cell state.** The grid is always shown full. What does an empty workspace look like, and how does it invite the first action?
4. **The notification / undo surface** (Section 6.8).
5. **Rendered Table, Settings, Import, and Grid-picker states.** These exist in the prototype's template but only the default grid + inspector was exported "on." They should be drawn out so they can be polished, not left implicit.

---

## 10. Settings: present vs missing

**Present and good:** Default URL, Default session mode, Launch concurrency, Inter-launch delay, Allow direct fallback, WebRTC leak guard, Block images, Clear cookies on launch, Max awake cells, RAM budget, Auto-recovery (+ max retries), Verification endpoint, Grow grid to fit.

**Missing against the product's real settings:**

| Setting | Why it matters |
|---|---|
| **Restore last session on startup** | Core recovery behavior (reopen after an accidental close). No toggle today. |
| **Default grid size (rows/cols)** | What grid you get on launch. Defaults covers URL + session but not dimensions. |
| **Default device / viewport / location / zoom** | Emulation defaults that seed new cells (ties to 6.6). |
| **System-memory-pressure threshold** | The governor exposes max-awake and RAM budget, but not the system-pressure percentage that triggers auto-parking. |
| **Crash retry backoff delay** | "Max retries" is present; the delay/backoff timing is not. |

You may also reconsider the *structure* of Settings (grouping, tabs vs single scroll). The current real-app grouping (General / Sessions & Privacy / Performance / Verification) is one option, not a requirement.

---

## 11. Open design decisions (yours to own)

These are genuine product/design forks. For each, a few options are given with trade-offs, and **no single answer is prescribed**. Where you can give the *user* the choice rather than hard-coding one, that is encouraged.

**Decision 1 — One vocabulary for the core unit.**
The product mixes "cell / tab / slot / browser." Options: (a) standardize on "cell," reserve "slot" for an empty position, drop "tab/browser"; (b) standardize on "browser" as more familiar to new users; (c) something new. Pick one and apply it everywhere.

**Decision 2 — One model for save / share.**
Today "save workspace to file," "named workspaces," and "export/share" overlap. Options: (a) Named Workspaces as the single home for save/open/duplicate, plus exactly one "Share to file"; (b) a file-first model (everything is a file you open/save) with sharing as "export a redacted copy"; (c) a hybrid. The goal is that a user can predict what each action produces.

**Decision 3 — The unprotected-cell danger state.**
When a cell would expose the real IP (broken/invalid proxy), how loud should it be? Options: (a) hard-block navigation until a proxy resolves; (b) allow it but paint an unmistakable "UNPROTECTED · direct IP" state (current direction); (c) let the user choose the strictness in Settings. This is the highest-stakes state in the product; it must never read as normal.

**Decision 4 — Global default vs per-cell override, made legible.**
Emulation (device/viewport/location), and some privacy settings, can apply globally or per cell. Options: (a) always show a clear "default vs overridden" distinction on each cell; (b) a global control with explicit scope labels ("new-cell default" vs "applies to all live cells"); (c) both. Whatever you pick, the user should always know whether a change hits one cell or all of them.

**Decision 5 — Dense-grid legibility.**
At 5×6 and beyond, cells are tiny. Options: (a) collapse secondary controls into an overflow and keep only status + identity + exit IP + close; (b) a user toggle for what each cell labels itself with (URL / exit IP / both); (c) an adaptive layout that changes what it shows by cell size. Giving the user the choice (b) is consistent with the "more options" goal.

**Decision 6 — Cell chrome model.**
The current design has no in-cell address bar; navigation lives in the Inspector. Options: (a) keep Inspector-only nav (clean, but the selected cell is the only one you can drive); (b) optional per-cell chrome the user can show/hide; (c) hover-revealed mini chrome. This interacts with 6.1 (back/forward).

**Decision 7 — Bulk actions and the active filter.**
When a filter is active ("showing 3 of 20"), should "Reload all" mean all 20 or the filtered 3? Options: (a) always scope to the filter and label it ("Reload 3 filtered"); (b) always all, with the count shown; (c) let the user pick per action. Ambiguity here is dangerous at scale, so make it explicit whichever way you go.

---

## 12. Roadmap: features to design *for* (not yet built)

So the design can absorb these without a rebuild later. Some are still open product decisions (marked ⚖).

- **"Cap N live, park the rest" mode** ⚖ — bound memory at large grids by keeping only N cells awake and auto-parking the rest. Needs clear "awake vs parked vs over-budget" language in the grid.
- **Auto-recovery for failed page loads** (not just crashes) — surface a genuinely failed load as a state, with optional auto-retry.
- **Inline recovery toolkit on a failed cell** — relaunch + re-verify + edit-proxy directly on the cell and its table row, not buried in a menu.
- **"Pending — relaunch to apply" state** — when a live cell's proxy/URL is edited, show that the saved value differs from the running value, separate from health.
- **Full keyboard model at scale** — grid navigation by arrow keys, "focus cell N," and batch-recovery shortcuts (relaunch all dead/crashed). Worth keeping space for keyboard affordances and focus states.
- **Live-region announcements** — status changes (live → dead → crashed), filtered-to-zero, and verification results announced to screen readers. Design with accessible status conventions (shape + color, not color alone).
- **Custom "advanced pick" export** — let users choose exactly which fields to share, beyond fixed presets.
- **Finer proxy-failure categories** (e.g. DNS as its own reason).
- **Bulk parked-tray actions** (restore all / discard all / multi-select).

---

## 13. Priority summary

If the goal is "every existing feature has a home in the design," these are the items to resolve first, in rough order:

**Must-fix (a real feature has no home):**
1. Per-cell back / forward navigation (6.1)
2. Export results as data, distinct from share-workspace (6.4)
3. Missing-credentials re-entry flow (6.7)
4. Notification / undo surface (6.8)

**Should-fix (partial or confusing):**
5. Reload escalation (6.2)
6. Per-cell mute (6.3)
7. Global "apply emulation to all" (6.6)
8. Copy affordances (6.5)
9. Status-taxonomy legend + Mirror relationship clarity (7.3, 7.4)
10. Missing settings: restore-on-startup, default grid size, emulation defaults (Section 10)

**Polish / correctness:**
11. `P`/`E` and `↺`/`↻` clarity (7.1, 7.2)
12. "Keychain" → "system credential store" (7.3)
13. Status-bar density (7.5)
14. Dead-end controls get real destination states (Section 8)

**New screens to produce:**
15. Onboarding, light theme, empty state, and rendered Table/Settings/Import/Grid-picker states (Section 9)

---

## 14. Permission to cut, merge, and rethink

Everything above is a description of the product *as built*, not a mandate to preserve it. The feature set grew over many iterations, and parts of it may be redundant, over-built, or simply wrong for how people actually work. You are encouraged to challenge it. Concretely, you are free to:

- **Remove features or controls** that read as clutter or serve too narrow an audience. If a menu item, toggle, or column earns its place only for a tiny minority, it can be buried, gated behind an "advanced" surface, or dropped.
- **Merge overlapping ideas** into one. Several areas already smell redundant (the save/share paths in Decision 2; the two proxy-entry surfaces; the seven status states; reload vs relaunch vs reset). If two or three things are really one thing, say so and combine them.
- **Relocate features** to a more natural home, or change *when* they appear (e.g. only on hover, only in an advanced mode, only when relevant).
- **Re-conceive a feature entirely** if the underlying need could be met by a cleaner idea. The inventory describes *mechanisms*; you are free to keep the *intent* and replace the mechanism.
- **Question whether a feature should exist at all.** "Most users will never use this" is a legitimate finding. So is "this adds risk or confusion out of proportion to its value."

How to handle it: when you decide to cut, merge, or substantially rethink something, **just note it** (a short list of "removed / merged / moved / replaced, and why" is plenty). The only reason to flag it is so the change is a deliberate product call, not an accidental gap that someone later mistakes for an oversight. There is no approval to seek and no default to defend.

The single boundary is Section 3: the four trust guarantees must keep their *meaning*. Their wording, placement, and visual form are completely open; only the underlying promise (fail-closed, leaks visible, passwords safe, destruction reversible) has to remain true. Everything else is yours to shape.

---

*This document maps the design against the product as it exists today. It is meant to free you to redesign boldly, to cut and rethink where the product is overgrown, and to make sure nothing real falls through the cracks unintentionally. Where it lists options, treat them as a starting menu, not a fence.*
