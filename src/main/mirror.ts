/**
 * Mirror / Co-pilot mode: state, role helpers, and input relaying.
 *
 * One leader cell drives the others. The renderer paints the leader highlight /
 * follower badges / mode banner; nav actions broadcast to every live cell; and
 * the cell agents stream the leader's cursor for a gliding ghost on each
 * follower.
 *
 * Moved here from index.ts:
 *   mirrorMode, mirrorLeaderSlot, lastCellHover (state)
 *   slotForWebContents, defaultLeaderSlot
 *   agentStateFor, sendAgentStateTo, pushMirrorState
 *   reconcileMirrorLeader, setMirrorMode, setMirrorLeader
 *   mirrorBroadcastNav, relayLeaderStream
 *   deliverTrustedClick, deliverTrustedKey
 *
 * IPC handlers (ipcMain.handle / ipcMain.on) remain in index.ts — they wire up
 * at app startup and call the exported functions here.
 */

import type {WebContents} from 'electron';
import {IPC} from '../shared/ipc';
import {activeCells} from './cellRegistry';
import {safeSend} from './rendererPush';
import type {
    MirrorStatePayload,
    MirrorAgentState,
    MirrorNavArgs,
    MirrorClickDeliver,
    MirrorKeyDeliver,
} from '../shared/types';

// ── State ─────────────────────────────────────────────────────────────────

export let mirrorMode = false;
export let mirrorLeaderSlot: number | null = null; // the cell whose input drives the rest
// -1 = uninitialized, null = no cell hovered, n = slot index of hovered cell
export let lastCellHover: number | null = -1;

export function setLastCellHover(v: number | null): void { lastCellHover = v; }

// ── Helpers ───────────────────────────────────────────────────────────────

/** Reverse-lookup the slot index for a cell's webContents (agent IPC sender). */
export function slotForWebContents(wc: WebContents): number | null {
    for (const cell of activeCells.values()) {
        if (cell.view.webContents === wc) return cell.slotIndex;
    }
    return null;
}

/** Pick a sensible leader: the hovered live cell, else the lowest live slot. */
function defaultLeaderSlot(): number | null {
    if (lastCellHover !== null && activeCells.has(lastCellHover)) return lastCellHover;
    const slots = Array.from(activeCells.keys()).sort((a, b) => a - b);
    return slots.length ? slots[0] : null;
}

// ── Agent-state push ──────────────────────────────────────────────────────

/** The role payload for one cell's agent (main owns the leader truth). */
export function agentStateFor(slotIndex: number): MirrorAgentState {
    return {
        enabled: mirrorMode,
        isLeader: mirrorMode && slotIndex === mirrorLeaderSlot,
    };
}

/** Push the current role to one cell's agent (used on dom-ready / READY ping). */
export function sendAgentStateTo(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed()) return;
    wc.send(IPC.MIRROR_AGENT_STATE, agentStateFor(slotIndex));
}

/** Push mode + leader to the renderer (UI) and to every cell agent (role). */
export function pushMirrorState(): void {
    safeSend(IPC.MIRROR_STATE, {
        enabled: mirrorMode,
        leaderSlot: mirrorLeaderSlot,
    } as MirrorStatePayload);
    for (const cell of activeCells.values()) {
        sendAgentStateTo(cell.view.webContents, cell.slotIndex);
    }
}

// ── Mode management ───────────────────────────────────────────────────────

/** Keep the leader valid as cells come and go; exit cleanly if too few remain. */
export function reconcileMirrorLeader(): void {
    if (!mirrorMode) return;
    // Mirroring needs a leader + at least one follower — drop below two live
    // cells and we exit the mode rather than sit in a useless state.
    if (activeCells.size < 2) {
        setMirrorMode(false);
        return;
    }
    if (mirrorLeaderSlot === null || !activeCells.has(mirrorLeaderSlot)) {
        mirrorLeaderSlot = defaultLeaderSlot();
        pushMirrorState();
    }
}

export function setMirrorMode(enabled: boolean): void {
    mirrorMode = enabled;
    mirrorLeaderSlot = enabled ? defaultLeaderSlot() : null;
    pushMirrorState();
}

export function setMirrorLeader(slotIndex: number): void {
    if (!mirrorMode || !activeCells.has(slotIndex)) return;
    mirrorLeaderSlot = slotIndex;
    pushMirrorState();
}

// ── Nav broadcast ─────────────────────────────────────────────────────────

/** Apply a nav action to every live cell (mirror-mode broadcast). */
export function mirrorBroadcastNav(args: MirrorNavArgs): void {
    for (const cell of activeCells.values()) {
        const wc = cell.view.webContents;
        if (wc.isDestroyed()) continue;
        try {
            switch (args.action) {
                case 'back':
                    if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
                    break;
                case 'forward':
                    if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
                    break;
                case 'reload':
                    wc.reload();
                    break;
                case 'load-url':
                    if (args.url) wc.loadURL(args.url).catch(() => {});
                    break;
            }
        } catch {
            /* a cell mid-teardown can throw — skip it */
        }
    }
}

// ── Input relaying ────────────────────────────────────────────────────────

/**
 * Relay an interaction sample from the leader agent to every follower agent on
 * the given channel. Shared by the cursor and scroll streams — same plumbing,
 * different payload: verify the sender is the leader, then fan out to followers.
 */
export function relayLeaderStream(
    sender: WebContents,
    channel: string,
    sample: unknown,
): void {
    if (!mirrorMode || mirrorLeaderSlot === null) return;
    if (slotForWebContents(sender) !== mirrorLeaderSlot) return; // ignore non-leader
    for (const cell of activeCells.values()) {
        if (cell.slotIndex === mirrorLeaderSlot) continue; // don't echo to the leader
        const wc = cell.view.webContents;
        if (wc.isDestroyed()) continue;
        wc.send(channel, sample);
    }
}

/**
 * Deliver a *trusted* click into a follower at its own resolved pixel point.
 * sendInputEvent is a main-only, coordinate-based API whose events carry
 * `isTrusted: true`, so sites that ignore synthetic `.click()` still react.
 * Only followers receive injected clicks; the leader clicks for real.
 */
export function deliverTrustedClick(wc: WebContents, d: MirrorClickDeliver): void {
    if (wc.isDestroyed()) return;
    const base = {
        x: Math.round(d.x),
        y: Math.round(d.y),
        button: d.button,
        clickCount: d.clickCount || 1,
    } as const;
    try {
        wc.sendInputEvent({type: 'mouseDown', ...base});
        wc.sendInputEvent({type: 'mouseUp', ...base});
    } catch {
        /* view torn down mid-deliver — skip */
    }
}

/**
 * Deliver a *trusted* keystroke into a follower — keyDown, a `char` for printable
 * keys (so text actually enters the field), then keyUp. `keyCode` takes the DOM
 * key value ('a', 'Enter', 'Backspace', ' ', …).
 */
export function deliverTrustedKey(wc: WebContents, d: MirrorKeyDeliver): void {
    if (wc.isDestroyed()) return;
    const mods = d.modifiers;
    try {
        wc.sendInputEvent({type: 'keyDown', keyCode: d.key, modifiers: mods});
        if (d.key.length === 1) {
            wc.sendInputEvent({type: 'char', keyCode: d.key, modifiers: mods});
        }
        wc.sendInputEvent({type: 'keyUp', keyCode: d.key, modifiers: mods});
    } catch {
        /* view torn down mid-deliver — skip */
    }
}
