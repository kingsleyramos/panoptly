/**
 * Workspace serialization — turn the current in-memory grid + cells into a
 * SessionFile (the save/export/auto-snapshot shape), and report which proxies are
 * missing a keychain password after a shared-workspace import.
 *
 * Moved here from index.ts:
 *   proxyWithPassword   — re-hydrate a proxy's cleartext raw for include-passwords export (internal)
 *   buildSessionFile    — full v2 snapshot (Save / Save As / Export / auto-restore / WORKSPACE_SNAPSHOT)
 *   collectMissingCreds — proxies usable but missing their password (PROXY_MISSING_CREDS)
 *
 * Read-only over the cell maps + per-slot state — no mainWindow / pushGridState,
 * so no injection. The restore side (restoreSessionFile) stays in index.ts: it
 * tears down + relaunches native views, which needs mainWindow.
 */

import {redactProxy, proxyNeedsCred} from '../shared/proxyCreds';
import {resolveProxyCreds} from './credStore';
import {activeCells, parkedCells} from './cellRegistry';
import {labelBySlot, defaultLabelBySlot} from './cellLifecycle';
import {cellOverrides, cellIdentityOverride, emulationMode} from './cellEmulation';
import {columnWeights, rowWeights, gap, latestUiState} from './gridState';
import {getSettings} from './settingsStore';
import {tier1Settings} from '../shared/workspaceExport';
import type {SessionFile, CellState, ProxyConfig, ProxyCredNeed} from '../shared/types';

// A proxy serialized WITH its password (re-hydrated from the keychain) for the
// "include passwords" export option — the raw line carries `user:pass@host:port` so
// the file opens elsewhere with no re-entry. SECURITY: writes the secret in cleartext.
function proxyWithPassword(proxy: ProxyConfig | undefined): ProxyConfig | undefined {
    if (!proxy) return proxy;
    const p: ProxyConfig = {...proxy};
    resolveProxyCreds(p); // fill p.password from the keychain (mutates p)
    if (!p.username) return p; // credential-less proxy — nothing to embed
    const scheme = p.scheme ? `${p.scheme}://` : '';
    const auth = `${p.username}${p.password ? ':' + p.password : ''}@`;
    return {...p, raw: `${scheme}${auth}${p.host}:${p.port}`};
}

// Serialize the current grid + cells into a SessionFile. Shared by file-based
// Save (saveSession) and the in-app named workspaces.
export function buildSessionFile(opts?: {includePasswords?: boolean}): SessionFile {
    // Passwords are stripped (keychain-only) by default; the export-with-selection
    // path opts in. serialize() picks the right proxy shape per cell.
    const serializeProxy = opts?.includePasswords ? proxyWithPassword : redactProxy;
    const cells: SessionFile['cells'] = [
        ...Array.from(activeCells.values()).map((c) => ({
            id: `cell-${c.slotIndex}`,
            slotIndex: c.slotIndex,
            state: 'live' as CellState,
            partition: c.partition,
            persistent: c.persistent,
            // Never write the password/cred-bearing raw to disk; the secret lives
            // in the OS keychain, re-hydrated by host:port:user on restore.
            proxy: serializeProxy(c.proxy),
            url: c.view.webContents.getURL() || undefined,
            // Per-cell display name (inline rename + frozen position default) so the
            // grid/table names survive save/restore.
            label: labelBySlot.get(c.slotIndex),
            defaultName: defaultLabelBySlot.get(c.slotIndex),
            muted: c.muted || undefined,
            override: cellOverrides.get(c.slotIndex),
            identityOverride: cellIdentityOverride.get(c.slotIndex), // M-13
        })),
        ...Array.from(parkedCells.values()).map((p) => ({
            id: `cell-${p.originalSlotIndex}`,
            slotIndex: p.originalSlotIndex,
            state: 'parked' as CellState,
            partition: p.partition,
            persistent: p.persistent,
            proxy: serializeProxy(p.proxy),
            url: p.lastUrl,
            // Persist WHY it was parked so a manually-parked cell comes back parked
            // (with its reason); live cells carry no reason and reopen live.
            parkReason: p.reason,
            parkDetail: p.detail,
            label: labelBySlot.get(p.originalSlotIndex),
            defaultName: defaultLabelBySlot.get(p.originalSlotIndex),
            override: cellOverrides.get(p.originalSlotIndex),
            identityOverride: cellIdentityOverride.get(p.originalSlotIndex), // M-13
        })),
    ];
    return {
        version: 3,
        layout: {columnWeights, rowWeights, gap},
        mobileEmulation: emulationMode === 'mobile',
        // The view/table chrome state, so opening this file reproduces the layout.
        ui: latestUiState,
        // Tier-1 (behavioral) settings travel; machine-resource settings stay local.
        settings: tier1Settings(getSettings()),
        cells,
    };
}

/** Live/parked proxies usable but missing their password (shared-workspace import). */
export function collectMissingCreds(): ProxyCredNeed[] {
    const seen = new Set<string>();
    const out: ProxyCredNeed[] = [];
    const consider = (proxy?: ProxyConfig): void => {
        if (!proxyNeedsCred(proxy) || !proxy?.username) return;
        const key = `${proxy.host}:${proxy.port}:${proxy.username}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({host: proxy.host, port: proxy.port, username: proxy.username});
    };
    for (const c of activeCells.values()) consider(c.proxy);
    for (const p of parkedCells.values()) consider(p.proxy);
    return out;
}
