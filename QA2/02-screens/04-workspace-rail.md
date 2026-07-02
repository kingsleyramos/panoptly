# 02-screens · 04 Left workspace rail

Evidence: [01-empty-grid--dark.png](../screenshots/01-empty-grid--dark.png) (rail visible in all full shots), [31-rail-collapsed--dark.png](../screenshots/31-rail-collapsed--dark.png).

Contents today: header ("Workspace" + collapse) → Workspace section (menu button + "Save current as…") → Proxy pools section (rows + "New pool…"). The rail's *concept* — workspaces and reusable proxy pools at hand — is right. Its two features are respectively duplicated (workspaces, see NAV-02) and broken (pools, see NAV-01). Findings here cover the rail's own content quality.

---

### RAIL-01 · Pools: the headline finding lives in navigation
- **Severity**: Blocker
- **Location**: see [01-navigation.md](../01-navigation.md) **NAV-01**
- **Problem/Recommendation**: "Load pool" writes to an invisible launch box; "New pool…" always errors for a fresh profile. Full analysis and the approved fix under NAV-01 — *decided 2026-07-02 ([Q3](../QUESTIONS.md))*: the section becomes **Launch presets** (named sets of labels + proxies + URLs, stored in the workspace file) that load into / save from the Launch sheet. RAIL-02/03/04/06 below apply unchanged to the preset rows.
- **Effort**: M–L (with the preset scope)

### RAIL-02 · Pool dots borrow status colors and imply meaning that isn't there
- **Severity**: Minor
- **Location**: [ProxyPoolsSection.tsx](../../src/renderer/src/shell/rail/ProxyPoolsSection.tsx) L9–15 (`POOL_COLORS` = live-green, accent, loading-amber, crashed-purple, dead-red, cycled by index)
- **Problem**: Pool rows get a colored dot purely by list position — the 3rd pool is amber, the 5th is the *error red* used everywhere else for dead proxies. In an app whose entire visual language says "dot color = health", a red pool dot reads as "this pool is broken".
- **Recommendation**: Use one neutral dot for all pools (`--faint`), or a stable hash-based hue that explicitly avoids the five status hues. One-line change.
- **Effort**: S

### RAIL-03 · Deleting a pool is instant, hover-only, and unconfirmed
- **Severity**: Minor
- **Location**: [ProxyPoolsSection.tsx](../../src/renderer/src/shell/rail/ProxyPoolsSection.tsx) L65–76; [workspacerail.css](../../src/renderer/src/shell/rail/workspacerail.css) L93–100 (`display:none` until row hover)
- **Problem**: The ✕ appears only on mouse-hover (keyboard users can never reach it — see [06-accessibility.md](../06-accessibility.md) A11Y-05) and deletes a curated proxy list immediately: no confirm, no undo. A slip while loading a pool destroys it.
- **Recommendation**: Keep the hover reveal for mouse, add `:focus-within` visibility for keyboard, and make deletion undoable: `toast("Deleted pool 'X'", { action: { label: 'Undo', onClick: restore } })` — the mute-all toast already demonstrates the Undo pattern.
- **Effort**: S

### RAIL-04 · Saving a workspace name silently overwrites an existing one
- **Severity**: Minor
- **Location**: [WorkspaceSection.tsx](../../src/renderer/src/shell/rail/WorkspaceSection.tsx) L38–47; overwrite semantics per `useWorkspaces.saveAs`
- **Problem**: "Save current as…" with a name that already exists replaces that workspace with no warning (documented behavior: "re-using a name overwrites"). Users managing several client setups can wipe one by typo — and there's no undo.
- **Recommendation**: While typing, if the name matches an existing workspace show an inline hint under the field: "Replaces existing 'US Residential'" (amber, `--status-loading`) and change the button label to "Replace". No dialog needed.
- **Effort**: S

### RAIL-05 · "Workspace" three times in the first 90 pixels
- **Severity**: Polish
- **Location**: [WorkspaceRail.tsx](../../src/renderer/src/shell/rail/WorkspaceRail.tsx) L27 (header "Workspace") + [WorkspaceSection.tsx](../../src/renderer/src/shell/rail/WorkspaceSection.tsx) L55 (button title "Workspace") + its meta line
- **Problem**: Header says WORKSPACE, the button below says Workspace / "N saved". The button doesn't show the *current* workspace's name (the toolbar brand does), so the rail's workspace block is generic labels stacked on generic labels.
- **Recommendation**: Make the section button show the current workspace name (same source as the brand button) with "N saved" as the meta line; keep the rail header as the section's only "Workspace" word. Pairs with NAV-02's list-not-menu change.
- **Effort**: S

### RAIL-06 · No pool contents preview before loading
- **Severity**: Polish
- **Location**: [ProxyPoolsSection.tsx](../../src/renderer/src/shell/rail/ProxyPoolsSection.tsx) L53–78
- **Problem**: A pool row shows name + count only. Choosing between "Client A" (18) and "Client A v2" (17) is blind — you must load one into the sheet to see what's inside, and loading currently does nothing visible (NAV-01).
- **Recommendation**: `title` tooltip listing the first ~6 endpoints ("res-us1.gw.io:7001 … +12 more") — pure attribute, data already at hand. Nice-to-have after NAV-01 lands.
- **Effort**: S
