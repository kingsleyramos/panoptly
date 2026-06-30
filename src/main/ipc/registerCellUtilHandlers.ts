/**
 * IPC handler registration for per-cell utility actions:
 *   CELL_OPEN_DEVTOOLS, CELL_SOLO
 *
 * Moved here from index.ts. No injections needed.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {activeCells} from '../cellRegistry';
import {setSoloedSlot} from '../gridState';
import {layoutAllCells} from '../gridLayout';
import {pushSoloState} from '../rendererPush';

export function registerCellUtilHandlers(): void {
    ipcMain.handle(IPC.CELL_OPEN_DEVTOOLS, (_e, a: {slotIndex: number}): void => {
        const cell = activeCells.get(a.slotIndex);
        if (cell) cell.view.webContents.openDevTools({mode: 'detach'});
    });

    ipcMain.handle(IPC.CELL_SOLO, (_e, a: {slotIndex: number | null}): void => {
        setSoloedSlot(a.slotIndex !== null && activeCells.has(a.slotIndex) ? a.slotIndex : null);
        layoutAllCells();
        pushSoloState();
    });
}
