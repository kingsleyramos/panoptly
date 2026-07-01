/**
 * Per-cell session/webContents hardening + reload — the security posture applied
 * to a live cell, driven by the LIVE settings (so a toggle re-applies without a
 * relaunch), plus the per-cell reload helper that shares the same session surface.
 *
 * Moved here from index.ts:
 *   applyWebRtcPolicy            — WebRTC IP-handling policy (H-3/H-5)
 *   applySessionHardening        — WebRTC + image/media block + Accept-Language +
 *                                  client-hint alignment + permission deny-list
 *   reapplyProxyRulesToLiveCells — H-5 live re-apply of the fail-closed setting
 *   reapplyWebRtcPolicyToLiveCells — H-5 live re-apply of the WebRTC guard
 *   maybeClearCookies            — opt-in cookie-free launch
 *   reloadOneCell                — per-mode reload (CONC-7 destroyed-wc guard)
 *
 * None of these touch index.ts-private state (no mainWindow / pushGridState /
 * claimSlot), so they move with no injection. launchCell / remountCell and the
 * reload + settings IPC handlers in index.ts import them from here.
 */

import type {WebContents, Session} from 'electron';
import {getSettings} from './settingsStore';
import {log} from './log';
import {activeCells} from './cellRegistry';
import type {ActiveCell} from './cellRegistry';
import {effectiveIdentity, emulationMode} from './cellEmulation';
import {alignClientHintHeaders} from '../shared/uaHints';
import {proxyRulesFor} from '../shared/proxyRules';
import {DENIED_CELL_PERMISSIONS} from '../shared/constants';
import type {ReloadMode} from '../shared/types';

/** Apply (or clear) the WebRTC IP-handling policy on one cell per the live
 *  disableWebRtc setting. One place so launch hardening and the H-5 live-re-apply
 *  stay consistent. 'default' is Chromium's normal policy (the off state).
 *  H-3: the failure is logged, not silently swallowed — a build where the policy
 *  can't be set leaves the cell less protected and the operator should know. */
export function applyWebRtcPolicy(wc: WebContents): void {
    if (wc.isDestroyed()) return;
    try {
        wc.setWebRTCIPHandlingPolicy(getSettings().disableWebRtc ? 'disable_non_proxied_udp' : 'default');
    } catch (err) {
        log.warn('cell.webrtc', 'setWebRTCIPHandlingPolicy failed — WebRTC guard not applied', { err: String(err) });
    }
}

/**
 * Per-launch session/webContents hardening driven by settings: stop WebRTC from
 * leaking the real IP around the proxy, and optionally block image/media for
 * speed. The block check is live (per request) so the toggle takes effect on the
 * next request without a relaunch.
 */
export function applySessionHardening(ses: Session, wc: WebContents, slotIndex: number): void {
    applyWebRtcPolicy(wc);
    ses.webRequest.onBeforeRequest((details, cb) => {
        const block =
            getSettings().blockImages &&
            (details.resourceType === 'image' || details.resourceType === 'media');
        cb({cancel: block});
    });
    // Send a locale-matched Accept-Language driven by the LANGUAGE axis of the cell's
    // effective identity. Reads live at request time, so it tracks runtime changes for
    // every new request (already-loaded pages pick it up on their next reload).
    ses.webRequest.onBeforeSendHeaders((details, cb) => {
        const id = effectiveIdentity(slotIndex); // per-cell axes > global > auto-from-proxy
        const headers = details.requestHeaders;
        if (id.locale) {
            const primary = id.locale.split('-')[0];
            headers['Accept-Language'] = `${id.locale},${primary};q=0.9`;
        }
        // M-3: keep the Sec-CH-UA* client-hint headers from contradicting the emulated
        // UA (uses the global emulation mode, like Accept-Language uses the global
        // location; a per-cell device override is the noted edge).
        alignClientHintHeaders(headers, emulationMode);
        cb({requestHeaders: headers});
    });
    // Untrusted cell pages don't get to silently use Electron's permissive defaults —
    // deny the sensitive permission set both on request and on check. Geolocation is
    // the exception: it's granted iff the cell's effective posture ≠ 'block' (so the
    // engine geolocation override can surface). Read live so a runtime posture change
    // takes effect on the cell's next permission check without a relaunch.
    const geoAllowed = (): boolean => effectiveIdentity(slotIndex).geoPosture !== 'block';
    const decide = (permission: string): boolean =>
        permission === 'geolocation' ? geoAllowed() : !DENIED_CELL_PERMISSIONS.has(permission);
    ses.setPermissionRequestHandler((_wc: WebContents | null, permission: string, cb: (granted: boolean) => void) => {
        cb(decide(permission));
    });
    ses.setPermissionCheckHandler((_wc: WebContents | null, permission: string) => decide(permission));
}

