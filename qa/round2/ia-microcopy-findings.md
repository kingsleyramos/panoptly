# Panoptly — Round 2 Information-Architecture & Microcopy findings (merged)

Merge of all **6** independent IA/microcopy passes in [ia-microcopy-passes/](ia-microcopy-passes/) —
5 Claude runs + 1 Codex run:

| key | file |
|---|---|
| I1 | `ia-microcopy-claude-20260620-210027-276d.md` |
| I2 | `ia-microcopy-claude-20260620-210042-l6j5.md` |
| I3 | `ia-microcopy-claude-20260621-0148-v9qd.md` |
| I4 | `ia-microcopy-claude-20260621-0151-v8qd.md` |
| I5 | `ia-microcopy-codex-20260620-210519-1ao5.md` |
| I6 | `ia-microcopy-pass-claude-20260620-205808-9bddc62e.md` |

**Method.** One entry per underlying issue. `Agree N/6` = independent passes raising it. `Severity`
reconciled across passes (range shown where they differ; the call is in **Flags for review**). Ranked
**severity, then agreement**. Flags: 🔸 lone-wolf · ⚠️ severity disagreement · ⚔️ contested (≥1 pass
culled it as fine). A **proposed-name trademark/brand scan** follows the findings.

> **Thread running through most of this:** a half-finished **"Session → Workspace" rename**. The
> renderer File menu + export module say *Workspace*; Settings, per-cell Relaunch, onboarding, the OS
> save dialog, and the entire native menu still say *Session*. Several findings are facets of it.

---

## Ranked findings

### HIGH

