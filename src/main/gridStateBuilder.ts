/**
 * Grid-state serialization: snapshot the live/parked/placeholder cells into the
 * GridStatePayload the renderer reads, and push it (plus keep the mirror leader
 * valid as cells change).
 *
 * Moved here from index.ts:
 *   buildGridState — pure read of the cell maps → GridStatePayload
 *   pushGridState  — safeSend the payload + reconcileMirrorLeader
 *
 * No injection needed: every dependency is importable. cellLifecycle keeps its
 * own injected pushGridState (registerCellLifecyclePushGridState) rather than importing
 * from here, so this module can read its label maps without a circular import.
 */

import {IPC} from '../shared/ipc';
import {activeCells, parkedCells, placeholderCells} from './cellRegistry';
import type {ParkedCell} from './cellRegistry';
import {cellOrder} from './gridLayout';
import {labelBySlot, frozenDefaultName, crashRetries} from './cellLifecycle';
import {redactProxy} from '../shared/proxyCreds';
import {cellOverrides, cellIdentityOverride, effectiveIdentityInfo} from './cellEmulation';
import {gridRows, gridCols, gap} from './gridState';
import {safeSend} from './rendererPush';
import {reconcileMirrorLeader} from './mirror';
import type {GridStatePayload, CellInfo} from '../shared/types';

/** The per-cell identity fields for a live cell's CellInfo (M-13). */
function identityFields(slotIndex: number): Pick<CellInfo,
    'identityOverride' | 'effectiveIdentity' | 'effectiveIdentityLabel' | 'geoCountry'> {
    const info = effectiveIdentityInfo(slotIndex);
    return {
        identityOverride: cellIdentityOverride.get(slotIndex),
        effectiveIdentity: info.resolved,
        effectiveIdentityLabel: info.label,
        geoCountry: info.geoCountry ?? undefined,
    };
}

export function buildGridState(): GridStatePayload {
    const cells: CellInfo[] = [];
    // Parked cells hold their original slot (keep-in-place); index them by slot so
    // the display-order loop can emit a 'parked' tile where a live one used to be.
    const parkedBySlot = new Map<number, ParkedCell>();
    for (const pk of parkedCells.values()) parkedBySlot.set(pk.originalSlotIndex, pk);
    // Emit only the cells that exist, packed in display order (no gap entries) —
    // the renderer lays them out contiguously and pads the tail with EMPTY pads.
    for (const i of cellOrder()) {
        const a = activeCells.get(i);
        const p = a ? undefined : placeholderCells.get(i);
        const pk = a || p ? undefined : parkedBySlot.get(i);
        // 1-based display position — matches the table # and seeds the frozen default name.
        const pos = cells.length + 1;
        const proxyLabel = a ? a.proxy?.label : p ? (p.label ?? p.proxy?.label) : pk ? pk.proxy?.label : undefined;
        cells.push({
            slotIndex: i,
            state: a ? 'live' : p ? 'placeholder' : pk ? 'parked' : 'empty',
            status: a?.status ?? 'idle',
            // Real name: inline rename > proxy label. The frozen default (defaultName)
            // is the number-mode fallback, kept separate so 'dash' mode can show '–'.
            label: labelBySlot.get(i) ?? proxyLabel,
            defaultName: frozenDefaultName(i, pos),
            // The renderer never receives the password/cred-bearing raw; it gets
            // host:port (+ username/label) and round-trips that, while main keeps
            // the secret in the keychain.
            proxy: redactProxy(a?.proxy ?? p?.proxy ?? pk?.proxy),
            // A placeholder's configured URL, or a parked cell's last-loaded URL
            // (live cells report theirs via nav-state).
            url: p?.url ?? pk?.lastUrl,
            muted: a?.muted ?? false,
            persistent: a?.persistent ?? pk?.persistent ?? false,
            loadError: a?.loadError,
            crashAttempt: a?.status === 'crashed' ? (crashRetries.get(i) ?? 0) : undefined,
            override: a ? cellOverrides.get(i) : undefined,
            // M-13: per-cell identity override + the resolved identity actually applied.
            ...(a ? identityFields(i) : {}),
            // Why a parked cell was set aside — drives the in-grid parked card.
            parkReason: pk?.reason,
            // The specific governor condition (cap / breached threshold), if any.
            parkDetail: pk?.detail,
            // Parked cell's partition — the parked card's Activate/Delete target it.
            partition: pk?.partition,
        });
    }
    return {rows: gridRows, cols: gridCols, gap, cells};
}

export function pushGridState(): void {
    safeSend(IPC.GRID_STATE_UPDATE, buildGridState());
    reconcileMirrorLeader(); // keep the mirror leader valid as cells change
}