/** H-5: re-apply each live cell's proxy rules with the CURRENT proxyFallbackDirect
 *  setting. proxyRulesFor compiles `,direct` into the rule string at setProxy time,
 *  so flipping the DANGER direct-fallback toggle OFF (to "go fail-closed") must
 *  re-issue setProxy on already-live cells — otherwise they keep egressing direct on
 *  proxy failure until relaunched. Only valid-proxy cells are affected (a no-proxy
 *  cell stays direct; an invalid-but-specified cell is already fail-closed and the
 *  setting doesn't change that). Parked cells re-apply their proxy on remount (C-1). */
export async function reapplyProxyRulesToLiveCells(): Promise<void> {
    const fallback = getSettings().proxyFallbackDirect;
    await Promise.all(
        Array.from(activeCells.values()).map((cell) => {
            const wc = cell.view.webContents;
            if (wc.isDestroyed() || !cell.proxy?.valid) return Promise.resolve();
            return wc.session.setProxy({proxyRules: proxyRulesFor(cell.proxy, fallback)}).catch(() => {});
        }),
    );
}

/** H-5: re-apply the WebRTC policy to every live cell so the disableWebRtc toggle
 *  changes already-running cells, not just future launches. */
export function reapplyWebRtcPolicyToLiveCells(): void {
    for (const cell of activeCells.values()) applyWebRtcPolicy(cell.view.webContents);
}

/** Optionally start a launch cookie-free (privacy default; opt-in). */
export async function maybeClearCookies(ses: Session): Promise<void> {
    if (getSettings().clearCookiesOnLaunch) {
        try {
            await ses.clearStorageData({storages: ['cookies']});
        } catch {
            /* best-effort */
        }
    }
}

/** Reload one cell per `mode` (CONC-7). The clear-then-reload modes await a storage
 *  clear; a CELL_CLOSE during that await can destroy the wc, so re-check the slot
 *  still holds THIS cell and the wc is alive before reloading, and wrap the whole
 *  thing in try/catch (the rest of the file guards these; the reload paths didn't). */
export async function reloadOneCell(cell: ActiveCell, mode: ReloadMode): Promise<void> {
    const wc = cell.view.webContents;
    const ses = wc.session;
    const slot = cell.slotIndex;
    const stillLive = (): boolean => activeCells.get(slot) === cell && !wc.isDestroyed();
    try {
        switch (mode) {
            case 'normal':
                if (stillLive()) wc.reload();
                break;
            case 'hard':
                if (stillLive()) wc.reloadIgnoringCache();
                break;
            case 'hard-clear-cookies':
                await ses.clearStorageData({storages: ['cookies']});
                if (stillLive()) wc.reloadIgnoringCache();
                break;
            case 'clear-all':
                // Full clear: all storage types + HTTP cache. Matches
                // disposeCellSession's thoroughness so "clear all" isn't weaker
                // than closing and reopening the cell.
                await Promise.all([ses.clearStorageData(), ses.clearCache()]);
                if (stillLive()) wc.reloadIgnoringCache();
                break;
        }
    } catch (err) {
        log.warn('cell.reload', 'reload failed', {slot, mode, err: String(err)});
    }
}