| # | Issue | Type | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | **Two File-menu items both named "Export"** — "Export / Share Workspace" (a workspace file) vs "Export" (CSV/TSV/JSON results dump); user can't predict which. | microcopy | 6/6 | High | Duplicated label; one-concept-one-home; findability | Low | Name by object: **"Share/Export Workspace…"** vs **"Export Data / Results…"**. | — |
| 2 | **"Throttle inactive cells" lives under the View menu** — a CPU/GPU performance control in a presentation menu; absent from the Settings ▸ Privacy & perf tab built for it. | placement | 6/6 (I2 I3 I4 I5 I6 high; I1 med) | High (high–med) | Conceptual-model match (View=presentation); gulf of execution; one-home | Low | Move the *setting* to **Settings ▸ Privacy & perf**; keep the toolbar toggle as the live control; remove from View. *(Brief's worked example — confirmed.)* | ⚠️ |
| 3 | **"Edit" menu contains only "Settings…"** and nothing editable — breaks Jakob's Law in both directions. | placement | 6/6 (I3 I4 high-ish; I1 I2 I5 I6 med) | Medium | Consistency & standards / Jakob's Law N4 | Low | Drop the Edit menu; move **"Settings…"** to File (above Exit) or Tools; keep the gear + Ctrl+,. | — |
| 4 | **Bulk cell actions live under the "Grid" menu** — Verify All Proxies / Reload All Cells / Hard Reload All sit with layout presets; "Grid" promises arrangement, not runtime ops. | placement | 6/6 (I3 I5 high; I1 I4 I6 med; I2 low-med) | Medium (high–low-med) | Conceptual-model/menu-name-as-promise; gulf of execution; one-home | Med | Keep presets + reset under Grid (or rename "Layout"); move bulk actions to a **"Cells"/"Actions"** menu (or rely on the toolbar). | ⚠️ |
| 5 | **"Session" vs "Workspace" name one saved-arrangement concept** (half-finished rename); "session" is *also* overloaded for the per-cell cookie store. | microcopy | 6/6 (I4 I6 high; I1 I2 I3 I5 med) | High (high–med) | Consistency N4; conceptual model | Med | Reserve **Workspace** for the saved arrangement ("New session…"→"New workspace…", "Restore last session"→"…workspace"); keep "session" only for the cookie store (or rename it profile/identity). | ⚠️ |
| 6 | **"Export / Share Workspace" — slash-joined synonyms** (you export *in order to* share). | microcopy | 6/6 (I1 high; I2 I3 I4 I6 med; I5 part) | High (high–med) | Slash-joined synonyms | Low | Pick one — **"Share Workspace…"** or **"Export Workspace…"**; the presets already carry the safe-sharing nuance. | ⚠️ |
| 7 | **Multiple overlapping workspace persistence paths** — Save Workspace (file) + Workspaces ▸ Save current as… + Export/Share; two saves and two opens for one object. | placement | 4/6 (I1 med; I3 I5 high; I6 part) | High (high–med) | One-concept-one-home; findability | Med | Make **Workspaces** the single home for named save/open; exactly one "to a file" command. | ⚠️ |
| 8 | **"Pool" vs "Proxies-only workspace" are the same thing** under two names/stores/formats; proxy-pool controls use object-less verbs (Load / Save as / Export / "Save 1"). | placement+microcopy | 3/6 (I2 high; I5 I6 med) | High (high–med) | One-home; vague labels; jargon | Med | One vocabulary ("proxy pool"/"saved proxy lists"); object-specific verbs ("Load pool", "Save proxy pool…", "Export proxies…", "Save N proxies"). | ⚠️ |
| 9 | **Settings IA scatters privacy / session / performance** across tabs (concurrency & delay under General; session mode away from clear-cookies). | placement | 1/6 (I5) | High | Conceptual-model match; one-home; gulf of execution | Med | Tabs: **General / Sessions & Privacy / Performance / Verification**; group cookie + session + WebRTC; group concurrency/delay/block-media/throttle. | 🔸 |
| 10 | **"proxy-dead" / "Relaunch dead proxies"** — internal failure language; you relaunch *cells*, not proxies; "dead" sounds permanent for recoverable auth/timeout states. | microcopy | 2/6 (I5 high; I6 low) | Medium (high–low) | Developer jargon; ambiguous outcome | Small | "**N proxy failures**"/"proxies down"; "**Relaunch cells with failed proxies**". | ⚠️ |

### MEDIUM

| # | Issue | Type | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 11 | **Parked-drawer "Partition" column** exposes Electron-internal jargon + raw partition IDs as a primary column. | microcopy | 5/6 (I1 I2 I3 I4 I5) | Medium (med–med-low) | Developer-internal jargon | Low | Rename **"Profile"/"Saved session"** or drop the column (keep the id on hover). | — |
| 12 | **"Mirror / Co-pilot mode" — slash-joined synonyms** for one feature; "Co-pilot" appears nowhere else. | microcopy | 3/6 (I1 I6 med; I2 low) | Medium (med–low) | Slash-joined synonyms | Low | **"Mirror mode"** everywhere. *(Also see the trademark scan — "Co-pilot" ≈ Microsoft Copilot.)* | — |
| 13 | **Parked "Destroy"** — harsh dev verb, inconsistent with "Close" used elsewhere; ambiguous about what it deletes. | microcopy | 4/6 (I3 I4 I5 med; I1 low) | Medium (med–low) | Dev voice; consistency; ambiguity | Low | **"Discard"/"Delete saved session"**; tooltip states it removes saved session data; keep the undo toast. | — |
| 14 | **Stale/divergent native application menu** (Save Session/Load Session, no Workspaces/Throttle) drifts from the visible renderer menu yet owns the accelerators. | placement | 3/6 (I2 I6 med; I1 low) | Medium (med–low) | One source of truth; consistency; a11y parity | Med | One shared label source; reduce the native menu to accelerator-only or regenerate it from the same set. | — |
| 15 | **OS save dialog still titled "Save Session"/"Panoptly Session"/`session.json`** while the menu says Workspace; "Open" becomes "Load". | microcopy | 2/6 (I3 med; I2 low) | Medium (med–low) | Consistency & standards | Low | Retitle dialog + filter + extension to **Workspace**; standardize on Save/Open (retire "Load"). | — |
| 16 | **"Launch / Navigate All" — slash-joined verbs** on the primary table button; busy state "Applying…" mismatches; differs from collapsed "Launch". | microcopy | 4/6 (I4 I5 I6 med; I3 low) | Medium (med–low) | Slash-joined label; ambiguous result | Low | "**Launch all**" (or "Apply to all cells"); align the busy-state verb. | ⚔️ |
| 17 | **Unit called tabs/cells/slots/browsers** across surfaces; "tabs" on the first screen sets the wrong (single-window) model. | microcopy | 3/6 (I5 high; I2 I4 med) | Medium (high–med) | Terminology consistency; conceptual model | Med | Standardize on "**cell**"; reserve "slot" for an empty position only. *(Cross-listed with UX doc.)* | ⚠️ |
| 18 | **Reload-menu labels** — inconsistent joiners (`+` vs `&`), vague "Clear all", and page-reload mixed with relaunch/session-identity commands. | microcopy+placement | 4/6 (I5 med; I1 I2 I4 low–low-med) | Medium (med–low) | Inconsistent style; ambiguity; conceptual model | Small–Med | One joiner + named scope ("Reload + clear cookies", "Reload + clear all site data"); move Relaunch/session items to a Session group. | — |
| 19 | **"Remount"** (parked) is dev/filesystem jargon; the manifest itself calls it "restore". | microcopy | 1/6 (I4) | Medium | Developer jargon | Low | **"Restore"** (matches Workspaces' "click to restore"). | 🔸 |
| 20 | **"Advanced" toggle label is vague** — it reveals the per-cell setup table, not a difficulty level. | microcopy | 1/6 (I5) | Medium | Findability; gulf of execution | Small | **"Per-cell setup"/"Cell table"** (+ tooltip "URLs, proxies, filters, bulk actions"). | 🔸 |
| 21 | **Toolbar emulation "Auto"/"Location" understate scope/type** — in a proxy app "Location" reads as proxy/exit country, not browser geolocation. | microcopy | 1/6 (I5) | Medium | Ambiguity; conceptual model | Med | **"Viewport: Auto"**, **"Browser location"**; add scope copy ("Applies to all live cells"/"Default for new cells"). | 🔸 |
| 22 | **"IP/GEO" filter vs "IP / Geo" column** — caps/spacing inconsistent; "Geo" is internal shorthand. | microcopy | 2/6 (I5 med; I3 low) | Medium (med–low) | Jargon; slash-joined; inconsistent | Small | **"Exit IP & location"** (or consistent "IP / Geo"); split into "Exit IP"/"Location" if crowded. | ⚠️ |
| 23 | **"IP Echo URL" exposes implementation jargon** — "echo" is the dev mechanism, not the user goal. | microcopy | 1/6 (I5) | Medium | Developer jargon | Small | **"Proxy verification URL"/"Exit IP check URL"**; rewrite the hint to describe the check. | 🔸 |
| 24 | **Missing-creds dialog buttons don't name outcomes** ("Skip"/"Save passwords"); omit the keychain/credential-store destination. | microcopy | 1/6 (I5) | Medium | Ambiguous outcome; trust-critical wording | Small | "**Keep cells parked**" / "**Save to the system credential store**" + a storage line. *(See trademark scan re: "keychain".)* | 🔸 |
| 25 | **"Mirror 'LEADER' status pill vs 'Lead' action button"** differ by one letter — action reads like status. | microcopy | 1/6 (I5) | Low | Near-duplicate labels; inconsistent voice | Small | Status "**Leader**/Leading"; action "**Make leader**/Take lead". *(Cross-listed with UX & UI docs.)* | 🔸 |

### LOW

| # | Issue | Type | Agree | Severity (range) | Principle | Effort | Recommended design | Flags |
|---|---|---|---|---|---|---|---|---|
| 26 | **"Cell Browser Bars" (View)** — coined/vague label for the per-cell chrome strip. | microcopy | 4/6 (I1 med-low; I3 I4 I6 low) | Low (med-low–low) | Ambiguous label | Low | **"Cell address bars"/"Per-cell toolbars"**. | — |
| 27 | **Menu capitalization inconsistent** (Title Case vs sentence case). | microcopy | 3/6 (I1 I2 I6) | Low | Consistency & standards | Low–Med | Sentence case app-wide (Fluent). | — |
| 28 | **"Privacy & perf" tab — "perf" is dev shorthand.** | microcopy | 3/6 (I2 I4 I6) | Low | Developer jargon | Small | **"Privacy & performance."** | — |
| 29 | **Parked session badge "persist"/"fresh"** doesn't match Settings "Persistent"/"Fresh". | microcopy | 3/6 (I2 I3 I4) | Low | Consistency; one label per state | Small | "**Persistent"/"Fresh"** everywhere. | — |
| 30 | **Filter labels not parallel** — "Proxy Status" vs bare "Browser". | microcopy | 3/6 (I2 I3 I4) | Low | Consistency; ambiguity | Small | "**Browser Status**" (or shorten both to "Proxy"/"Browser"). | — |
| 31 | **Workspace export preset names are product-internal** ("Share-safe"/"Whole setup"/"Proxies only"). | microcopy | 1/6 (I5) | Medium | Ambiguous/vague; trust-critical | Small | Outcome-first: "URLs & layout only" / "Workspace with proxy endpoints" / "Proxy endpoints only"; keep "No passwords included". | 🔸 ⚔️ |
| 32 | **"Expand to fill (solo)"** — "(solo)" is mixing-desk jargon. | microcopy | 2/6 (I3 I4) | Low | Internal term | Small | Drop the parenthetical: **"Expand to fill"/"Exit expanded view"**. | — |
| 33 | **"Cell viewport…"/"Cell zoom…"** redundantly prefix "Cell" inside a cell's own menu. | microcopy | 1/6 (I2) | Low | Redundant label | Small | **"Viewport…"/"Zoom…"**. | 🔸 |
| 34 | **"Toggle Fullscreen"** — dev phrasing + "Full screen" spelling drift. | microcopy | 1/6 (I1) | Low | Developer voice; consistency | Small | **"Full screen"** (or stateful Enter/Exit); standardize spelling. | 🔸 |
| 35 | **View toggle voice inconsistent** (nouns vs imperative "Throttle…"). | microcopy | 1/6 (I1) | Low | Inconsistent voice | Small | State-style for all (resolved once Throttle moves out — #2). | 🔸 |
| 36 | **"Mute all" has two simultaneous homes** (toolbar cluster + Advanced toolbar). | placement | 1/6 (I6) | Low | One-concept-one-home | Low | Pick one home for the global mute; per-cell mute stays. | 🔸 |
| 37 | **Help copy refers to "Quick Launch"/"Config"** while the UI says "Launch"/"Advanced". | microcopy | 1/6 (I5) | Low | Consistency & standards | Small | Align help text to the shipped labels. | 🔸 |
| 38 | **"Quit" on a Windows build** — Windows convention is "Exit". | microcopy | 1/6 (I6) | Low | Consistency / Jakob's Law | Small | **"Exit"** on Windows. | 🔸 |
| 39 | **StarterDialog title "Welcome to Panoptly" reused** when re-summoned via "New session…". | microcopy | 1/6 (I6) | Low | Wrong context for returning user | Small | Title by entry point: "Welcome…" on first run, "**Start a new workspace**" when re-summoned. | 🔸 |

---

## Flags for review

### Severity disagreements (⚠️) — reconcile
- **#2 Throttle under View** — I1 Medium, five others High. **Call:** High (the brief's worked example; a perf control in a presentation menu is a clear conceptual-model miss).
- **#4 Grid menu** — High (I3, I5) to Low-Med (I2). **Call:** Medium — real placement defect, but the actions are duplicated on the toolbar so the menu is the weakest home.
- **#5 / #6 / #7** — High↔Medium spreads, all facets of the Session→Workspace rename + Export collision. **Call:** treat the rename as a single High-priority cleanup; the individual labels are Medium once the model is fixed.
- **#10 proxy-dead language** — I5 High, I6 Low. **Call:** Medium (jargon + a genuine object-misnaming, but recoverable states aren't truly "dead").
- **#16 / #17 / #22** — Medium↔Low/High spreads noted inline; lean Medium.

### Contested (⚔️) — raised by some, culled by others
- **#16 "Launch / Navigate All" slash** — **I1 and I2 explicitly culled** it as an *honest dual-behavior* label (it genuinely launches dormant cells and navigates live ones — not synonyms), unlike the Mirror/Co-pilot slash. I4/I5/I6 want it simplified to "Launch all". **Recommendation:** acceptable to keep, but "Launch all" + a clarifying tooltip is cleaner; not a true synonym defect.
- **#31 export preset names** — I5 wants outcome-first relabels, but **I3 and I4 explicitly praised** "Share-safe/Whole setup/Proxies only" as clear, human, model copy. Net: 1 change / 2 keep. **Recommendation:** the existing names are defensible; at most add the outcome subtitle I5 proposes rather than renaming.
- Several "duplication" candidates (Verify-All/Reload-All in menu *and* toolbar; Settings reachable via gear + Edit + Ctrl+,; ProxyPoolBar reused in two popovers) were **uniformly culled** across passes as conventional menu/toolbar mirroring — not one-home violations. Not ranked.

### Lone-wolf findings (🔸) — one pass only
#9 Settings IA scatter *(High — notable lone wolf, worth a look)* · #19 "Remount" · #20 "Advanced" label · #21 emulation scope · #23 "IP Echo URL" · #24 creds-button outcomes · #25 LEADER/Lead · #31 preset names · #33 "Cell viewport…" · #34 "Toggle Fullscreen" · #35 toggle voice · #36 "Mute all" two homes · #37 Help copy · #38 "Quit"/"Exit" · #39 StarterDialog title reuse.

---

## Proposed-name trademark / brand-collision scan

> **Knowledge-based check for obvious brand/product collisions — not legal trademark clearance.**
> It flags *proposed replacement* wording that a reasonable person would recognize as someone else's
> product, feature, or coined name. Existing labels merely being criticized are out of scope. Generic
> descriptive UI terms (Export, Save, Workspace, Pool, Mirror, Throttle, Verify, Profile, Layout,
> Performance, Viewport, Zoom, Leader, etc.) are **not** collisions and are not flagged. A clean
> result here is not clearance. *(Consistent with [ia-microcopy-trademark-check.md](ia-microcopy-trademark-check.md).)*

### Flagged

| Proposed term | Conflicts with | Source pass | Clean generic alternative |
|---|---|---|---|
| **"Keychain"** (`Save to keychain` / `Save passwords to keychain`, + "Stored in your OS keychain…") — finding **#24** | **Apple Keychain / iCloud Keychain** — Apple's named credential-store feature. Also *factually wrong on Windows*, whose store is **Credential Manager**. | I5 (Codex) | "**Save to the system credential store**" / "Save passwords to your OS credential store". If platform-specific: "Saved with Windows Credential Manager." Avoid naming any one vendor's vault. |

### Noted but out of scope
- **"Co-pilot"/"Copilot"** (≈ Microsoft Copilot / GitHub Copilot) collides with the **existing**
  "Mirror / Co-pilot mode" label, but **every pass that touches it proposes *removing* "Co-pilot"**
  in favor of the generic **"Mirror mode"** (finding #12). It's a label being retired, not a proposed
  replacement — so it's outside this scan's scope, and the recommended direction eliminates the clash.
  **Do not** keep or re-adopt "Co-pilot" (one pass floated keeping it "if it tests better" — it
  shouldn't, on brand-collision grounds).

### Everything else: clear
All other proposed replacements are generic descriptive UI vocabulary with no distinctive-brand
collision: Export data / Export results / Share workspace / Export proxies; New workspace / Start
over / Restore last workspace; Privacy & performance; Cells / Actions / Layout menu; Cell address
bars / Per-cell toolbars; Browser status; Mirror mode; Saved sets / Saved proxy lists; Exit / Full
screen; Relaunch cells with failed proxies; Persistent / Fresh / Temporary; Per-cell setup / Setup
table; Viewport / Browser location; Exit IP & location; Proxy verification URL / Exit IP check URL;
Make leader / Take lead; Load pool / Save proxy pool / Import proxies; Discard / Remove / Delete
saved session; Viewport… / Zoom…; "URLs and layout only" / "Proxy endpoints only." None reads as a
coined or trademarked product name.
