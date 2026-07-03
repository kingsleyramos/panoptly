/**
 * Workspace serialization — turn the current in-memory grid + cells into a
 * SessionFile (the save/export/auto-snapshot shape).
 *
 *   proxyWithPassword — embed a proxy's cleartext `user:pass@host:port` raw (internal)
 *   buildSessionFile  — full v2 snapshot (Save / Save As / Export / auto-restore / WORKSPACE_SNAPSHOT)
 *
 * DLG-08: passwords are embedded by default (the workspace file is their at-rest
 * home); Export opts out to redact. Read-only over the cell maps + per-slot state
 * — no mainWindow / pushGridState, so no injection. The restore side
 * (restoreSessionFile) stays in index.ts: it tears down + relaunches native views.
 */

import {redactProxy, redactProxyLine} from '../shared/proxyCreds';
import {resolveProxyCreds} from './proxyCredCache';
import {listPresets} from './launchPresets';
import {activeCells, parkedCells} from './cellRegistry';
import {labelBySlot, defaultLabelBySlot} from './cellLifecycle';
import {cellOverrides, cellLocationOverride, emulationMode} from './cellEmulation';
import {columnWeights, rowWeights, gap, latestUiState} from './gridState';
import {getSettings} from './settingsStore';
import {tier1Settings} from '../shared/workspaceExport';
import type {SessionFile, CellState, ProxyConfig} from '../shared/types';

// A proxy serialized WITH its password so the file opens elsewhere with no
// re-entry — the raw line carries `user:pass@host:port`. This is the DEFAULT now
// (DLG-08): the workspace file is the at-rest home for proxy passwords.
// SECURITY: writes the secret in cleartext — a workspace file is credential-bearing.
function proxyWithPassword(proxy: ProxyConfig | undefined): ProxyConfig | undefined {
    if (!proxy) return proxy;
    const p: ProxyConfig = {...proxy};
    resolveProxyCreds(p); // fill p.password from the session cache if redacted (mutates p)
    if (!p.username) return p; // credential-less proxy — nothing to embed
    const scheme = p.scheme ? `${p.scheme}://` : '';
    const auth = `${p.username}${p.password ? ':' + p.password : ''}@`;
    return {...p, raw: `${scheme}${auth}${p.host}:${p.port}`};
}

/**
 * Snapshot the current ACTIVE grid (slot order) into the three launch-preset
 * columns (labels · URLs · proxies), one line per cell. Proxy lines carry their
 * password (embedded from the session cred cache like buildSessionFile), so a
 * preset saved from the grid re-launches with working proxies. Parked cells are
 * skipped (a preset captures the live arrangement). Used by "Save current grid as
 * preset" in the workspace rail (NAV-01).
 */
export function currentGridPresetColumns(): { labels: string; urls: string; proxies: string } {
    const cells = Array.from(activeCells.values()).sort((a, b) => a.slotIndex - b.slotIndex);
    const labels: string[] = [];
    const urls: string[] = [];
    const proxies: string[] = [];
    for (const c of cells) {
        labels.push(labelBySlot.get(c.slotIndex) ?? defaultLabelBySlot.get(c.slotIndex) ?? '');
        urls.push(c.view.webContents.getURL() || '');
        proxies.push(proxyWithPassword(c.proxy)?.raw ?? '');
    }
    return {labels: labels.join('\n'), urls: urls.join('\n'), proxies: proxies.join('\n')};
}

// Serialize the current grid + cells into a SessionFile. Shared by file-based
// Save (saveSession) and the in-app named workspaces.
export function buildSessionFile(opts?: {includePasswords?: boolean}): SessionFile {
    // DLG-08: passwords are EMBEDDED by default (Save / Save As / named / auto-
    // restore) so a moved workspace stays intact. The Export flow opts OUT
    // (`includePasswords: false`) to produce a share-safe, redacted file.
    const serializeProxy = opts?.includePasswords === false ? redactProxy : proxyWithPassword;
    const cells: SessionFile['cells'] = [
        ...Array.from(activeCells.values()).map((c) => ({
            id: `cell-${c.slotIndex}`,
            slotIndex: c.slotIndex,
            state: 'live' as CellState,
            partition: c.partition,
            persistent: c.persistent,
            proxy: serializeProxy(c.proxy),
            url: c.view.webContents.getURL() || undefined,
            // Per-cell display name (inline rename + frozen position default) so the
            // grid/table names survive save/restore.
            label: labelBySlot.get(c.slotIndex),
            defaultName: defaultLabelBySlot.get(c.slotIndex),
            muted: c.muted || undefined,
            override: cellOverrides.get(c.slotIndex),
            locationOverride: cellLocationOverride.get(c.slotIndex), // M-13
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
            locationOverride: cellLocationOverride.get(p.originalSlotIndex), // M-13
        })),
    ];
    // Launch presets travel with the workspace (NAV-01). Their proxy lines carry
    // passwords like cell proxies; the Export-strip redacts each line.
    const stripPw = opts?.includePasswords === false;
    const presets = listPresets().map((p) => ({
        ...p,
        proxies: stripPw ? p.proxies.split('\n').map(redactProxyLine).join('\n') : p.proxies,
    }));
    return {
        version: 2,
        layout: {columnWeights, rowWeights, gap},
        mobileEmulation: emulationMode === 'mobile',
        // The view/table chrome state, so opening this file reproduces the layout.
        ui: latestUiState,
        // Tier-1 (behavioral) settings travel; machine-resource settings stay local.
        settings: tier1Settings(getSettings()),
        cells,
        presets,
    };
}

