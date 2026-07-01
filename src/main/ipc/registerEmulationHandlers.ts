/**
 * IPC handler registration for emulation mode, viewport, and location.
 *
 * Moved here from index.ts:
 *   SET_EMULATION_MODE, SET_VIEWPORT_WIDTH, SET_LOCATION
 *   SET_CELL_OVERRIDE, SET_CELL_LOCATION
 *
 * SET_CELL_OVERRIDE and SET_CELL_LOCATION call pushGridState (still in
 * index.ts).  Injected via registerEmulationPushGridState.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {
    emulationMode, viewportWidth, globalIdentity,
    setEmulationMode, setViewportWidth, setGlobalIdentity,
    cellOverrides, cellIdentityOverride,
    effectiveDevice, emulationUserAgent,
    syncCellEmulation, applyEmulationToAll, applyCellIdentity,
} from '../cellEmulation';
import {activeCells} from '../cellRegistry';
import {soloedSlot} from '../gridState';
import {getSoloViewBounds, getCellViewBounds} from '../gridLayout';
import {safeSend} from '../rendererPush';
import {sanitizeIdentityConfig, isIdentityEmpty} from '../../shared/locations';
import {searchCitiesHybrid} from '../citySearch';
import {getSettings} from '../settingsStore';
import {clampViewportWidth} from '../../shared/emulation';
import type {
    SetEmulationModeArgs, EmulationModeStatePayload,
    SetViewportWidthArgs, ViewportStatePayload,
    SetIdentityArgs, IdentityStatePayload,
    CellSetIdentityArgs, SearchCitiesArgs, CityHit,
    CellOverridePatch,
} from '../../shared/types';

// ── Dependency injection ──────────────────────────────────────────────────

let _pushGridState: () => void = () => {};

/** Register the pushGridState callback (still in index.ts).
 *  Call before registerEmulationHandlers: `registerEmulationPushGridState(() => pushGridState())`. */
export function registerEmulationPushGridState(fn: () => void): void {
    _pushGridState = fn;
}

// ── Handler registration ──────────────────────────────────────────────────

export function registerEmulationHandlers(): void {
    ipcMain.handle(
        IPC.SET_EMULATION_MODE,
        (_e, args: SetEmulationModeArgs): void => {
            setEmulationMode(args.mode);
            applyEmulationToAll();
            safeSend(IPC.EMULATION_MODE_STATE, {
                mode: emulationMode,
            } as EmulationModeStatePayload);
        },
    );

    ipcMain.handle(
        IPC.SET_VIEWPORT_WIDTH,
        (_e, args: SetViewportWidthArgs): void => {
            setViewportWidth(clampViewportWidth(args.width));
            applyEmulationToAll();
            safeSend(IPC.VIEWPORT_STATE, {
                width: viewportWidth,
            } as ViewportStatePayload);
        },
    );

    ipcMain.handle(IPC.SET_LOCATION, (_e, args: SetIdentityArgs): void => {
        // Sanitize untrusted renderer input before it can reach CDP.
        setGlobalIdentity(sanitizeIdentityConfig(args?.identity));
        // Engine overrides apply to live cells immediately; Accept-Language takes
        // effect on each cell's next request/reload (the header handler reads it live).
        for (const cell of activeCells.values()) {
            void applyCellIdentity(cell.view.webContents, cell.slotIndex);
        }
        safeSend(IPC.LOCATION_STATE, {
            identity: globalIdentity,
        } as IdentityStatePayload);
    });

    ipcMain.handle(IPC.SET_CELL_OVERRIDE, (_e, a: CellOverridePatch): void => {
        const cur = cellOverrides.get(a.slotIndex) ?? {};
        if ('viewportWidth' in a) {
            if (a.viewportWidth === null) delete cur.viewportWidth;
            else if (a.viewportWidth !== undefined)
                cur.viewportWidth = clampViewportWidth(a.viewportWidth); // 0 stays 0 (force auto)
        }
        if (a.zoomFactor !== undefined) {
            if (a.zoomFactor === 1) delete cur.zoomFactor; // 1 = reset to default
            else cur.zoomFactor = Math.max(0.25, Math.min(a.zoomFactor, 5));
        }
        if ('device' in a) {
            if (a.device === null || a.device === undefined) delete cur.device; // inherit global
            else cur.device = a.device;
        }
        if (cur.viewportWidth === undefined && cur.zoomFactor === undefined && cur.device === undefined)
            cellOverrides.delete(a.slotIndex);
        else cellOverrides.set(a.slotIndex, cur);

        const cell = activeCells.get(a.slotIndex);
        if (cell && !cell.view.webContents.isDestroyed()) {
            // A device change also flips the UA (takes effect on the cell's next request).
            if ('device' in a)
                cell.view.webContents.setUserAgent(emulationUserAgent(effectiveDevice(a.slotIndex)));
            const b =
                soloedSlot === a.slotIndex ? getSoloViewBounds() : getCellViewBounds(a.slotIndex);
            syncCellEmulation(cell.view.webContents, b, a.slotIndex);
        }
        _pushGridState(); // reflect the override's ◆ marker in the inspector
    });

    // M-13: set (or clear) a cell's per-cell identity override. null / empty ⇒ reset to
    // inherit the global default (else AUTO-match its proxy).
    ipcMain.handle(IPC.SET_CELL_IDENTITY, (_e, a: CellSetIdentityArgs): void => {
        const clean = a.identity ? sanitizeIdentityConfig(a.identity) : null;
        if (clean && !isIdentityEmpty(clean)) cellIdentityOverride.set(a.slotIndex, clean);
        else cellIdentityOverride.delete(a.slotIndex);
        const cell = activeCells.get(a.slotIndex);
        if (cell && !cell.view.webContents.isDestroyed()) applyCellIdentity(cell.view.webContents, a.slotIndex);
        _pushGridState();
    });

    // Worldwide city search for the Location picker: offline dataset by default,
    // augmented by the opt-in geocoder when enabled in Settings.
    ipcMain.handle(IPC.SEARCH_CITIES, async (_e, a: SearchCitiesArgs): Promise<CityHit[]> => {
        const s = getSettings();
        const limit = Math.min(Math.max(1, a?.limit ?? 20), 50);
        return searchCitiesHybrid(String(a?.query ?? ''), limit, {
            enabled: s.cityGeocoderEnabled,
            url: s.cityGeocoderUrl,
        });
    });
}
