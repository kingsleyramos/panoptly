/**
 * Grid layout scalars and panel insets. All mutable values are exported as
 * `let` (live bindings, readable from any importer) with accompanying setters
 * (TypeScript forbids cross-module assignment of imported `let` bindings).
 *
 * After Rollup inlines the bundle, reads and writes share the same variable
 * in the same closure — the live-binding semantics are preserved at runtime.
 */

import {defaultWeights, type LayoutMode, type GridDir} from '../shared/layout';
import {DEFAULT_GRID_GAP} from '../shared/constants';
import type {WorkspaceUiState, EmulationMode} from '../shared/types';

const DEFAULT_COLS = 2;
const DEFAULT_ROWS = 2;

export let gridCols = DEFAULT_COLS;
export let gridRows = DEFAULT_ROWS;
export let columnWeights = defaultWeights(DEFAULT_COLS);
export let rowWeights = defaultWeights(DEFAULT_ROWS);
export const gap = DEFAULT_GRID_GAP;
// Grid sizing mode (the ▦ Fit ▾ menu). C×R (gridCols×gridRows) is the per-screen
// WINDOW; the cell count N is independent. 'fit' shows all N on one screen
// (rows auto-grow); 'pages' flips whole C×R screens; 'scroll' snap-scrolls. The
// page + scroll offset are renderer-owned and synced here so the native views
// track the DOM. A native WebContentsView can't be clipped — only positioned or
// hidden — so off-page / scrolled-off cells have their view hidden.
export let gridSizingMode: LayoutMode = 'fit';
export let gridDir: GridDir = 'vertical';
export let gridPage = 0;
export let gridScrollLeft = 0;
export let gridScrollTop = 0;
export let panelHeight = 0;
export let sideInsetLeft = 0; // px reserved on the left for the workspace rail
export let sideInsetRight = 0; // px reserved on the right for the inspector
export let sideInsetBottom = 0; // px reserved at the bottom for the select-mode bulk-action bar
export let cellChromeVisible = true; // when false, WebContentsViews fill the full cell height
// Latest view/table UI state pushed by the renderer (debounced), folded into any
// workspace save so the file reproduces the layout on another machine.
export let latestUiState: WorkspaceUiState = {};
export let soloedSlot: number | null = null; // slot expanded to fill the whole grid area

// Setters — TypeScript forbids reassigning an imported `let` binding from
// outside its declaring module. Each setter mutates the module-level variable;
// importers call the setter and read the exported binding directly.

export function setGridCols(v: number): void { gridCols = v; }
export function setGridRows(v: number): void { gridRows = v; }
export function setColumnWeights(v: number[]): void { columnWeights = v; }
export function setRowWeights(v: number[]): void { rowWeights = v; }
export function setGridSizingMode(v: LayoutMode): void { gridSizingMode = v; }
export function setGridDir(v: GridDir): void { gridDir = v; }
export function setGridPage(v: number): void { gridPage = v; }
export function setGridScrollLeft(v: number): void { gridScrollLeft = v; }
export function setGridScrollTop(v: number): void { gridScrollTop = v; }
export function setPanelHeight(v: number): void { panelHeight = v; }
export function setSideInsetLeft(v: number): void { sideInsetLeft = v; }
export function setSideInsetRight(v: number): void { sideInsetRight = v; }
export function setSideInsetBottom(v: number): void { sideInsetBottom = v; }
export function setCellChromeVisible(v: boolean): void { cellChromeVisible = v; }
export function setLatestUiState(v: WorkspaceUiState): void { latestUiState = v; }
export function setSoloedSlot(v: number | null): void { soloedSlot = v; }

// emulationMode, viewportWidth, locationId, cellOverrides, cellLocationOverride,
// verifiedCountryBySlot — belong in cellEmulation.ts (future split).

// mirrorMode, mirrorLeaderSlot — belong in mirror.ts (future split).
