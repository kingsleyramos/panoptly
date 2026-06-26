import React, {useEffect, useState, useCallback, useRef, useMemo} from 'react';
import styles from './app.module.css';
import {toast, PanoptlyToaster} from './toast/Toaster';
import {SettingsDialog} from './surfaces/SettingsDialog';
import {HelpDialog} from './surfaces/HelpDialog';
import {ResetGridDialog} from './surfaces/ResetGridDialog';
import {type ThemeMode} from './theme/tokens';
import {computeGridLayout, scrollGutter} from '../../shared/layout';
import {densityVars} from '../../shared/density';
import {
    CHROME_HEIGHT,
    CONFIG_PANEL_HEIGHT,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    GRID_PAGER_THICKNESS,
    GRID_SCROLLBAR_THICKNESS,
    GRID_SCROLL_GAP,
    DEFAULT_IP_ECHO_URL,
    DEFAULT_APP_SETTINGS,
    SIDEBAR_COLLAPSED_WIDTH,
    STATUS_BAR_HEIGHT,
    BULK_BAR_HEIGHT,
    GOV_PANEL_HEIGHT,
} from '../../shared/constants';
import {useCellOverlay} from './hooks/useCellOverlay';
import {CellTile} from './cells/CellTile';
import {GridPager} from './cells/GridPager';
import {
    getViewMode,
    setViewMode as persistViewMode,
    getSplitRatio,
    setSplitRatio as persistSplitRatio,
    clampSplitRatio,
    SPLIT_RATIO_MIN,
    SPLIT_RATIO_MAX,
    getRailWidth,
    setRailWidth as persistRailWidth,
    clampRailWidth,
    RAIL_WIDTH_MIN,
    RAIL_WIDTH_MAX,
    getInspectorWidth,
    setInspectorWidth as persistInspectorWidth,
    clampInspectorWidth,
    INSPECTOR_WIDTH_MIN,
    INSPECTOR_WIDTH_MAX,
    getGridSizing,
    setGridSizing as persistGridSizing,
    type GridSizingPref,
    type ViewMode,
    getPanelHeight,
    setPanelHeight as persistPanelHeight,
    getLastGrid,
    setLastGrid,
    pushRecentUrl,
    getTableColumns,
    setTableColumns as persistTableColumns,
    getViewportWidth,
    setViewportWidth as persistViewportWidth,
    getLocationId,
    setLocationId as persistLocationId,
    getSavedProxyText,
    persistProxyText,
    type TableColumnPrefs,
} from './lib/uiState';
import {
    seedTableColumnPrefs,
    defaultTableColumnPrefs,
} from './config/tableColumns';
import { TABLE_COL_DEFS } from './table/TableView';
import {hasUsableProxy, planGridEdits, type ImportEditLine, type ImportOptions, type GridCellSnapshot} from './lib/launchPlan';
import {countProxyDead, countCrashed} from './lib/cellStatus';
import {startupNoticeToasts} from './lib/startupNotices';
import {ImportSheet} from './surfaces/ImportSheet';
import {StarterDialog} from './surfaces/StarterDialog';
import {MissingCredsDialog} from './surfaces/MissingCredsDialog';
import {ExportWorkspaceDialog} from './surfaces/ExportWorkspaceDialog';
import {ExportResultsDialog} from './surfaces/ExportResultsDialog';
import {ALL_RESULT_COLUMNS, type ResultsExportSpec} from './lib/exportData';
import {COPY_IPS_TOKEN} from '../../shared/menuCommands';
import type {ProxyCredNeed} from '../../shared/types';
import ConfigPanel from './ConfigPanel';
import {WorkspaceRail, RailReopenButton} from './shell/WorkspaceRail';
import {Inspector, InspectorReopenButton} from './shell/Inspector';
import {BottomStatusBar} from './shell/BottomStatusBar';
import {BulkActionBar, type SelectPick} from './shell/BulkActionBar';
import {TableView} from './table/TableView';
import {EMPTY_FILTER, type TableFilter} from './table/filter';
import {findLocation} from '../../shared/locations';
import {AppShell, type MenuId} from './shell/AppShell';
import {buildSearchRows} from './shell/searchCells';
import type {RowEntry, ExportFormat} from './ConfigPanel';
import type {
    GridStatePayload,
    CellInfo,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    ParkedCellInfo,
    StatsPayload,
    AppSettings,
    EmulationMode,
    MirrorStatePayload,
    CellLabelMode,
} from '../../shared/types';

const DEFAULT_COLS = 2;
const DEFAULT_ROWS = 2;


function useWindowSize(): {width: number; height: number} {
    const [size, setSize] = useState({
        width: window.innerWidth,
        height: window.innerHeight,
    });
    useEffect(() => {
        const h = (): void =>
            setSize({width: window.innerWidth, height: window.innerHeight});
        window.addEventListener('resize', h);
        return () => window.removeEventListener('resize', h);
    }, []);
    return size;
}

interface AppProps {
    themeMode: ThemeMode;
    onToggleTheme: () => void;
}

