/**
 * IPC handler registration for Mirror / Co-pilot mode.
 *
 * Moved here from index.ts:
 *   MIRROR_SET_MODE, MIRROR_SET_LEADER, MIRROR_NAV
 *   MIRROR_CURSOR_IN, MIRROR_SCROLL_IN, MIRROR_CLICK_IN, MIRROR_CLICK_DELIVER
 *   MIRROR_KEY_IN, MIRROR_KEY_DELIVER
 *   MIRROR_AGENT_PROMOTE, CELL_AGENT_CLICK, MIRROR_AGENT_READY
 *
 * No injections needed — all calls delegate to mirror.ts or rendererPush.ts.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {
    mirrorMode, mirrorLeaderSlot,
    setMirrorMode, setMirrorLeader,
    mirrorBroadcastNav, relayLeaderStream,
    deliverTrustedClick, deliverTrustedKey,
    slotForWebContents, sendAgentStateTo,
} from '../mirror';
import {safeSend} from '../rendererPush';
import type {
    MirrorSetModeArgs, MirrorSetLeaderArgs, MirrorNavArgs,
    MirrorCursorSample, MirrorScrollSample,
    MirrorClickSample, MirrorClickDeliver,
    MirrorKeySample, MirrorKeyDeliver,
} from '../../shared/types';

export function registerMirrorHandlers(): void {
    ipcMain.handle(IPC.MIRROR_SET_MODE, (_e, a: MirrorSetModeArgs): void => {
        setMirrorMode(!!a.enabled);
    });
    ipcMain.handle(IPC.MIRROR_SET_LEADER, (_e, a: MirrorSetLeaderArgs): void => {
        setMirrorLeader(a.slotIndex);
    });
    ipcMain.handle(IPC.MIRROR_NAV, (_e, a: MirrorNavArgs): void => {
        if (mirrorMode) mirrorBroadcastNav(a);
    });
    // Cursor + scroll streams from a cell agent — relayed leader → followers (no renderer hop).
    ipcMain.on(IPC.MIRROR_CURSOR_IN, (e, sample: MirrorCursorSample) => {
        relayLeaderStream(e.sender, IPC.MIRROR_CURSOR_OUT, sample);
    });
    ipcMain.on(IPC.MIRROR_SCROLL_IN, (e, sample: MirrorScrollSample) => {
        relayLeaderStream(e.sender, IPC.MIRROR_SCROLL_OUT, sample);
    });
    ipcMain.on(IPC.MIRROR_CLICK_IN, (e, sample: MirrorClickSample) => {
        relayLeaderStream(e.sender, IPC.MIRROR_CLICK_OUT, sample);
    });
    // A follower resolved the click in its own DOM → deliver the trusted event.
    ipcMain.on(IPC.MIRROR_CLICK_DELIVER, (e, d: MirrorClickDeliver) => {
        if (!mirrorMode) return;
        const slot = slotForWebContents(e.sender);
        if (slot === null || slot === mirrorLeaderSlot) return; // followers only
        deliverTrustedClick(e.sender, d);
    });
    ipcMain.on(IPC.MIRROR_KEY_IN, (e, sample: MirrorKeySample) => {
        relayLeaderStream(e.sender, IPC.MIRROR_KEY_OUT, sample);
    });
    ipcMain.on(IPC.MIRROR_KEY_DELIVER, (e, d: MirrorKeyDeliver) => {
        if (!mirrorMode) return;
        const slot = slotForWebContents(e.sender);
        if (slot === null || slot === mirrorLeaderSlot) return; // followers only
        deliverTrustedKey(e.sender, d);
    });
    // A follower agent reports its cell was clicked → promote it to leader.
    ipcMain.on(IPC.MIRROR_AGENT_PROMOTE, (e) => {
        const slot = slotForWebContents(e.sender);
        if (slot !== null) setMirrorLeader(slot);
    });
    // A press inside a cell's web body → select that cell in the renderer's
    // inspector (or extend the bulk selection when Shift/Ctrl/Cmd is held).
    ipcMain.on(IPC.CELL_AGENT_CLICK, (e, mods?: {shift?: boolean; meta?: boolean}) => {
        const slot = slotForWebContents(e.sender);
        if (slot !== null) safeSend(IPC.CELL_SELECTED, {slot, shift: !!mods?.shift, meta: !!mods?.meta});
    });
    // A freshly (re)injected agent asks for its current role (after a navigation).
    ipcMain.on(IPC.MIRROR_AGENT_READY, (e) => {
        const slot = slotForWebContents(e.sender);
        if (slot !== null) sendAgentStateTo(e.sender, slot);
    });
}
