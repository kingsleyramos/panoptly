/**
 * CPU/RAM stats polling and the soft RAM-budget governor.
 *
 * Moved here from index.ts:
 *   statsIntervalId, memWarnActive (stats polling state)
 *   memBreachStreak, lastGovernorParkAt (governor state)
 *   startStatsPolling, governorPressureTick
 *
 * governorPressureTick calls parkCell (cell lifecycle) and pushGridState
 * (still in index.ts).  Both are injected via registerStatsGovernorActions to
 * avoid a circular import.
 */

import {app} from 'electron';
import {totalmem, freemem} from 'os';
import {IPC} from '../shared/ipc';
import {activeCells} from './cellRegistry';
import {getSettings} from './settingsStore';
import {safeSend, pushParkedTray} from './rendererPush';
import {layoutAllCells} from './gridLayout';
import type {StatsPayload, MemWarningPayload, CellStat, CellStatsPayload, ParkReason} from '../shared/types';

// ── Dependency injection ──────────────────────────────────────────────────

type ParkCellFn = (slotIndex: number, reason: ParkReason, detail: string) => void;
type PushGridStateFn = () => void;
let _parkCell: ParkCellFn = () => {};
let _pushGridState: PushGridStateFn = () => {};

/** Register lifecycle callbacks needed by the pressure governor.
 *  Call once at startup with the live implementations. */
export function registerStatsGovernorActions(
    parkCellFn: ParkCellFn,
    pushGridStateFn: PushGridStateFn,
): void {
    _parkCell = parkCellFn;
    _pushGridState = pushGridStateFn;
}

// ── Stats polling state ───────────────────────────────────────────────────

let statsIntervalId: ReturnType<typeof setInterval> | null = null;
let memWarnActive = false; // true while RAM is over the warning threshold

// ── Governor state ────────────────────────────────────────────────────────

// Soft RAM-budget + system-pressure auto-park, driven by the 2s stats tick.
// Anti-flap by design: park-only (the user restores from the tray), ONE cell per
// action (oldest-launched), gated by a ~10s sustained breach + a ~25s cooldown so
// a single GC spike or the lag after a park can't cause it to thrash.
let memBreachStreak = 0;
let lastGovernorParkAt = 0; // epoch ms

function governorPressureTick(ramMb: number): void {
    const s = getSettings();
    if (!s.memGovernorEnabled) return;
    if (s.memRamBudgetMb <= 0 && s.memSystemPct <= 0) return; // soft governor disabled
    const sysTotal = totalmem();
    const sysPct = sysTotal > 0 ? ((sysTotal - freemem()) / sysTotal) * 100 : 0;
    const overBudget = s.memRamBudgetMb > 0 && ramMb > s.memRamBudgetMb;
    const overSystem = s.memSystemPct > 0 && sysPct > s.memSystemPct;
    if (!(overBudget || overSystem)) {
        memBreachStreak = 0;
        return;
    }
    memBreachStreak += 1;
    if (memBreachStreak < 5) return; // ~10s sustained before acting (ignore spikes)
    if (Date.now() - lastGovernorParkAt < 25000) return; // cooldown — let a park settle
    const oldest = activeCells.keys().next().value as number | undefined;
    if (oldest === undefined) {
        memBreachStreak = 0;
        return; // nothing left to park
    }
    // Name the exact threshold that was breached (RAM budget and/or system %), so
    // the parked card explains the condition rather than just "the governor".
    const breaches: string[] = [];
    if (overBudget) breaches.push(`RAM budget ${s.memRamBudgetMb} MB exceeded (${Math.round(ramMb)} MB)`);
    if (overSystem) breaches.push(`system memory over ${s.memSystemPct}% (${Math.round(sysPct)}%)`);
    _parkCell(oldest, 'governor-pressure', breaches.join(' · '));
    layoutAllCells();
    _pushGridState();
    pushParkedTray();
    lastGovernorParkAt = Date.now();
    memBreachStreak = 0; // require a fresh sustained breach before the next park
    safeSend(IPC.MEM_WARNING, {
        ramMb: Math.round(ramMb),
        thresholdMb: overBudget ? s.memRamBudgetMb : Math.round(ramMb),
        autoParked: true,
    } as MemWarningPayload);
}

// ── startStatsPolling ─────────────────────────────────────────────────────

export function stopStatsPolling(): void {
    if (statsIntervalId) {
        clearInterval(statsIntervalId);
        statsIntervalId = null;
    }
}

export function startStatsPolling(): void {
    if (statsIntervalId) return;
    statsIntervalId = setInterval(() => {
        const metrics = app.getAppMetrics();
        const cpuPercent = metrics.reduce(
            (s, m) => s + m.cpu.percentCPUUsage,
            0,
        );
        const ramMb =
            metrics.reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024;
        safeSend(IPC.STATS_UPDATE, {
            cpuPercent,
            ramMb,
        } as StatsPayload);

        // RAM warning: alert once when app RAM crosses the user's threshold;
        // re-arm only after it drops well under (hysteresis, so it doesn't spam).
        const warnMb = getSettings().memRamWarnMb;
        if (warnMb > 0 && ramMb >= warnMb) {
            if (!memWarnActive) {
                memWarnActive = true;
                safeSend(IPC.MEM_WARNING, {
                    ramMb: Math.round(ramMb),
                    thresholdMb: warnMb,
                } as MemWarningPayload);
            }
        } else if (ramMb < warnMb * 0.9) {
            memWarnActive = false;
        }

        // Soft RAM-budget / system-pressure governor (this 2s tick).
        governorPressureTick(ramMb);

        // Per-cell stats: map each cell's OS process to its metrics. Cells that
        // share a renderer process report that process's totals (Chromium may
        // coalesce processes), which is the honest figure for that process.
        const byPid = new Map(metrics.map((m) => [m.pid, m]));
        const cellStats: CellStat[] = [];
        for (const cell of activeCells.values()) {
            const wc = cell.view.webContents;
            if (wc.isDestroyed()) continue;
            let pid = 0;
            try {
                pid = wc.getOSProcessId();
            } catch {
                continue;
            }
            const m = byPid.get(pid);
            if (!m) continue;
            cellStats.push({
                slotIndex: cell.slotIndex,
                ramMb: m.memory.workingSetSize / 1024,
                cpuPercent: m.cpu.percentCPUUsage,
            });
        }
        safeSend(IPC.CELL_STATS_UPDATE, {
            stats: cellStats,
        } as CellStatsPayload);
    }, 2000);
}