export default function App({themeMode, onToggleTheme}: AppProps): JSX.Element {
    const {width, height} = useWindowSize();
    const [gridState, setGridState] = useState<GridStatePayload>({
        rows: DEFAULT_ROWS,
        cols: DEFAULT_COLS,
        gap: DEFAULT_GRID_GAP,
        cells: [],
    });
    // Launch-bar state is persisted (uiState) so an accidental close keeps the
    // current proxies + URL — they come back on next launch (see effects below).
    const [proxyText, setProxyText] = useState(() => getSavedProxyText());
    const [importOpen, setImportOpen] = useState(false);
    const [navStates, setNavStates] = useState<
        Map<number, CellNavStatePayload>
    >(new Map());
    const [proxyVerified, setProxyVerified] = useState<
        Map<number, CellProxyVerifiedPayload>
    >(new Map());
    const [parkedCells, setParkedCells] = useState<ParkedCellInfo[]>([]);
    // Restore the last view mode (Grid / Split / Table), defaulting to the grid
    // (the primary view). Split shows the table pane over the live grid, divided
    // by a draggable bar (splitRatio = the table's share). Only an explicit
    // persisted choice switches away from the grid — the first-launch block below
    // also pins grid, so a fresh, onboarding-seen profile never opens on the empty
    // table.
    const [viewMode, setViewMode] = useState<ViewMode>(() => getViewMode('grid'));
    const [splitRatio, setSplitRatio] = useState<number>(() => getSplitRatio());
    const tableOpen = viewMode === 'table';
    const splitOpen = viewMode === 'split';
    // The table pane (the panel inset) is rendered in both Table and Split modes.
    const panelVisible = tableOpen || splitOpen;
    // Split geometry: the table pane takes `splitRatio` of the content area. The
    // grid auto-confines to the remainder because the main process subtracts the
    // same panelHeight from the native cell bounds (getSlotRects) — no separate
    // channel needed. In Table mode the pane fills the whole area (cells hidden).
    const splitAvailHeight = Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT);
    const splitTablePaneHeight = splitOpen
        ? Math.round(splitAvailHeight * splitRatio)
        : 0;
    const [stats, setStats] = useState<StatsPayload>({cpuPercent: 0, ramMb: 0});
    // Per-cell RAM/CPU, keyed by slot index (for the optional table stat columns).
    const [cellStats, setCellStats] = useState<Map<number, {ramMb: number; cpuPercent: number}>>(new Map());
    // Config-table column prefs (visibility/width/order). Owned here so the
    // View ▸ Table menu and the table edit the same state; persisted (debounced).
    const [tableColumns, setTableColumns] = useState<TableColumnPrefs>(() =>
        seedTableColumnPrefs(getTableColumns()),
    );
    useEffect(() => {
        const t = setTimeout(() => persistTableColumns(tableColumns), 200);
        return () => clearTimeout(t);
    }, [tableColumns]);
    // Column toggles for the Columns modal — derived from the new TABLE_COL_DEFS.
    // Pinned columns (num, actions) are excluded from the modal.
    const [hiddenTableCols, setHiddenTableCols] = useState<string[]>(
        () => TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id)
    );
    const [tableColOrder, setTableColOrder] = useState<string[]>(
        () => TABLE_COL_DEFS.filter((c) => !c.pinned).map((c) => c.id)
    );
    const columnToggles = useMemo(
        () =>
            TABLE_COL_DEFS.filter((c) => !c.pinned).map((c) => ({
                id: c.id,
                label: c.label,
                visible: !hiddenTableCols.includes(c.id),
            })),
        [hiddenTableCols],
    );
    const toggleTableColumn = useCallback((id: string): void => {
        setHiddenTableCols((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
    }, []);
    const reorderTableColumns = useCallback((order: string[]): void => {
        setTableColOrder(order);
    }, []);
    const resetTableColumns = useCallback((): void => {
        setHiddenTableCols(TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id));
        setTableColOrder(TABLE_COL_DEFS.filter((c) => !c.pinned).map((c) => c.id));
    }, []);
    const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
    const [chromeVisible, setChromeVisible] = useState(true);
    const [isMaximized, setIsMaximized] = useState(false);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [showProxyLabels, setShowProxyLabels] = useState(false);
    // What each cell's chrome emphasizes (View ▸ Cell label). Runtime toggle
    // like Proxy Labels; 'both' is the zero-config default.
    const [cellLabel, setCellLabel] = useState<CellLabelMode>('both');
    const [emulationMode, setEmulationMode] = useState<EmulationMode>('off');
    // Global viewport-emulation width. 0 = auto. Main is the source of
    // truth at runtime; we persist locally and re-push the saved value on mount.
    const [viewportWidth, setViewportWidth] = useState<number>(() => getViewportWidth());
    // Global location override. null = off. Main is runtime source of truth.
    const [locationId, setLocationId] = useState<string | null>(() => getLocationId());
    const [soloedSlot, setSoloedSlot] = useState<number | null>(null);
    // Roving grid focus: which cell the keyboard arrow-nav currently targets.
    const [focusedSlot, setFocusedSlot] = useState(0);
    // Mirror / Co-pilot mode — transient mode state mirrored from main.
    const [mirror, setMirror] = useState<MirrorStatePayload>({
        enabled: false,
        leaderSlot: null,
    });
    // A new grid window (C×R) can leave the page/scroll out of range — reset both
    // (main resets in lock-step on GRID_SET_SIZE). Cells are never orphaned by a
    // smaller grid; they just re-page / re-scroll.
    useEffect(() => {
        setGridPage(0);
        setGridScroll({left: 0, top: 0});
    }, [gridState.cols, gridState.rows]);
    const [settingsOpen, setSettingsOpen] = useState(false);
    // Which Settings tab to open on (deep-link from the Parked tray → Performance).
    const [settingsTab, setSettingsTab] = useState<'general' | 'performance'>('general');
    const [helpOpen, setHelpOpen] = useState(false);
    const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
    const [starterOpen, setStarterOpen] = useState(false);
    const [exportWsOpen, setExportWsOpen] = useState(false);
    const [exportResultsOpen, setExportResultsOpen] = useState(false);
    const [credNeeds, setCredNeeds] = useState<ProxyCredNeed[]>([]);
    // No OS credential store on this machine; surfaced in the missing-creds
    // dialog (where re-entered passwords would otherwise silently fail to persist).
    const [credStoreUnavailable, setCredStoreUnavailable] = useState(false);
    const [railCollapsed, setRailCollapsed] = useState(false);
    const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
    // Drag-resizable side-panel widths (owner request; the design fixes them, so we
    // clamp + persist). Collapsed overrides these to the 26px strip.
    const [railSize, setRailSize] = useState<number>(() => getRailWidth());
    const [inspectorSize, setInspectorSize] = useState<number>(() => getInspectorWidth());
    // Grid sizing mode + direction (the ▦ Fit ▾ menu). page (Pages) + scroll
    // (Snap-scroll) are transient — not persisted; reset on mode/grid change.
    const [gridSizing, setGridSizingState] = useState<GridSizingPref>(() => getGridSizing());
    const [gridPage, setGridPage] = useState(0);
    const [gridScroll, setGridScroll] = useState<{left: number; top: number}>({left: 0, top: 0});
    // Push the persisted sizing to main once on mount so native bounds match.
    useEffect(() => {
        void window.panoptly.grid.setSizing(gridSizing.mode, gridSizing.dir);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const applyGridSizing = useCallback((next: GridSizingPref): void => {
        setGridSizingState(next);
        persistGridSizing(next);
        setGridPage(0);
        setGridScroll({left: 0, top: 0});
        void window.panoptly.grid.setSizing(next.mode, next.dir);
        void window.panoptly.grid.setPage(0);
        void window.panoptly.grid.setScroll(0, 0);
    }, []);
    const changeGridPage = useCallback((p: number): void => {
        setGridPage(Math.max(0, p));
        void window.panoptly.grid.setPage(Math.max(0, p));
    }, []);
    // Throttles the Snap-scroll wheel so one flick steps one whole line, not many.
    const wheelTsRef = useRef(0);
    // Latest grid keyboard handler (paging / snap-stepping); a stable window
    // listener (below) calls through this ref so it always sees current state.
    const gridNavRef = useRef<(e: KeyboardEvent) => void>(() => {});
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => gridNavRef.current(e);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    // Memory-governor detail panel — expands inline above the status row (the
    // status bar "grows"), reserving a bottom inset so cells move up, not under.
    const [govExpanded, setGovExpanded] = useState(false);
    // Grid select mode (▤ Select): multi-select cells (accent ring, no checkbox)
    // + the bulk-action bar. Grid-view only; the table has its own row selection.
    const [selectMode, setSelectMode] = useState(false);
    const [selectedSlots, setSelectedSlots] = useState<Set<number>>(new Set());
    const [selectPick, setSelectPick] = useState<SelectPick | null>(null);
    const selectModeRef = useRef(false);
    useEffect(() => {
        selectModeRef.current = selectMode;
    }, [selectMode]);
    // Report the rail + inspector + bulk-bar footprints so the main process insets
    // the native cell views (they must never sit under a panel or the bulk bar).
    useEffect(() => {
        const left = railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : railSize;
        const right = inspectorCollapsed ? SIDEBAR_COLLAPSED_WIDTH : inspectorSize;
        const bottom = (selectMode ? BULK_BAR_HEIGHT : 0) + (govExpanded ? GOV_PANEL_HEIGHT : 0);
        void window.panoptly.layout.setSideInsets({left, right, bottom});
    }, [railCollapsed, inspectorCollapsed, railSize, inspectorSize, selectMode, govExpanded]);
    const [workspaceName, setWorkspaceName] = useState('Untitled');
    const [filterText, setFilterText] = useState('');
    // The live-search query has been committed (Enter) → the scope bar shows a
    // `⌕ N of M` chip. Editing the text to empty (or clearing) drops the chip.
    const [searchCommitted, setSearchCommitted] = useState(false);
    const onFilterText = useCallback((v: string): void => {
        setFilterText(v);
        if (v.trim() === '') setSearchCommitted(false);
    }, []);
    const clearSearch = useCallback((): void => {
        setFilterText('');
        setSearchCommitted(false);
    }, []);
    // Select a search result: focus the cell (drives the inspector) and scroll
    // its grid tile into view (no-op when the tile isn't rendered, e.g. Table).
    const onSearchSelect = useCallback((slot: number): void => {
        setFocusedSlot(slot);
        requestAnimationFrame(() => {
            document
                .querySelector(`[data-testid="cell-tile"][data-slot="${slot}"]`)
                ?.scrollIntoView({block: 'nearest', inline: 'nearest'});
        });
    }, []);
    const [tableFilter, setTableFilter] = useState<TableFilter>(EMPTY_FILTER);
    const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
    useEffect(() => {
        void window.panoptly.settings.getAll().then((s) => {
            setAppSettings(s);
            // First ever launch: open on the grid (panel closed) and let the
            // empty-grid hint guide the user to the Launch button — NO auto-modal.
            // (Matches the prototype, whose firstRun starts false; the starter
            // stays summonable from the workspace menu's "New session".) Mark seen
            // so this one-time setup runs once.
            if (!s.onboardingSeen) {
                setViewMode('grid');
                persistViewMode('grid');
                window.panoptly.panel.setHeight(0);
                setAppSettings((p) => ({...p, onboardingSeen: true}));
                void window.panoptly.settings.set({onboardingSeen: true});
            }
        });
    }, []);
    const overlayPresets = useCellOverlay();
    const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
    // "Engaged" = the user clicked a menu and the menu bar is now in active mode,
    // where hovering a sibling trigger switches to it. A ref (not state) so it
    // survives the brief gap while one menu closes and the next opens.
    const menuEngagedRef = useRef(false)
    // Show the "launched without a proxy" warning at most once per session.
    const noProxyWarnedRef = useRef(false)
    const switchMenu = useCallback((id: MenuId) => {
        if (menuEngagedRef.current) setOpenMenu(id)
    }, [])
    const onMenuOpenChange = useCallback((id: MenuId, open: boolean) => {
        if (open) {
            menuEngagedRef.current = true
            setOpenMenu(id)
        } else {
            // Only disengage if THIS menu closed and nothing else took over
            // (a hover-switch will have already set openMenu to the new id).
            setOpenMenu((cur) => {
                if (cur === id) {
                    menuEngagedRef.current = false
                    return null
                }
                return cur
            })
        }
    }, [])
    const [panelHeightOverride, setPanelHeightOverride] = useState<
        number | null
    >(() => getPanelHeight());
    const dragRef = useRef<{startY: number; startH: number} | null>(null);

    // ── IPC subscriptions ──────────────────────────────────────────────────

    useEffect(() => {
        window.panoptly.window.isMaximized().then(setIsMaximized);
        const unsubMax = window.panoptly.on.windowMaximizedChange(setIsMaximized);
        const unsubFs = window.panoptly.on.windowFullScreenChange(setIsFullScreen);
        return () => { unsubMax(); unsubFs(); };
    }, []);

    useEffect(
        () =>
            window.panoptly.on.chromeVisibleChange((d) =>
                setChromeVisible(d.visible),
            ),
        [],
    );

    useEffect(
        () =>
            window.panoptly.on.emulationMode((d) =>
                setEmulationMode(d.mode),
            ),
        [],
    );

    // Viewport: keep local state in sync with main's pushes, and persist.
    useEffect(
        () =>
            window.panoptly.on.viewportState((d) => {
                setViewportWidth(d.width);
                persistViewportWidth(d.width);
            }),
        [],
    );
    // Re-apply the persisted viewport to main on mount (main defaults to auto).
    useEffect(() => {
        const w = getViewportWidth();
        if (w > 0) void window.panoptly.settings.setViewportWidth(w);
    }, []);
    const onSetViewportWidth = useCallback((w: number): void => {
        void window.panoptly.settings.setViewportWidth(w);
    }, []);

    // Location: sync with main's pushes + persist; re-apply persisted on mount.
    useEffect(
        () =>
            window.panoptly.on.locationState((d) => {
                setLocationId(d.locationId);
                persistLocationId(d.locationId);
            }),
        [],
    );
    useEffect(() => {
        const id = getLocationId();
        if (id) void window.panoptly.settings.setLocation(id);
    }, []);
    const onSetLocation = useCallback((id: string | null): void => {
        void window.panoptly.settings.setLocation(id);
    }, []);

    // Persist the proxy editor text so it survives an accidental close and comes
    // back on next launch (alongside the grid auto-restore).
    useEffect(() => persistProxyText(proxyText), [proxyText]);

    // Mirror / Co-pilot mode: main owns the truth; we reflect it.
    useEffect(
        () => window.panoptly.on.mirrorState((d) => setMirror(d)),
        [],
    );
    const onToggleMirror = useCallback((): void => {
        void window.panoptly.mirror.setMode(!mirror.enabled);
    }, [mirror.enabled]);
    const onMakeLeader = useCallback((slot: number): void => {
        void window.panoptly.mirror.setLeader(slot);
    }, []);

    useEffect(
        () =>
            window.panoptly.on.cellSoloState((d) =>
                setSoloedSlot(d.slotIndex),
            ),
        [],
    );

    // Esc exits the expanded (solo) cell, so you don't have to hunt the ⋯
    // overflow menu for "Exit expanded view".
    useEffect(() => {
        if (soloedSlot === null) return;
        const onKey = (e: KeyboardEvent): void => {
            if (e.key === 'Escape') void window.panoptly.cell.solo(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [soloedSlot]);

    // Arrow-key navigation between grid cells (roving tabindex). Cells
    // are packed in display order, so nav moves through that order (by display
    // POSITION, mapped back to the cell's slot index), skipping closed gaps.
    const handleCellKeyDown = useCallback((e: React.KeyboardEvent): void => {
        const order = gridState.cells.map((c) => c.slotIndex);
        const M = order.length;
        if (M === 0) return;
        const cols = gridState.cols;
        const moveP: Record<string, (p: number) => number> = {
            ArrowRight: (p) => p + 1,
            ArrowLeft: (p) => p - 1,
            ArrowDown: (p) => p + cols,
            ArrowUp: (p) => p - cols,
            Home: () => 0,
            End: () => M - 1,
        };
        const fn = moveP[e.key];
        if (!fn) return;
        e.preventDefault();
        setFocusedSlot((s) => {
            const cur = order.indexOf(s);
            const np = fn(cur < 0 ? 0 : cur);
            return np >= 0 && np < M ? order[np] : s;
        });
    }, [gridState.cells, gridState.cols]);

    // Keep the roving focus on a cell that still exists (e.g. after a close).
    useEffect(() => {
        setFocusedSlot((s) => {
            const order = gridState.cells.map((c) => c.slotIndex);
            if (order.length === 0) return 0;
            return order.includes(s) ? s : order[0];
        });
    }, [gridState.cells]);

    // Alt+1–9 focuses the N-th cell in display order directly.
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => {
            if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
                const n = parseInt(e.key, 10) - 1;
                const order = gridState.cells.map((c) => c.slotIndex);
                if (n < order.length) { setFocusedSlot(order[n]); e.preventDefault(); }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [gridState.cells]);

    useEffect(
        () => window.panoptly.on.cellHover((d) => setHoveredSlot(d.slotIndex)),
        [],
    );

    const openSettings = useCallback(async () => {
        await window.panoptly.hideCells();
        setSettingsTab('general'); // the gear always opens on General
        setSettingsOpen(true);
    }, []);

    const closeSettings = useCallback(() => {
        setSettingsOpen(false);
        void window.panoptly.showCells();
    }, []);

    useEffect(
        () => window.panoptly.on.showSettings(() => { void openSettings(); }),
        [openSettings],
    );

    // Help opens in-app (was a separate native window). Hide the native cell
    // views first so the modal isn't occluded — same treatment as Settings.
    const openHelp = useCallback(async () => {
        await window.panoptly.hideCells();
        setHelpOpen(true);
    }, []);

    const closeHelp = useCallback(() => {
        setHelpOpen(false);
        void window.panoptly.showCells();
    }, []);

    useEffect(
        () => window.panoptly.on.showHelp(() => { void openHelp(); }),
        [openHelp],
    );

    // Hide native WebContentsViews while any top-bar menu is open.
    // Switching between menus keeps anyMenuOpen=true so there's no flicker.
    const anyMenuOpen = openMenu !== null;
    useEffect(() => {
        if (!anyMenuOpen) return;
        void window.panoptly.hideCells();
        return () => { void window.panoptly.showCells(); };
    }, [anyMenuOpen]);

    useEffect(
        () =>
            window.panoptly.on.toggleProxyLabels(() =>
                setShowProxyLabels((show) => !show),
            ),
        [],
    );

    useEffect(() => {
        window.panoptly.getGridState().then((d) => {
            setGridState(d);
        });
        return window.panoptly.on.gridStateUpdate((d) => {
            setGridState(d);
        });
    }, []);

    useEffect(
        () =>
            window.panoptly.on.cellNavState((d) => {
                setNavStates((prev) => new Map(prev).set(d.slotIndex, d));
            }),
        [],
    );

    useEffect(
        () =>
            window.panoptly.on.cellProxyVerified((d) => {
                setProxyVerified((prev) => new Map(prev).set(d.slotIndex, d));
            }),
        [],
    );

    // A press anywhere in a cell (incl. its native body, reported by the cell
    // agent) selects that cell for the inspector.
    // A cell-body click arrives via the agent. In select mode it toggles the
    // cell's selection; otherwise it focuses the cell for the inspector.
    useEffect(
        () =>
            window.panoptly.on.cellSelected((slot) => {
                if (selectModeRef.current) {
                    setSelectPick(null);
                    setSelectedSlots((prev) => {
                        const next = new Set(prev);
                        if (next.has(slot)) next.delete(slot);
                        else next.add(slot);
                        return next;
                    });
                } else {
                    setFocusedSlot(slot);
                }
            }),
        [],
    );

    // Keep the main process's cell inset in sync. Table: full-height panel (native
    // cells pushed off-screen and detached). Split: panel = the table pane height,
    // so the native grid auto-confines to the area below it. Grid: 0. Tracks window
    // height so the split stays proportional and the table stays off-screen on resize.
    useEffect(() => {
        const h = tableOpen
            ? Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT)
            : splitOpen
              ? splitTablePaneHeight
              : 0;
        window.panoptly.panel.setHeight(h);
    }, [tableOpen, splitOpen, splitTablePaneHeight, height]);

    // Native cell WebContentsViews always composite above the DOM, so in Table
    // view they paint over the table. The full-height panel inset alone doesn't
    // reliably hide them (Electron can keep a view's prior bounds on a 0-height
    // setBounds), so detach them outright while the table is shown — the same
    // reference-counted hide/show overlays use, paired via cleanup so returning
    // to the grid restores them. Ref-counting nests safely with overlay hides.
    // Only Table mode hides the native cells (the full-area table can't be
    // occluded by them). Split keeps the cells live — they're the bottom pane.
    useEffect(() => {
        if (!tableOpen) return;
        void window.panoptly.hideCells();
        return () => void window.panoptly.showCells();
    }, [tableOpen]);

    useEffect(
        () =>
            window.panoptly.on.parkedTrayUpdate((d) => setParkedCells(d.cells)),
        [],
    );
    useEffect(() => window.panoptly.on.statsUpdate((d) => setStats(d)), []);
    // RAM-usage alert. The memory governor's auto-park sends the same channel with a flag.
    useEffect(() => window.panoptly.on.memWarning((d) => {
        if (d.autoParked) {
            toast.warning(
                `Memory governor parked a cell to ease memory pressure (${(d.ramMb / 1024).toFixed(1)} GB). Restore it from the parked tray when ready.`,
            );
        } else {
            toast.warning(
                `High memory use: ${(d.ramMb / 1024).toFixed(1)} GB (past your ${(d.thresholdMb / 1024).toFixed(1)} GB warning). Consider parking some cells.`,
            );
        }
    }), []);
    useEffect(
        () =>
            window.panoptly.on.cellStatsUpdate((d) =>
                setCellStats(
                    new Map(d.stats.map((s) => [s.slotIndex, {ramMb: s.ramMb, cpuPercent: s.cpuPercent}])),
                ),
            ),
        [],
    );
    // After any restore (Open Workspace / Ctrl+O / reopen named / auto-restore),
    // main reports proxies whose password isn't on this machine (a shared file);
    // prompt to re-enter them.
    useEffect(
        () => window.panoptly.on.proxyMissingCreds((needs) => setCredNeeds(needs)),
        [],
    );

    // Surface otherwise-silent boot conditions: a settings file that was
    // reset because it couldn't be read (a one-time startup toast), and a missing
    // OS credential store (held in state and shown contextually in the
    // missing-creds dialog, not as a blocking startup toast).
    useEffect(() => {
        window.panoptly
            .getStartupNotices()
            .then((n) => {
                setCredStoreUnavailable(n.credStoreUnavailable);
                for (const t of startupNoticeToasts(n))
                    toast[t.kind](
                        t.message,
                        t.description ? {description: t.description} : undefined,
                    );
            })
            .catch(() => {});
    }, []);

    // ── Derived state ──────────────────────────────────────────────────────

    // Memoized — gridState.cells only changes on GRID_STATE_UPDATE, not on hover/resize
    const cellMap = useMemo(
        () =>
            new Map<number, CellInfo>(
                gridState.cells.map((c) => [c.slotIndex, c]),
            ),
        [gridState.cells],
    );
    // Searchable rows for the toolbar live-search dropdown (active cells only).
    const searchCells = useMemo(
        () => buildSearchRows(gridState.cells, navStates, proxyVerified),
        [gridState.cells, navStates, proxyVerified],
    );

    // Status summary counts — derived from the authoritative grid state, which
    // main pushes on every status change (including park/restore). Only count
    // slots with an active WebContentsView (state === 'live').
    const liveCells = [...cellMap.values()].filter((c) => c.state === 'live');
    const statusCounts = {
        live: liveCells.filter((c) => c.status === 'live').length,
        loading: liveCells.filter((c) => c.status === 'loading').length,
        // Idle = not-yet-launched placeholder cells (configured, no URL yet).
        // C×R is no longer a capacity, so idle is no longer "empty grid slots".
        idle: gridState.cells.filter((c) => c.state === 'placeholder').length,
        dead: liveCells.filter((c) => c.status === 'dead' || c.status === 'error')
            .length,
        // A crashed renderer is its own headline (distinct from a failed
        // load); a crashed cell keeps state='live' but status='crashed'.
        crashed: countCrashed(liveCells),
        // Proxy-health is its own signal, not folded into browser-load.
        proxyDead: countProxyDead(liveCells, proxyVerified),
        // Dormant cells set aside in the rail (design's "⏸ N parked").
        parked: parkedCells.length,
    };
    // Drives the always-visible bulk Mute toggle in the toolbar.
    const anyMuted = liveCells.some((c) => c.muted);

    // ── Actions ────────────────────────────────────────────────────────────

    // Imperative grid resize used by the shell (the row/column steppers and menu).
    // Clamps to valid bounds and pushes to the main process.
    const setGridSize = useCallback((rows: number, cols: number): void => {
        const r = Math.max(1, Math.min(rows || DEFAULT_ROWS, 20));
        const c = Math.max(1, Math.min(cols || DEFAULT_COLS, 30));
        window.panoptly.grid.setSize(r, c);
        setLastGrid(r, c);
    }, []);

    // Restore the last grid size on mount (takes precedence over the default).
    useEffect(() => {
        const g = getLastGrid();
        if (g) setGridSize(g.rows, g.cols);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Auto-restore: pull the auto-saved last session (main returns
    // null when the setting is off) and bring its cells back **parked / dormant**
    // — nothing auto-navigates or spends proxy bandwidth on startup. This matches
    // manual Load Session and the documented promise; the user remounts the cells
    // they want from the parked tray. Routed through restoreSessionFile in main
    // (session.restore), which sets the grid + parks every cell.
    // Guarded by sessionStorage so a dev HMR reload doesn't re-restore.
    useEffect(() => {
        if (sessionStorage.getItem('panoptly.autorestored')) return;
        sessionStorage.setItem('panoptly.autorestored', '1');
        void (async () => {
            const file = await window.panoptly.session.getLast();
            const cells = file?.cells.filter((c) => c.proxy?.raw || c.url) ?? [];
            if (!file || cells.length === 0) return;
            // Weights are vestigial (no drag-to-resize) — only the dimensions
            // matter now; C×R is the per-screen window.
            setGridSize(file.layout.rowWeights.length, file.layout.columnWeights.length);
            await window.panoptly.session.restore(file);
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Apply the Cells sheet. The reconciliation (edit-in-place + append, never
    // delete, untouched proxy keeps its creds) is the pure planGridEdits planner
    // (unit-tested); here we just dispatch each action over IPC. Relaunch/append
    // go through the staggered batch (launch concurrency/delay from Settings).
    const handleApplyGrid = useCallback(
        (lines: ImportEditLine[], opts: ImportOptions): void => {
            if (opts.mode === 'manual') setGridSize(opts.rows, opts.cols);
            const snapshot: GridCellSnapshot[] = gridState.cells.map((c) => ({
                slotIndex: c.slotIndex,
                label: c.label ?? '',
                proxyRaw: c.proxy?.raw ?? '',
                url: navStates.get(c.slotIndex)?.url ?? c.url ?? '',
                isLive: c.state === 'live',
            }));
            const launchItems: {slotIndex: number; proxyLine: string; url: string}[] = [];
            const recent = (u: string): void => { if (u && u !== 'about:blank') pushRecentUrl(u); };

            for (const a of planGridEdits(lines, snapshot)) {
                if (a.kind === 'rename') void window.panoptly.cell.setLabel(a.slotIndex, a.label);
                else if (a.kind === 'navigate') { void window.panoptly.cell.loadUrl(a.slotIndex, a.url); recent(a.url); }
                else if (a.kind === 'relaunch') { launchItems.push({slotIndex: a.slotIndex, proxyLine: a.proxyLine, url: a.url}); recent(a.url); }
                else if (a.kind === 'append-launch') {
                    launchItems.push({slotIndex: a.slotIndex, proxyLine: a.proxyLine, url: a.url}); recent(a.url);
                    if (a.label) void window.panoptly.cell.setLabel(a.slotIndex, a.label);
                } else {
                    void window.panoptly.cell.createPlaceholder({
                        slotIndex: a.slotIndex,
                        proxyLine: a.proxyLine || undefined,
                        label: a.label || undefined,
                    });
                }
            }

            if (launchItems.length > 0) {
                window.panoptly.launchBatch({
                    items: launchItems,
                    concurrency: appSettings.launchConcurrency,
                    delayMs: appSettings.launchDelayMs,
                });
                // A no-proxy LAUNCH sends a cell out on the real IP; warn once.
                if (!hasUsableProxy(launchItems.map((it) => it.proxyLine)) && !noProxyWarnedRef.current) {
                    noProxyWarnedRef.current = true;
                    toast.warning('Launched without a proxy', {
                        description: 'Every cell uses your real IP. Add a proxy after each URL to route them.',
                    });
                }
            }
        },
        [appSettings, setGridSize, gridState.cells, navStates],
    );

    const openImport = useCallback(async () => {
        await window.panoptly.hideCells();
        setImportOpen(true);
    }, []);

    const closeImport = useCallback(() => {
        setImportOpen(false);
        void window.panoptly.showCells();
    }, []);

    // ── Quick-add cells (empty pad +, Ctrl+Enter) ───────────────────────────
    // New cells APPEND at the end of the display order (one past the highest slot
    // index), so they never drop into a closed gap. Cells pack forward on close.
    const appendBase = useCallback((): number => {
        const order = gridState.cells.map((c) => c.slotIndex);
        return order.length ? Math.max(...order) + 1 : 0;
    }, [gridState.cells]);
    // Add one empty cell: a placeholder with a default name and no URL / proxy.
    // Focus it so the inspector targets it for editing (set its URL / proxy there).
    const addCell = useCallback((): void => {
        const slot = appendBase();
        const n = gridState.cells.length + 1; // its 1-based display position
        void window.panoptly.cell.createPlaceholder({ slotIndex: slot, label: `Cell ${n}` });
        setFocusedSlot(slot);
    }, [appendBase, gridState.cells.length]);
    // Add a whole row (C empty cells) at the end in one go.
    const addRow = useCallback((): void => {
        const base = appendBase();
        const n = gridState.cells.length;
        for (let k = 0; k < gridState.cols; k++) {
            void window.panoptly.cell.createPlaceholder({ slotIndex: base + k, label: `Cell ${n + 1 + k}` });
        }
        setFocusedSlot(base);
    }, [appendBase, gridState.cells.length, gridState.cols]);
    // Ctrl/Cmd+Enter adds a cell; Ctrl/Cmd+Shift+Enter adds a row.
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => {
            const t = e.target as HTMLElement | null;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                if (e.shiftKey) addRow();
                else addCell();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [addCell, addRow]);

    // ── Grid select mode (bulk actions) ─────────────────────────────────────
    const exitSelectMode = useCallback((): void => {
        setSelectMode(false);
        setSelectedSlots(new Set());
        setSelectPick(null);
    }, []);

    const toggleSelectMode = useCallback((): void => {
        setSelectMode((on) => {
            if (on) {
                setSelectedSlots(new Set());
                setSelectPick(null);
            }
            return !on;
        });
    }, []);

    const toggleSelectSlot = useCallback((i: number): void => {
        setSelectPick(null);
        setSelectedSlots((prev) => {
            const next = new Set(prev);
            if (next.has(i)) next.delete(i);
            else next.add(i);
            return next;
        });
    }, []);
    const setSelectSlots = useCallback((slots: Set<number>): void => {
        setSelectPick(null);
        setSelectedSlots(slots);
    }, []);

    const applySelectPick = useCallback(
        (key: SelectPick): void => {
            const sel = new Set<number>();
            for (const c of gridState.cells) {
                const ok =
                    key === 'all'
                        ? c.state !== 'empty'
                        : key === 'live'
                          ? c.status === 'live'
                          : key === 'dead'
                            ? c.status === 'dead' || c.status === 'error'
                            : key === 'crashed'
                              ? c.status === 'crashed'
                              : !!c.muted;
                if (ok) sel.add(c.slotIndex);
            }
            setSelectedSlots(sel);
            setSelectPick(key);
        },
        [gridState.cells],
    );

    const bulkSelected = useCallback((fn: (i: number) => void): void => selectedSlots.forEach(fn), [selectedSlots]);
    const bulkReload = useCallback(() => bulkSelected((i) => void window.panoptly.cell.reload(i, 'normal')), [bulkSelected]);
    const bulkMute = useCallback(() => bulkSelected((i) => void window.panoptly.cell.setMuted(i, true)), [bulkSelected]);
    const bulkVerify = useCallback(() => bulkSelected((i) => void window.panoptly.cell.verify(i)), [bulkSelected]);
    const bulkPark = useCallback(() => {
        bulkSelected((i) => void window.panoptly.cell.park(i));
        exitSelectMode();
    }, [bulkSelected, exitSelectMode]);
    const bulkClose = useCallback(() => {
        bulkSelected((i) => void window.panoptly.cell.close(i));
        exitSelectMode();
    }, [bulkSelected, exitSelectMode]);

    // Select mode acts on grid tiles (Grid + Split); entering Table exits it
    // (the table has its own row-checkbox selection).
    useEffect(() => {
        if (viewMode === 'table') exitSelectMode();
    }, [viewMode, exitSelectMode]);

    // ── First-run starter ───────────────────────────────────────────────────

    const markOnboardingSeen = useCallback((): void => {
        setAppSettings((s) => ({...s, onboardingSeen: true}));
        void window.panoptly.settings.set({onboardingSeen: true});
    }, []);

    const openStarter = useCallback(async () => {
        await window.panoptly.hideCells();
        setStarterOpen(true);
    }, []);

    const dismissStarter = useCallback((): void => {
        markOnboardingSeen();
        setStarterOpen(false);
        void window.panoptly.showCells();
    }, [markOnboardingSeen]);

    const starterSameUrl = useCallback((): void => {
        // The first two starter cards both open the Import sheet. A dedicated
        // "same URL across all cells" broadcast has no home post-restructure — TODO.
        markOnboardingSeen();
        setStarterOpen(false);
        setImportOpen(true); // cells already hidden by the starter
    }, [markOnboardingSeen]);

    const starterUrlList = useCallback((): void => {
        markOnboardingSeen();
        setStarterOpen(false);
        setImportOpen(true); // cells already hidden by the starter
    }, [markOnboardingSeen]);

    const starterSetupProxies = useCallback((): void => {
        // The "set up proxies" starter card: close it, open the rail, and
        // guide the user to create a proxy pool there.
        dismissStarter();
        setRailCollapsed(false);
        toast.info('Create a proxy pool in the left sidebar: Proxy Pools, then New pool');
    }, [dismissStarter]);

    // Apply to Grid — same stagger strategy; navigate-only rows still fire instantly
    const handleApply = useCallback(
        (rows: RowEntry[]): void => {
            const toLaunch: {
                slotIndex: number;
                proxyLine: string;
                url: string;
            }[] = [];

            for (const row of rows) {
                if (row.proxy?.valid) {
                    toLaunch.push({
                        slotIndex: row.slotIndex,
                        proxyLine: row.proxy.raw,
                        url: row.url || 'about:blank',
                    });
                } else if (row.url) {
                    const state = cellMap.get(row.slotIndex)?.state;
                    if (!state || state === 'empty')
                        toLaunch.push({
                            slotIndex: row.slotIndex,
                            proxyLine: '',
                            url: row.url,
                        });
                    else window.panoptly.cell.loadUrl(row.slotIndex, row.url);
                }
            }

            if (toLaunch.length > 0) {
                window.panoptly.launchBatch({
                    items: toLaunch,
                    concurrency: appSettings.launchConcurrency,
                    delayMs: appSettings.launchDelayMs,
                });
            }
        },
        [cellMap, appSettings],
    );

    // ── Export (wired from File menu → ConfigPanel) ─────────────────────────

    // The Export Results write is owned by ConfigPanel (it holds the row data);
    // it registers a spec-based handler here, which the Export Results modal and
    // the legacy `export:trigger` IPC both drive.
    const exportHandlerRef = useRef<((spec: ResultsExportSpec) => void) | null>(
        null,
    );

    const registerExport = useCallback(
        (fn: ((spec: ResultsExportSpec) => void) | null): void => {
            exportHandlerRef.current = fn;
        },
        [],
    );

    const handleExportResults = useCallback((spec: ResultsExportSpec): void => {
        if (!exportHandlerRef.current) {
            toast.error('Open the Config panel (Advanced) to export results');
            return;
        }
        exportHandlerRef.current(spec);
    }, []);

    // "Copy exit IPs" quick action — small (IPs only), so clipboard is fine even
    // though the full results table is save-to-file only. Read through a ref so the
    // handler is stable (the native-menu IPC listener subscribes once). App owns the
    // verification data, so this works whether or not the config panel is open.
    const copyIpsRef = useRef<{ slots: number[]; verified: Map<number, CellProxyVerifiedPayload> }>({
        slots: [],
        verified: new Map(),
    });
    copyIpsRef.current = { slots: liveCells.map((c) => c.slotIndex), verified: proxyVerified };

    const handleCopyIps = useCallback((): void => {
        const { slots, verified } = copyIpsRef.current;
        const lines: string[] = [];
        for (const slot of slots) {
            const v = verified.get(slot);
            if (v && !v.dead && v.ip) lines.push(`${v.ip}\t${v.geo}`);
        }
        if (lines.length === 0) {
            toast.error('No verified IPs to copy');
            return;
        }
        void navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
        toast.success(`Copied ${lines.length} IP${lines.length !== 1 ? 's' : ''} to clipboard`);
    }, []);

    // Legacy `export:trigger` tokens (native/test) → a full-column spec, plus the
    // native "Copy exit IPs" item (copy-ips token).
    useEffect(
        () =>
            window.panoptly.on.triggerExport((f) => {
                if (f === COPY_IPS_TOKEN) {
                    handleCopyIps();
                    return;
                }
                const fmt: ExportFormat = f as ExportFormat;
                const format = fmt.startsWith('json') ? 'json' : fmt.startsWith('tsv') ? 'tsv' : 'csv';
                handleExportResults({ columns: ALL_RESULT_COLUMNS, format, liveOnly: fmt === 'csv-live' });
            }),
        [handleExportResults, handleCopyIps],
    );

    // Native File menu → open the export modals (mirrors the renderer File menu).
    useEffect(() => window.panoptly.on.openExportWorkspace(() => setExportWsOpen(true)), []);
    useEffect(() => window.panoptly.on.openExportResults(() => setExportResultsOpen(true)), []);

    const saveSettings = useCallback((next: AppSettings): void => {
        setAppSettings(next);
        void window.panoptly.settings.set(next);
        closeSettings();
    }, [closeSettings]);

    const changeViewMode = useCallback((next: ViewMode): void => {
        setViewMode(next);
        persistViewMode(next);
        // Picking Grid re-opens the inspector.
        if (next === 'grid') setInspectorCollapsed(false);
        // Cell inset is synced by the panel-height effect above.
    }, []);

    // Split divider: drag to set splitRatio (the table pane's share of the
    // content area). Resends panel.setHeight live so the native grid tracks the
    // cursor; the panel-height effect reconciles after commit. Persist on release.
    const splitDragRef = useRef<{startY: number; startRatio: number} | null>(null);
    const startSplitDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            const avail = Math.max(1, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT);
            splitDragRef.current = {startY: e.clientY, startRatio: splitRatio};
            let last = splitRatio;
            const onMove = (ev: MouseEvent): void => {
                if (!splitDragRef.current) return;
                const dy = ev.clientY - splitDragRef.current.startY;
                const r = clampSplitRatio(splitDragRef.current.startRatio + dy / avail);
                last = r;
                setSplitRatio(r);
                window.panoptly.panel.setHeight(Math.round(avail * r));
            };
            const onUp = (): void => {
                splitDragRef.current = null;
                persistSplitRatio(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [height, splitRatio],
    );
    // Keyboard resize for the split divider (role="separator").
    const nudgeSplit = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 0.02;
            const PAGE = 0.08;
            let next: number | null = null;
            if (e.key === 'ArrowUp') next = splitRatio - STEP;
            else if (e.key === 'ArrowDown') next = splitRatio + STEP;
            else if (e.key === 'PageUp') next = splitRatio - PAGE;
            else if (e.key === 'PageDown') next = splitRatio + PAGE;
            else if (e.key === 'Home') next = SPLIT_RATIO_MIN;
            else if (e.key === 'End') next = SPLIT_RATIO_MAX;
            if (next === null) return;
            e.preventDefault();
            const clamped = clampSplitRatio(next);
            setSplitRatio(clamped);
            persistSplitRatio(clamped);
        },
        [splitRatio],
    );

    // ── Rail / inspector horizontal resize (drag the inner edge) ────────────
    const railDragRef = useRef<{startX: number; startW: number} | null>(null);
    const startRailDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            railDragRef.current = {startX: e.clientX, startW: railSize};
            let last = railSize;
            const onMove = (ev: MouseEvent): void => {
                if (!railDragRef.current) return;
                last = clampRailWidth(railDragRef.current.startW + (ev.clientX - railDragRef.current.startX));
                setRailSize(last);
            };
            const onUp = (): void => {
                railDragRef.current = null;
                persistRailWidth(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [railSize],
    );
    const inspectorDragRef = useRef<{startX: number; startW: number} | null>(null);
    const startInspectorDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            inspectorDragRef.current = {startX: e.clientX, startW: inspectorSize};
            let last = inspectorSize;
            const onMove = (ev: MouseEvent): void => {
                if (!inspectorDragRef.current) return;
                // Inspector hugs the right edge: dragging its handle left grows it.
                last = clampInspectorWidth(inspectorDragRef.current.startW - (ev.clientX - inspectorDragRef.current.startX));
                setInspectorSize(last);
            };
            const onUp = (): void => {
                inspectorDragRef.current = null;
                persistInspectorWidth(last);
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [inspectorSize],
    );
    const nudgeRail = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 8;
            let next: number | null = null;
            if (e.key === 'ArrowLeft') next = railSize - STEP;
            else if (e.key === 'ArrowRight') next = railSize + STEP;
            else if (e.key === 'Home') next = RAIL_WIDTH_MIN;
            else if (e.key === 'End') next = RAIL_WIDTH_MAX;
            if (next === null) return;
            e.preventDefault();
            const w = clampRailWidth(next);
            setRailSize(w);
            persistRailWidth(w);
        },
        [railSize],
    );
    const nudgeInspector = useCallback(
        (e: React.KeyboardEvent): void => {
            const STEP = 8;
            let next: number | null = null;
            // Left grows the right-hugging inspector; right shrinks it.
            if (e.key === 'ArrowLeft') next = inspectorSize + STEP;
            else if (e.key === 'ArrowRight') next = inspectorSize - STEP;
            else if (e.key === 'Home') next = INSPECTOR_WIDTH_MIN;
            else if (e.key === 'End') next = INSPECTOR_WIDTH_MAX;
            if (next === null) return;
            e.preventDefault();
            const w = clampInspectorWidth(next);
            setInspectorSize(w);
            persistInspectorWidth(w);
        },
        [inspectorSize],
    );

    const startDrag = useCallback(
        (e: React.MouseEvent): void => {
            e.preventDefault();
            const currentH = panelHeightOverride ?? CONFIG_PANEL_HEIGHT;
            dragRef.current = {startY: e.clientY, startH: currentH};
            let lastH = currentH;
            const onMove = (ev: MouseEvent): void => {
                if (!dragRef.current) return;
                const newH = Math.max(
                    80,
                    Math.min(
                        dragRef.current.startH +
                            (ev.clientY - dragRef.current.startY),
                        height - CHROME_HEIGHT - 100,
                    ),
                );
                lastH = newH;
                setPanelHeightOverride(newH);
                window.panoptly.panel.setHeight(newH);
            };
            const onUp = (): void => {
                dragRef.current = null;
                persistPanelHeight(lastH); // persist once at drag end
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        },
        [panelHeightOverride, height],
    );

    // Keyboard resize for the panel separator. Mirrors the drag clamp;
    // Arrow = fine step, PageUp/Down = coarse, Home/End = min/max.
    const clampPanelHeight = useCallback(
        (h: number): number => Math.max(80, Math.min(h, height - CHROME_HEIGHT - 100)),
        [height],
    );
    const nudgePanel = useCallback(
        (e: React.KeyboardEvent): void => {
            const FINE = 24;
            const COARSE = 96;
            const cur = panelHeightOverride ?? CONFIG_PANEL_HEIGHT;
            let next: number | null = null;
            if (e.key === 'ArrowUp') next = cur - FINE;
            else if (e.key === 'ArrowDown') next = cur + FINE;
            else if (e.key === 'PageUp') next = cur - COARSE;
            else if (e.key === 'PageDown') next = cur + COARSE;
            else if (e.key === 'Home') next = 80;
            else if (e.key === 'End') next = height - CHROME_HEIGHT - 100;
            if (next === null) return;
            e.preventDefault();
            const clamped = clampPanelHeight(next);
            setPanelHeightOverride(clamped);
            window.panoptly.panel.setHeight(clamped);
            persistPanelHeight(clamped);
        },
        [panelHeightOverride, height, clampPanelHeight],
    );

    // ── Layout ─────────────────────────────────────────────────────────────

    // Table view is a full-area swap: the panel fills the whole content area
    // (pushing the DOM grid off-screen), and the native cell views are detached
    // via hideCells while it's shown (see the tableOpen effect above) so they
    // can't composite over the table. Split view sizes the panel to the table
    // pane (splitTablePaneHeight) and keeps the cells live below the divider.
    // panelHeightOverride / CONFIG_PANEL_HEIGHT are now vestigial.
    const currentPanelHeight = tableOpen
        ? Math.max(0, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT)
        : splitTablePaneHeight;
    // Select mode reserves a bottom inset for the bulk-action bar (grid view only).
    const bottomInset = STATUS_BAR_HEIGHT + (selectMode ? BULK_BAR_HEIGHT : 0) + (govExpanded ? GOV_PANEL_HEIGHT : 0);
    const cellAreaHeight = height - CHROME_HEIGHT - currentPanelHeight - bottomInset;
    // The grid-top band (matching main's getSlotRects) reserves room for the split
    // divider whenever a panel is visible, so the divider never overlaps a cell.
    const gridTopOffset =
        (panelVisible ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;

    const railWidth = railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : railSize;
    const inspectorWidth = inspectorCollapsed ? SIDEBAR_COLLAPSED_WIDTH : inspectorSize;
    // Cells that exist (active + placeholders), packed in display order (main
    // emits them sorted, gaps removed). C×R is just the window; the tail is pads.
    const cellCount = gridState.cells.length;
    // Reserve a strip (+ spacing) for the pager / snap indicator; subtract the
    // SAME gutter main uses so the DOM tiles and native views stay aligned.
    const sg = scrollGutter(gridSizing.mode, gridSizing.dir, cellCount, gridState.cols, gridState.rows, GRID_PAGER_THICKNESS, GRID_SCROLLBAR_THICKNESS, GRID_SCROLL_GAP);
    const gridAreaW = width - GRID_OUTER_PAD * 2 - railWidth - inspectorWidth - sg.right;
    const gridAreaH = cellAreaHeight - gridTopOffset - GRID_OUTER_PAD - sg.bottom;

    // Single source of truth shared with main (computeGridLayout). A cell is
    // shown whole or hidden (native views can't be clipped); off-page (Pages) /
    // scrolled-off (Snap-scroll) cells come back visible:false and don't render.
    const horiz = gridSizing.dir === 'horizontal';
    const gridLayoutResult = computeGridLayout({
        mode: gridSizing.mode,
        dir: gridSizing.dir,
        cols: gridState.cols,
        rows: gridState.rows,
        count: cellCount,
        gap: gridState.gap,
        areaW: gridAreaW,
        areaH: gridAreaH,
        page: gridPage,
        scroll: horiz ? gridScroll.left : gridScroll.top,
    });
    const slotRects = gridLayoutResult.cells;
    const pageCount = gridLayoutResult.pageCount;
    const curPage = gridLayoutResult.page;
    const gridScrollable = gridSizing.mode === 'scroll' && gridLayoutResult.scrollable;
    // Snap step = one whole line (tile + gap) along the active scroll axis.
    const scrollStep = (horiz ? gridLayoutResult.colW : gridLayoutResult.rowH) + gridState.gap;
    const scrollMax = horiz
        ? Math.max(0, gridLayoutResult.contentW - gridAreaW)
        : Math.max(0, gridLayoutResult.contentH - gridAreaH);
    const curScroll = horiz ? gridScroll.left : gridScroll.top;

    // Apply a clamped scroll offset along the active axis (reports to main so the
    // native views follow). The cross axis is always 0 in Snap-scroll.
    const applyScroll = (next: number): void => {
        const v = Math.min(scrollMax, Math.max(0, next));
        if (v === curScroll) return;
        const off = horiz ? {left: v, top: 0} : {left: 0, top: v};
        setGridScroll(off);
        void window.panoptly.grid.setScroll(off.left, off.top);
    };
    // Step one whole line in the scroll direction (wheel notch / arrow key) —
    // a discrete snap, not an animated scroll.
    const stepScroll = (dir: 1 | -1): void => {
        if (scrollStep <= 0) return;
        applyScroll((Math.round(curScroll / scrollStep) + dir) * scrollStep);
    };
    // Snap-scroll wheel: one notch = one whole line, instantly. Throttled so a
    // single trackpad flick doesn't skip several lines.
    const onGridWheel = (e: React.WheelEvent): void => {
        if (!gridScrollable) return;
        const d = horiz ? e.deltaX || e.deltaY : e.deltaY;
        if (d === 0) return;
        e.preventDefault();
        const now = Date.now();
        if (now - wheelTsRef.current < 70) return;
        wheelTsRef.current = now;
        stepScroll(d > 0 ? 1 : -1);
    };

    // Bottom status bar data (governor awake/total + failed cells).
    const liveCount = gridState.cells.filter((c) => c.state === 'live').length;
    const failedSlots = gridState.cells
        .filter((c) => c.status === 'dead' || c.status === 'error' || c.status === 'crashed')
        .map((c) => c.slotIndex);

    // The right inspector reflects the focused (last-clicked) cell.
    const fInfo = cellMap.get(focusedSlot);
    const inspectorCell =
        fInfo && fInfo.state === 'live'
            ? {
                  slotIndex: focusedSlot,
                  isLive: true,
                  status: fInfo.status,
                  url: navStates.get(focusedSlot)?.url,
                  navState: navStates.get(focusedSlot),
                  proxyVerified: proxyVerified.get(focusedSlot),
                  proxy: fInfo.proxy,
                  hasProxy: !!fInfo.proxy?.raw,
                  muted: fInfo.muted ?? false,
                  soloed: soloedSlot === focusedSlot,
                  isLeader: mirror.leaderSlot === focusedSlot,
                  persistent: fInfo.persistent ?? false,
                  override: fInfo.override,
              }
            : fInfo && fInfo.state === 'placeholder'
            ? {
                  slotIndex: focusedSlot,
                  isLive: false,
                  isPlaceholder: true,
                  status: 'idle' as const,
                  url: fInfo.url,
                  proxy: fInfo.proxy,
                  hasProxy: !!fInfo.proxy?.raw,
                  muted: false,
                  soloed: false,
                  isLeader: false,
                  label: fInfo.label,
              }
            : fInfo && fInfo.state === 'parked'
            ? {
                  slotIndex: focusedSlot,
                  isLive: false,
                  isParked: true,
                  status: 'idle' as const,
                  parkReason: fInfo.parkReason,
                  partition: fInfo.partition,
                  proxy: fInfo.proxy,
                  hasProxy: !!fInfo.proxy?.raw,
                  muted: false,
                  soloed: false,
                  isLeader: false,
                  label: fInfo.label,
              }
            : null;
    const inspectorLocationLabel = locationId ? findLocation(locationId)?.label : undefined;

    // Reset the grid — close every cell + placeholder ONLY. Nothing else is
    // touched: not the workspace name, settings, parked cells, or saved sessions.
    // (The focus-clamp effect re-points the inspector once the cells are gone.)
    const doResetGrid = useCallback((): void => {
        void window.panoptly.closeAll();
        setResetConfirmOpen(false);
    }, []);

    // ── Parked-cell actions (keep-in-place) ──────────────────────────────────
    // Activate remounts a parked cell into its own slot; Delete drops its saved
    // session after a short Undo window (the parked tile stays until the timer
    // fires, so Undo just cancels the pending destroy).
    const parkedDeleteTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const onActivateParked = useCallback((slotIndex: number, partition?: string): void => {
        if (!partition) return;
        void window.panoptly.parked.remount(partition, slotIndex);
    }, []);
    const onDeleteParked = useCallback((partition?: string): void => {
        if (!partition || parkedDeleteTimers.current.has(partition)) return;
        const id = setTimeout(() => {
            parkedDeleteTimers.current.delete(partition);
            void window.panoptly.parked.destroy(partition);
        }, 6000);
        parkedDeleteTimers.current.set(partition, id);
        toast.warning('Parked cell deleted', {
            duration: 6000,
            action: {
                label: 'Undo',
                onClick: () => {
                    const t = parkedDeleteTimers.current.get(partition);
                    if (t) { clearTimeout(t); parkedDeleteTimers.current.delete(partition); }
                },
            },
        });
    }, []);

    // Bulk parked actions (the Launch-button dropdown). Activate remounts every
    // parked cell into its own slot, staggered so the main process spawns one
    // native view at a time. Delete drops them all after one shared Undo window.
    const onActivateAllParked = useCallback((): void => {
        const parked = gridState.cells.filter((c) => c.state === 'parked' && c.partition);
        parked.forEach((c, i) => {
            const fire = (): void => void window.panoptly.parked.remount(c.partition as string, c.slotIndex);
            if (i === 0) fire(); else setTimeout(fire, i * 90);
        });
    }, [gridState]);
    const onDeleteAllParked = useCallback((): void => {
        const partitions = gridState.cells
            .filter((c) => c.state === 'parked' && c.partition)
            .map((c) => c.partition as string)
            .filter((p) => !parkedDeleteTimers.current.has(p));
        if (partitions.length === 0) return;
        partitions.forEach((p) => {
            const id = setTimeout(() => {
                parkedDeleteTimers.current.delete(p);
                void window.panoptly.parked.destroy(p);
            }, 6000);
            parkedDeleteTimers.current.set(p, id);
        });
        toast.warning(partitions.length === 1 ? 'Parked cell deleted' : `${partitions.length} parked cells deleted`, {
            duration: 6000,
            action: {
                label: 'Undo',
                onClick: () => partitions.forEach((p) => {
                    const t = parkedDeleteTimers.current.get(p);
                    if (t) { clearTimeout(t); parkedDeleteTimers.current.delete(p); }
                }),
            },
        });
    }, [gridState]);

    // The lead empty pad's quick-add (+) creates one empty cell inline (default
    // name, no URL / proxy), then focuses it for editing in the inspector. The
    // Import sheet stays the path for pasting many cells at once.
    const onQuickLaunch = (): void => { addCell(); };

    // One cell tile (solo + grid share this so the prop list lives once).
    const cellTile = (i: number, style: React.CSSProperties): JSX.Element => {
        const info = cellMap.get(i);
        return (
            <CellTile
                key={i}
                index={i}
                style={style}
                isLive={info?.state === 'live'}
                isPlaceholder={info?.state === 'placeholder'}
                isParked={info?.state === 'parked'}
                parkReason={info?.parkReason}
                onActivateParked={() => onActivateParked(i, info?.partition)}
                onDeleteParked={() => onDeleteParked(info?.partition)}
                placeholderUrl={info?.url}
                isHovered={hoveredSlot === i}
                soloed={soloedSlot === i}
                chromeVisible={chromeVisible}
                muted={info?.muted ?? false}
                label={info?.label}
                hasProxy={!!info?.proxy?.raw}
                proxyRaw={info?.proxy?.raw}
                navState={navStates.get(i)}
                proxyVerified={proxyVerified.get(i)}
                showHint={false}
                browserStatus={info?.status}
                loadError={info?.loadError}
                crashAttempt={info?.crashAttempt}
                crashMaxRetries={appSettings.crashMaxRetries}
                mirrorEnabled={mirror.enabled}
                isLeader={mirror.leaderSlot === i}
                onMakeLeader={() => onMakeLeader(i)}
                onHoverEnter={() => setHoveredSlot(i)}
                onHoverLeave={() => setHoveredSlot(null)}
                isFocused={focusedSlot === i}
                onFocus={() => setFocusedSlot(i)}
                onSelect={() => setFocusedSlot(i)}
                selecting={selectMode}
                isBulkSelected={selectedSlots.has(i)}
                onToggleSelect={() => toggleSelectSlot(i)}
                onKeyDown={handleCellKeyDown}
                cellLabel={cellLabel}
                mobile={(info?.override?.device ?? emulationMode) === 'mobile'}
                density={appSettings.cellDensity}
                proxyEnforce={appSettings.proxyEnforcementWarn}
                newCellLabelMode={appSettings.newCellLabelMode}
            />
        );
    };

    // One EMPTY pad — non-interactive padding; the lead pad (first after the last
    // active cell) carries a quick-launch (+) to add a browser inline.
    const emptyPad = (key: string, style: React.CSSProperties, lead: boolean): JSX.Element => (
        <div
            key={key}
            data-testid="empty-pad"
            data-lead={lead ? 'true' : 'false'}
            className={lead ? `${styles['grid__empty-pad']} ${styles['grid__empty-pad--lead']}` : styles['grid__empty-pad']}
            style={style}
        >
            {lead ? (
                <button type="button" className={styles['grid__quick-launch']} onClick={onQuickLaunch} aria-label="Add cell" title="Add a cell (Ctrl+Enter)">
                    <span className={styles['grid__quick-launch-plus']} aria-hidden>+</span>
                    <span className={styles['grid__quick-launch-text']}>Add cell</span>
                </button>
            ) : (
                <span aria-hidden>EMPTY</span>
            )}
        </div>
    );

    // Grid keyboard: Pages flips pages; Snap-scroll steps one whole
    // line. Ignores typing and cell-focused arrow nav (the roving grid owns
    // those); PageUp/PageDown always act. preventDefault only when it acts.
    gridNavRef.current = (e: KeyboardEvent): void => {
        if (soloedSlot !== null) return;
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        const inCell = !!t?.closest?.('[data-testid="cell-tile"]');
        const isArrow = e.key.startsWith('Arrow');
        if (inCell && isArrow) return; // roving cell nav owns arrows when a cell is focused
        if (gridSizing.mode === 'pages' && pageCount > 1) {
            const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown';
            const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp';
            if (fwd && curPage < pageCount - 1) { e.preventDefault(); changeGridPage(curPage + 1); }
            else if (back && curPage > 0) { e.preventDefault(); changeGridPage(curPage - 1); }
        } else if (gridScrollable) {
            const fwd = horiz ? e.key === 'ArrowRight' : e.key === 'ArrowDown' || e.key === 'PageDown';
            const back = horiz ? e.key === 'ArrowLeft' : e.key === 'ArrowUp' || e.key === 'PageUp';
            if (fwd) { e.preventDefault(); stepScroll(1); }
            else if (back) { e.preventDefault(); stepScroll(-1); }
        }
    };

    return (
        <div className={styles['app']} style={densityVars(appSettings.cellDensity)}>
                {/* ── App shell — title bar + command bar ─────────────────── */}
                <AppShell
                    rows={gridState.rows}
                    cols={gridState.cols}
                    setGridSize={setGridSize}
                    gridSizing={gridSizing}
                    onSetGridSizing={applyGridSizing}
                    workspaceName={workspaceName}
                    filterText={filterText}
                    onFilterText={onFilterText}
                    searchCells={searchCells}
                    onSearchSelect={onSearchSelect}
                    searchCommitted={searchCommitted}
                    onCommitSearch={() => setSearchCommitted(true)}
                    onClearSearch={clearSearch}
                    tableFilter={tableFilter}
                    onTableFilterChange={setTableFilter}
                    onOpenImport={() => void openImport()}
                    onResetGrid={() => setResetConfirmOpen(true)}
                    onActivateAllParked={onActivateAllParked}
                    onDeleteAllParked={onDeleteAllParked}
                    activeCells={gridState.cells.length}
                    selectMode={selectMode}
                    onToggleSelectMode={toggleSelectMode}
                    viewMode={viewMode}
                    onViewModeChange={changeViewMode}
                    showProxyLabels={showProxyLabels}
                    onToggleProxyLabels={() => setShowProxyLabels((s) => !s)}
                    chromeVisible={chromeVisible}
                    onToggleChrome={() => {
                        const next = !chromeVisible;
                        setChromeVisible(next);
                        void window.panoptly.setCellChromeVisible(next);
                    }}
                    columnToggles={columnToggles}
                    onToggleColumn={toggleTableColumn}
                    onReorderColumns={reorderTableColumns}
                    onResetTableColumns={resetTableColumns}
                    anyMuted={anyMuted}
                    onToggleMuteAll={() => {
                        if (anyMuted) {
                            void window.panoptly.unmuteAll();
                            toast('All live cells unmuted');
                        } else {
                            void window.panoptly.muteAll();
                            toast('All live cells muted', {
                                action: {
                                    label: 'Undo',
                                    onClick: () => void window.panoptly.unmuteAll(),
                                },
                            });
                        }
                    }}
                    mirrorEnabled={mirror.enabled}
                    mirrorLeaderSlot={mirror.leaderSlot}
                    liveCount={liveCells.length}
                    onToggleMirror={onToggleMirror}
                    onMirrorNav={(action) => void window.panoptly.mirror.nav({action})}
                    isMaximized={isMaximized}
                    isFullScreen={isFullScreen}
                    statusCounts={statusCounts}
                    openMenu={openMenu}
                    onMenuOpenChange={onMenuOpenChange}
                    switchMenu={switchMenu}
                    onOverlayOpenChange={overlayPresets}
                    onExportWorkspace={() => setExportWsOpen(true)}
                    onExportResults={() => setExportResultsOpen(true)}
                    onCopyIps={handleCopyIps}
                    openSettings={() => {
                        void openSettings();
                    }}
                    onNewSession={() => {
                        void window.panoptly.session.newSession();
                        setWorkspaceName('Untitled');
                        void openStarter();
                    }}
                    emulationMode={emulationMode}
                    onSetEmulationMode={(m) =>
                        void window.panoptly.settings.setEmulationMode(m)
                    }
                    viewportWidth={viewportWidth}
                    onSetViewportWidth={onSetViewportWidth}
                    locationId={locationId}
                    onSetLocation={onSetLocation}
                />

                {/* ── Left workspace rail ──────────────────────────────────── */}
                {railCollapsed ? (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            left: 0,
                            bottom: bottomInset,
                            width: SIDEBAR_COLLAPSED_WIDTH,
                            zIndex: 9,
                        }}
                    >
                        <RailReopenButton onClick={() => setRailCollapsed(false)} />
                    </div>
                ) : (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            left: 0,
                            bottom: bottomInset,
                            width: railSize,
                            zIndex: 9,
                        }}
                    >
                        <WorkspaceRail
                            proxyText={proxyText}
                            onProxyText={setProxyText}
                            onWorkspaceName={setWorkspaceName}
                            onCollapse={() => setRailCollapsed(true)}
                            onNewSession={() => {
                                void window.panoptly.session.newSession();
                                setWorkspaceName('Untitled');
                                void openStarter();
                            }}
                        />
                    </div>
                )}

                {/* ── Right inspector ──────────────────────────────────────── */}
                {inspectorCollapsed ? (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            right: 0,
                            bottom: bottomInset,
                            width: SIDEBAR_COLLAPSED_WIDTH,
                            zIndex: 9,
                        }}
                    >
                        <InspectorReopenButton onClick={() => setInspectorCollapsed(false)} />
                    </div>
                ) : (
                    <div
                        style={{
                            position: 'absolute',
                            top: CHROME_HEIGHT,
                            right: 0,
                            bottom: bottomInset,
                            width: inspectorSize,
                            zIndex: 9,
                        }}
                    >
                        <Inspector
                            cell={inspectorCell}
                            mirroring={mirror.enabled}
                            disableWebRtc={appSettings.disableWebRtc}
                            emulationMode={emulationMode}
                            viewportWidth={viewportWidth}
                            locationLabel={inspectorLocationLabel}
                            stats={cellStats.get(focusedSlot)}
                            onCollapse={() => setInspectorCollapsed(true)}
                            newCellLabelMode={appSettings.newCellLabelMode}
                            activeCellNameMode={appSettings.activeCellNameMode}
                            onActivateParked={onActivateParked}
                            onDeleteParked={onDeleteParked}
                        />
                    </div>
                )}

                {/* ── Side-panel resize handles (drag the inner edge) ───────── */}
                {!railCollapsed && (
                    <div
                        className={styles['side-resizer']}
                        style={{top: CHROME_HEIGHT, left: railSize - 7, bottom: bottomInset}}
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Resize the workspace rail"
                        aria-valuemin={RAIL_WIDTH_MIN}
                        aria-valuemax={RAIL_WIDTH_MAX}
                        aria-valuenow={railSize}
                        tabIndex={0}
                        title="Drag to resize the workspace rail"
                        onMouseDown={startRailDrag}
                        onKeyDown={nudgeRail}
                    >
                        <span className={styles['side-resizer__grip']} />
                    </div>
                )}
                {!inspectorCollapsed && (
                    <div
                        className={styles['side-resizer']}
                        style={{top: CHROME_HEIGHT, right: inspectorSize - 7, bottom: bottomInset}}
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Resize the inspector"
                        aria-valuemin={INSPECTOR_WIDTH_MIN}
                        aria-valuemax={INSPECTOR_WIDTH_MAX}
                        aria-valuenow={inspectorSize}
                        tabIndex={0}
                        title="Drag to resize the inspector"
                        onMouseDown={startInspectorDrag}
                        onKeyDown={nudgeInspector}
                    >
                        <span className={styles['side-resizer__grip']} />
                    </div>
                )}

                {/* ── Table pane (Table + Split views) ────────────────────── */}
                {panelVisible && (
                    <div
                        className={styles['table-panel']}
                        style={{
                            top: CHROME_HEIGHT,
                            left: railWidth,
                            right: inspectorWidth,
                            height: currentPanelHeight,
                            display: 'flex',
                            flexDirection: 'column',
                        }}
                    >
                        <TableView
                            totalSlots={gridState.rows * gridState.cols}
                            cells={gridState.cells}
                            navStates={navStates}
                            proxyVerified={proxyVerified}
                            cellStats={cellStats}
                            filterText={filterText}
                            filter={tableFilter}
                            onClearFilter={() => setFilterText('')}
                            hoveredSlot={hoveredSlot}
                            onHoverSlot={setHoveredSlot}
                            soloedSlot={soloedSlot}
                            onSelectCell={setFocusedSlot}
                            selectMode={selectMode}
                            selectedSlots={selectedSlots}
                            onToggleSlot={toggleSelectSlot}
                            onSetSlots={setSelectSlots}
                            columnWidths={tableColumns.widths}
                            onColumnWidth={(id, w) =>
                                setTableColumns((p) => ({...p, widths: {...p.widths, [id]: w}}))
                            }
                            onAddCell={addCell}
                            hiddenCols={hiddenTableCols}
                            colOrder={tableColOrder}
                        />
                        {/* ConfigPanel kept mounted but hidden purely for its side
                            effects (Export registration + the periodic re-verify
                            loop) until that logic is extracted and it can be deleted. */}
                        <div style={{display: 'none'}} aria-hidden>
                            <ConfigPanel
                                totalSlots={gridState.rows * gridState.cols}
                                cells={gridState.cells}
                                navStates={navStates}
                                proxyVerified={proxyVerified}
                                hoveredSlot={hoveredSlot}
                                onHoverSlot={setHoveredSlot}
                                onApply={handleApply}
                                onCloseCell={(slotIndex) =>
                                    window.panoptly.cell.close(slotIndex)
                                }
                                showProxyLabels={showProxyLabels}
                                soloedSlot={soloedSlot}
                                cellStats={cellStats}
                                tableColumns={tableColumns}
                                onTableColumnsChange={setTableColumns}
                                launchConcurrency={appSettings.launchConcurrency}
                                launchDelayMs={appSettings.launchDelayMs}
                                onRegisterExport={registerExport}
                            />
                        </div>
                    </div>
                )}

                {/* ── Split divider — drag (or arrow keys) to resize the panes ─ */}
                {splitOpen && (
                    <div
                        className={styles['split-divider']}
                        style={{
                            top: CHROME_HEIGHT + currentPanelHeight,
                            left: railWidth,
                            right: inspectorWidth,
                            height: GRID_DRAG_HANDLE_HEIGHT,
                        }}
                        role="separator"
                        aria-orientation="horizontal"
                        aria-label="Resize the table and grid panes"
                        aria-valuemin={Math.round(SPLIT_RATIO_MIN * 100)}
                        aria-valuemax={Math.round(SPLIT_RATIO_MAX * 100)}
                        aria-valuenow={Math.round(splitRatio * 100)}
                        tabIndex={0}
                        title="Drag to resize the table / grid split"
                        onMouseDown={startSplitDrag}
                        onKeyDown={nudgeSplit}
                    >
                        <span className={styles['split-divider__grip']} />
                    </div>
                )}

                {/* ── Grid overlay ─────────────────────────────────────────── */}
                {/* A labelled landmark for the cell grid; tiles use a
                    roving tabindex so Tab enters once and arrow keys move between
                    cells (handled per-tile via onKeyDown). */}
                <BottomStatusBar
                    stats={stats}
                    live={liveCount}
                    total={liveCount + parkedCells.length}
                    failed={failedSlots.length}
                    governorEnabled={appSettings.memGovernorEnabled}
                    maxAwakeCells={appSettings.memMaxAwakeCells}
                    failClosed={!appSettings.proxyFallbackDirect}
                    webrtcGuard={appSettings.disableWebRtc}
                    ramBudgetMb={appSettings.memRamWarnMb}
                    onRelaunchFailed={() => failedSlots.forEach((sl) => void window.panoptly.cell.reload(sl, 'normal'))}
                    expanded={govExpanded}
                    onToggle={() => setGovExpanded((v) => !v)}
                />

                {/* Grid select mode: bulk-action bar docked above the status bar. */}
                {selectMode && (
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: STATUS_BAR_HEIGHT,
                            height: BULK_BAR_HEIGHT,
                            zIndex: 12,
                        }}
                    >
                        <BulkActionBar
                            count={selectedSlots.size}
                            activePick={selectPick}
                            onPick={applySelectPick}
                            onReload={bulkReload}
                            onMute={bulkMute}
                            onVerify={bulkVerify}
                            onPark={bulkPark}
                            onClose={bulkClose}
                            onDone={exitSelectMode}
                        />
                    </div>
                )}

                {/* Full Table view replaces the grid entirely; rendering the grid
                    overlay there collapses it to ~0 height and its DOM cell tiles
                    (placeholders have no native view to hide) leak over the status
                    bar. Split view keeps the grid below the table, so only skip it
                    when the table is full-screen. */}
                {!tableOpen && (
                <div
                    className={styles['grid']}
                    style={{top: CHROME_HEIGHT + currentPanelHeight, left: railWidth, right: inspectorWidth, bottom: bottomInset}}
                    role="group"
                    aria-label="Cell grid, use arrow keys to move between cells"
                    onWheel={onGridWheel}
                >
                    {soloedSlot !== null && cellMap.get(soloedSlot)?.state === 'live'
                        ? cellTile(soloedSlot, {
                              position: 'absolute',
                              left: GRID_OUTER_PAD,
                              top: gridTopOffset,
                              right: GRID_OUTER_PAD,
                              bottom: GRID_OUTER_PAD,
                          })
                        : (
                            <>
                                {/* Real cells, packed in display order — the p-th
                                    rect hosts the p-th cell (gridState.cells is
                                    sorted, gaps removed, so a closed middle cell
                                    shifts the rest forward). Off-page / scrolled-off
                                    cells come back visible:false and don't render,
                                    in lock-step with main's native-view hiding. */}
                                {slotRects.map((rect, p) => {
                                    const info = gridState.cells[p];
                                    if (!rect.visible || !info) return null;
                                    const style: React.CSSProperties = {
                                        position: 'absolute',
                                        left: rect.x + GRID_OUTER_PAD,
                                        top: rect.y + gridTopOffset,
                                        width: rect.width,
                                        height: rect.height,
                                    };
                                    return cellTile(info.slotIndex, style);
                                })}
                                {/* Trailing EMPTY pads; the lead one carries the + . */}
                                {gridLayoutResult.empties.map((e) =>
                                    e.visible
                                        ? emptyPad(
                                              `empty-${e.index}`,
                                              {
                                                  position: 'absolute',
                                                  left: e.x + GRID_OUTER_PAD,
                                                  top: e.y + gridTopOffset,
                                                  width: e.width,
                                                  height: e.height,
                                              },
                                              e.index === gridLayoutResult.leadEmptyIndex,
                                          )
                                        : null,
                                )}
                            </>
                        )}

                    {/* Pager (Pages mode, >1 page) — axis-following, in the strip
                        reserved by scrollGutter so it never covers/touches a cell. */}
                    {soloedSlot === null && gridSizing.mode === 'pages' && pageCount > 1 && (
                        <GridPager
                            dir={gridSizing.dir}
                            page={curPage}
                            pageCount={pageCount}
                            onPage={changeGridPage}
                            topOffset={gridTopOffset}
                            areaW={gridAreaW}
                            areaH={gridAreaH}
                            thickness={GRID_PAGER_THICKNESS}
                            outerPad={GRID_OUTER_PAD}
                            gap={GRID_SCROLL_GAP}
                        />
                    )}

                    {/* Snap-scroll position indicator — a custom thumb (native cell
                        views can't host a real scrollbar). Lives in the outer pad. */}
                    {soloedSlot === null && gridScrollable && !horiz && (
                        <div className={styles['grid__scrollbar--vertical']} style={{top: gridTopOffset, height: gridAreaH}} aria-hidden>
                            <span
                                className={styles['grid__scrollbar-thumb']}
                                style={{
                                    top: `${(curScroll / gridLayoutResult.contentH) * 100}%`,
                                    height: `${(gridAreaH / gridLayoutResult.contentH) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                    {soloedSlot === null && gridScrollable && horiz && (
                        <div className={styles['grid__scrollbar--horizontal']} style={{left: GRID_OUTER_PAD, width: gridAreaW}} aria-hidden>
                            <span
                                className={styles['grid__scrollbar-thumb']}
                                style={{
                                    left: `${(curScroll / gridLayoutResult.contentW) * 100}%`,
                                    width: `${(gridAreaW / gridLayoutResult.contentW) * 100}%`,
                                }}
                            />
                        </div>
                    )}
                </div>
                )}

                {/* Parked cells now live in the left workspace rail. */}

                {/* ── Settings ─────────────────────────────────────────────── */}
                <SettingsDialog
                    open={settingsOpen}
                    initial={appSettings}
                    defaultIpEchoUrl={DEFAULT_IP_ECHO_URL}
                    onSave={saveSettings}
                    onClose={closeSettings}
                    initialTab={settingsTab}
                    themeMode={themeMode}
                    onToggleTheme={onToggleTheme}
                    credStoreUnavailable={credStoreUnavailable}
                    onOpenUserGuide={() => void openHelp()}
                />

                {/* ── Reset-grid confirmation ──────────────────────────────── */}
                <ResetGridDialog
                    open={resetConfirmOpen}
                    cellCount={gridState.cells.length}
                    onConfirm={doResetGrid}
                    onClose={() => setResetConfirmOpen(false)}
                />

                <ExportWorkspaceDialog open={exportWsOpen} onClose={() => setExportWsOpen(false)} />
                <ExportResultsDialog
                    open={exportResultsOpen}
                    onClose={() => setExportResultsOpen(false)}
                    onExport={handleExportResults}
                />

                {/* ── User guide ───────────────────────────────────────────── */}
                <HelpDialog open={helpOpen} onClose={closeHelp} />

                {/* ── Re-enter proxy passwords after a shared-workspace open ── */}
                <MissingCredsDialog needs={credNeeds} credStoreUnavailable={credStoreUnavailable} onClose={() => setCredNeeds([])} />

                {/* ── Open a list of URLs ──────────────────────────────────── */}
                <ImportSheet
                    open={importOpen}
                    onClose={closeImport}
                    gridRows={gridState.rows}
                    gridCols={gridState.cols}
                    existingCells={gridState.cells.map((c) => ({
                        label: c.label ?? '',
                        proxyLine: c.proxy?.raw ?? '',
                        url: navStates.get(c.slotIndex)?.url ?? c.url ?? '',
                    }))}
                    onApply={handleApplyGrid}
                />

                {/* ── First-run starter ────────────────────────────────────── */}
                <StarterDialog
                    open={starterOpen}
                    onDismiss={dismissStarter}
                    onSameUrl={starterSameUrl}
                    onImportList={starterUrlList}
                    onSetupProxies={starterSetupProxies}
                />

                {/* ── Toasts — bottom-right stack ──────────────────────────── */}
                <PanoptlyToaster />
        </div>
    );
}

