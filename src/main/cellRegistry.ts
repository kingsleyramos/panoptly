/**
 * Per-slot registries: the live-cell, parked-cell, and placeholder maps; the
 * slot-generation concurrency tokens; and credential lookup tables.
 *
 * This module holds ONLY the shared mutable data structures and the helpers
 * that are scoped solely to them (read/bump/lookup). All lifecycle logic
 * (create/close/park/remount) lives in index.ts and imports from here.
 */

import type {WebContentsView} from 'electron';
import type {CellStatusUpdatePayload, ProxyConfig, ParkReason} from '../shared/types';

export interface ActiveCell {
    view: WebContentsView;
    partition: string;
    persistent: boolean;
    slotIndex: number;
    status: CellStatusUpdatePayload['status'];
    proxy?: ProxyConfig;
    muted: boolean; // current audio mute state — persisted per cell
    // Last main-frame navigation failure (did-fail-load), cleared on the next
    // successful load. Surfaced per-cell so the user sees *why* a page didn't load.
    loadError?: {code: number; description: string};
    // HTTP status of the latest top-level navigation's FINAL response, used to
    // flag a page that "loaded" but is actually an error (e.g. a proxy 502/504
    // error page or a server 4xx/5xx). Reset on each new navigation.
    mainFrameStatus?: number;
    // A net-level navigation failure (did-fail-load: DNS/refused/proxy/cert, no HTTP
    // status) just fired. Chromium then commits its own error document, which fires
    // did-finish-load too — without this flag that event would reset the cell to
    // 'live' and wipe the error. Cleared when a fresh navigation starts.
    navFailed?: boolean;
}

export interface ParkedCell {
    partition: string;
    persistent: boolean;
    originalSlotIndex: number;
    lastUrl?: string;
    proxy?: ProxyConfig;
    /** Why this cell was parked (manual vs which governor trigger). */
    reason: ParkReason;
    /** The specific governor condition that triggered an auto-park (cap value /
     *  breached RAM-system threshold). Absent for a manual park. */
    detail?: string;
    /** Restored audio-mute state, applied when the cell (re)mounts. */
    muted?: boolean;
}

/** Configured-but-not-launched cells (no WebContentsView). A no-URL import row
 *  lands here; assigning a URL launches it (then it leaves this map). Kept in a
 *  SEPARATE map from activeCells so every live-cell path (governor, mirror, mute,
 *  solo, persistence) never sees a view-less cell. */
export interface PlaceholderCell {
    slotIndex: number;
    proxyRaw?: string;
    proxy?: ProxyConfig;
    label?: string;
    url?: string;
}

export const activeCells = new Map<number, ActiveCell>();
// Per-slot generation token (concurrency root-cause #1). EVERY operation that
// claims, replaces, or releases a slot bumps it; an async launch/remount captures
// the token at entry and bails after its awaits if the slot was re-claimed or
// released in the meantime — so a close / park / relaunch that races an in-flight
// launch can't be silently overwritten by the stale launch resuming on a doomed
// cell (CONC-1/CONC-2/M-10), and a relaunched slot can't be painted with the old
// proxy's verify result (CONC-4). See claimSlot / slotSuperseded.
export const slotGeneration = new Map<number, number>();
/** Slots whose native body is hidden so a designed DOM error state covers it. */
export const errorHiddenSlots = new Set<number>();
export const parkedCells = new Map<string, ParkedCell>();
export const placeholderCells = new Map<number, PlaceholderCell>();
export const sessionCredentials = new Map<
    string,
    {username: string; password: string}
>();
// Proxy auth keyed by `host:port`. Unlike sessionCredentials (keyed by session
// partition), this lets the `login` handler answer an auth challenge from
// `session.fetch` too — those challenges arrive with a null `webContents`, so we
// can't recover the session, but `authInfo` always gives us the proxy host:port.
export const proxyAuth = new Map<string, {username: string; password: string}>();

/** Register a cell/test proxy's credentials for both lookup paths. */
export function rememberProxyCreds(partition: string, proxy?: ProxyConfig): void {
    if (!proxy?.username || !proxy?.password) return;
    const creds = {username: proxy.username, password: proxy.password};
    sessionCredentials.set(partition, creds);
    proxyAuth.set(`${proxy.host}:${proxy.port}`, creds);
}

/** Bump a slot's generation token. Returns the new value. Called by every path
 *  that claims (claimSlot) or releases (close/park/close-all) a slot. */
export function bumpSlotGeneration(slotIndex: number): number {
    const next = (slotGeneration.get(slotIndex) ?? 0) + 1;
    slotGeneration.set(slotIndex, next);
    return next;
}

/** True if the slot was re-claimed or released since `token` was captured — i.e.
 *  an in-flight launch/remount that resumed after an await must abort + unwind. */
export function slotSuperseded(slotIndex: number, token: number): boolean {
    return slotGeneration.get(slotIndex) !== token;
}
