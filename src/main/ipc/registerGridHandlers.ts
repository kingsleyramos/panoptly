/**
 * IPC handler registration for grid layout, sizing, paging/scroll, panel + side
 * insets, and cell-chrome visibility — every handler whose job is "mutate a
 * gridState value, then re-lay-out the native views (and push the new grid model)".
 *
 * Moved here from index.ts:
 *   GET_GRID_STATE
 *   GRID_SET_WEIGHTS, GRID_SET_SIZING, GRID_SET_PAGE, GRID_SET_SCROLL, GRID_SET_SIZE
 *   PANEL_HEIGHT_CHANGE, SIDE_INSETS_CHANGE, SET_CELL_CHROME_VISIBLE
 *
 * No injection needed — pushGridState is importable (gridStateBuilder) and every
 * other dependency is a gridState setter / gridLayout / rendererPush export.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {defaultWeights} from '../../shared/layout';
import {
    gridCols, setGridCols,
    gridRows, setGridRows,
    setColumnWeights, setRowWeights,
    setGridSizingMode, setGridDir,
    setGridPage, setGridScrollLeft, setGridScrollTop,
    setPanelHeight,
    setSideInsetLeft, setSideInsetRight, setSideInsetBottom,
    setCellChromeVisible,
} from '../gridState';
import {layoutAllCells} from '../gridLayout';
import {buildGridState, pushGridState} from '../gridStateBuilder';
import {pushParkedTray} from '../rendererPush';
import type {
    GridSetSizeArgs,
    GridSetWeightsArgs,
    GridSetSizingArgs,
    GridSetPageArgs,
    GridSetScrollArgs,
    GridStatePayload,
    PanelHeightArgs,
    SideInsetsArgs,
} from '../../shared/types';

export function registerGridHandlers(): void {
    // Renderer calls this on mount so it gets current state even if it missed the
    // did-finish-load push (which fires before React effects register listeners).
    ipcMain.handle(IPC.GET_GRID_STATE, (): GridStatePayload => buildGridState());

    ipcMain.handle(IPC.GRID_SET_WEIGHTS, (_e, a: GridSetWeightsArgs): void => {
        // Renderer owns the weights; only apply if they match the current grid.
        const okCol = a.columnWeights.length === gridCols && a.columnWeights.every((n) => Number.isFinite(n) && n > 0);
        const okRow = a.rowWeights.length === gridRows && a.rowWeights.every((n) => Number.isFinite(n) && n > 0);
        if (okCol) setColumnWeights(a.columnWeights);
        if (okRow) setRowWeights(a.rowWeights);
        if (okCol || okRow) layoutAllCells();
    });

    ipcMain.handle(IPC.GRID_SET_SIZING, (_e, a: GridSetSizingArgs): void => {
        setGridSizingMode(a.mode);
        setGridDir(a.dir === 'horizontal' ? 'horizontal' : 'vertical');
        // A mode/direction change can move every cell — reset the page + scroll so
        // nothing is left stranded out of range (the renderer resets in lock-step).
        setGridPage(0);
        setGridScrollLeft(0);
        setGridScrollTop(0);
        layoutAllCells();
    });

    ipcMain.handle(IPC.GRID_SET_PAGE, (_e, a: GridSetPageArgs): void => {
        setGridPage(Number.isFinite(a.page) ? Math.max(0, Math.floor(a.page)) : 0);
        layoutAllCells();
    });

    ipcMain.handle(IPC.GRID_SET_SCROLL, (_e, a: GridSetScrollArgs): void => {
        setGridScrollLeft(Number.isFinite(a.scrollLeft) ? Math.max(0, a.scrollLeft) : 0);
        setGridScrollTop(Number.isFinite(a.scrollTop) ? Math.max(0, a.scrollTop) : 0);
        layoutAllCells();
    });

    ipcMain.handle(IPC.GRID_SET_SIZE, (_e, args: GridSetSizeArgs): void => {
        // C×R is now the per-screen WINDOW, not total capacity. A smaller grid never
        // orphans cells (no auto-parking) — they just spread across more pages / a
        // longer scroll; a larger grid shows more per screen. Reset the page so a
        // shrink can't strand us past the new last page.
        setGridCols(Math.max(1, Math.min(args.cols, 30)));
        setGridRows(Math.max(1, Math.min(args.rows, 20)));
        setColumnWeights(defaultWeights(gridCols));
        setRowWeights(defaultWeights(gridRows));
        setGridPage(0);
        layoutAllCells();
        pushGridState();
        pushParkedTray();
    });

    ipcMain.handle(IPC.PANEL_HEIGHT_CHANGE, (_e, a: PanelHeightArgs): void => {
        setPanelHeight(a.panelHeight);
        layoutAllCells();
        pushGridState();
    });

    ipcMain.handle(IPC.SIDE_INSETS_CHANGE, (_e: unknown, a: SideInsetsArgs): void => {
        setSideInsetLeft(Math.max(0, a.left));
        setSideInsetRight(Math.max(0, a.right));
        setSideInsetBottom(Math.max(0, a.bottom));
        layoutAllCells();
        pushGridState();
    });

    ipcMain.handle(
        IPC.SET_CELL_CHROME_VISIBLE,
        (_e, args: {visible: boolean}): void => {
            setCellChromeVisible(args.visible);
            layoutAllCells(); // reposition all live cells with new effective chrome height
            pushGridState();
        },
    );
}
