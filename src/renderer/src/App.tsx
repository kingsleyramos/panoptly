import React, {useEffect, useState, useCallback, useRef, useMemo} from 'react';
import './app.css';
import {toast, notifications} from './notifications/store';
import {type ThemeMode} from './theme/tokens';
import {densityVars} from '../../shared/density';
import {
    CHROME_HEIGHT,
    CONFIG_PANEL_HEIGHT,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_TOP_PAD,
    DEFAULT_APP_SETTINGS,
    SIDEBAR_COLLAPSED_WIDTH,
    STATUS_BAR_HEIGHT,
    BULK_BAR_HEIGHT,
    GOV_PANEL_HEIGHT,
} from '../../shared/constants';
import {useCellOverlay} from './hooks/useCellOverlay';
import {useGridKeyboardNav} from './hooks/useGridKeyboardNav';
import {useWindowChrome} from './hooks/useWindowChrome';
import {useCellServerState} from './hooks/useCellServerState';
import {useResourceStats} from './hooks/useResourceStats';
import {useSettingsHelpDialogs} from './hooks/useSettingsHelpDialogs';
import {useMirrorState} from './hooks/useMirrorState';
import {useSidePanels} from './hooks/useSidePanels';
import {useViewToggles} from './hooks/useViewToggles';
import {useEmulationState} from './hooks/useEmulationState';
import {useGridSizing} from './hooks/useGridSizing';
import {useSoloState} from './hooks/useSoloState';
import {useGridSearch} from './hooks/useGridSearch';
import {useExportDialogs} from './hooks/useExportDialogs';
import {useStartupNotices} from './hooks/useStartupNotices';
import {useGridSelection} from './hooks/useGridSelection';
import {useSplitDivider} from './hooks/useSplitDivider';
import {useTableColumns} from './hooks/useTableColumns';
import {AppOverlays} from './AppOverlays';
import {useLaunchProgress} from './hooks/useLaunchProgress';
import {ConfirmDialog} from './surfaces/ConfirmDialog';
import {CellGrid} from './cells/CellGrid';
import {
    getViewMode,
    setViewMode as persistViewMode,
    SPLIT_RATIO_MIN,
    SPLIT_RATIO_MAX,
    RAIL_WIDTH_MIN,
    RAIL_WIDTH_MAX,
    INSPECTOR_WIDTH_MIN,
    INSPECTOR_WIDTH_MAX,
    type ViewMode,
    getPanelHeight,
    setPanelHeight as persistPanelHeight,
    getLastGrid,
    setLastGrid,
    pushRecentUrl,
    applyWorkspaceUiState,
    type TableColumnPrefs,
} from './lib/uiState';
import {hasUsableProxy, planGridEdits, type ImportEditLine, type ImportOptions, type GridCellSnapshot} from './lib/launchPlan';
import {countProxyDead, countProxyLeak, countCrashed} from './lib/cellStatus';
import {ALL_RESULT_COLUMNS, type ResultsExportSpec} from './lib/exportData';
import {COPY_IPS_TOKEN, type ExportFormat} from '../../shared/menuCommands';
import {useAutoVerify} from './hooks/useAutoVerify';
import {useExportResults} from './hooks/useExportResults';
import {WorkspaceRail, RailReopenButton} from './shell/rail';
import {Inspector, InspectorReopenButton} from './shell/inspector';
import {buildInspectorCell} from './shell/inspector/buildInspectorCell';
import {BottomStatusBar} from './shell/statusbar/BottomStatusBar';
import {BulkActionBar, type SelectPick} from './shell/statusbar/BulkActionBar';
import {TableView} from './table/TableView';
import {EMPTY_FILTER, type TableFilter} from './table/filter';
import {findLocation} from '../../shared/locations';
import {AppShell, type MenuId} from './shell/AppShell';
import {buildSearchRows} from './shell/searchCells';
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
    WorkspaceUiState,
    LaunchPreset,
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
    // Server-owned cell state (grid + cells, per-cell nav + proxy verification,
    // parked list), mirrored from main and read-only here (hooks/useCellServerState).
    const {gridState, navStates, proxyVerified, parkedCells} = useCellServerState({
        rows: DEFAULT_ROWS,
        cols: DEFAULT_COLS,
        gap: DEFAULT_GRID_GAP,
        cells: [],
    });
    const [importOpen, setImportOpen] = useState(false);
    // A Launch preset the rail asked to open — the Import sheet loads its columns
    // on open, then this clears (NAV-01).
    const [presetToLoad, setPresetToLoad] = useState<LaunchPreset | null>(null);
    // Restore the last view mode (Grid / Split / Table), defaulting to the grid
    // (the primary view). Split shows the table pane over the live grid, divided
    // by a draggable bar (splitRatio = the table's share). Only an explicit
    // persisted choice switches away from the grid — the first-launch block below
    // also pins grid, so a fresh, onboarding-seen profile never opens on the empty
    // table.
    const [viewMode, setViewMode] = useState<ViewMode>(() => getViewMode('grid'));
    // Split-view divider (table-pane share) + its drag/keyboard resize, owned by the hook.
    const {splitRatio, startSplitDrag, nudgeSplit, resetSplit} = useSplitDivider(height);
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
    // App-wide + per-cell CPU/RAM, streamed from main (see hooks/useResourceStats).
    const {stats, cellStats} = useResourceStats();
    // Config-table column prefs (visibility/width/order) shared by the Columns modal
    // and the table, owned by the hook (widths persisted; # anchor stays unlisted).
    const {
        tableColumns, setTableColumns, hiddenTableCols, tableColOrder,
        columnToggles, toggleTableColumn, reorderTableColumns, resetTableColumns,
    } = useTableColumns();
    const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
    // Window maximize / full-screen state (synced from main via a hook).
    const {isMaximized, isFullScreen} = useWindowChrome();
    // Cell-chrome visibility + proxy-label toggles (two-way with main for chrome).
    const {chromeVisible, toggleChrome, showProxyLabels, toggleProxyLabels} = useViewToggles();
    // What each cell's chrome emphasizes (View ▸ Cell label). Runtime toggle
    // like Proxy Labels; 'both' is the zero-config default.
    const [cellLabel, setCellLabel] = useState<CellLabelMode>('both');
    // Global emulation overrides (render mode / viewport width / location spoof);
    // main owns the truth, the hook reflects + persists and forwards on-set to main.
    const {emulationMode, onSetEmulationMode, viewportWidth, onSetViewportWidth, locationId, onSetLocation} =
        useEmulationState();
    // Expanded (solo) cell — main-owned, reflected via the hook (+ Esc to exit).
    const soloedSlot = useSoloState();
    // Live progress of a multi-wave batch launch — drives the toolbar's Launch→Stop
    // button (#9). Only a multi-wave launch reports `active`.
    const launchProgress = useLaunchProgress();
    // Roving grid focus + keyboard navigation (arrows / Home / End / Alt+1–9),
    // extracted into a hook (it owns the focus state + its keydown effects).
    const {focusedSlot, setFocusedSlot, handleCellKeyDown} = useGridKeyboardNav(
        gridState.cells,
        gridState.cols,
    );
    // Mirror / Co-pilot mode — transient mode state mirrored from main.
    const mirror = useMirrorState();
    // Settings + Help modal open-state (hide cells while open; show-Settings/Help IPC).
    const {settingsOpen, settingsTab, openSettings, closeSettings, helpOpen, openHelp, closeHelp} =
        useSettingsHelpDialogs();
    const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
    // Bulk Close ends N sessions at once — gate it behind the shared confirm, the
    // same policy as Reset grid (SEL-01).
    const [bulkCloseConfirmOpen, setBulkCloseConfirmOpen] = useState(false);
    // Parked-session deletes are irreversible (they wipe the saved cookies/logins),
    // so every delete path — card, table row, and the bulk "Delete parked (N)"
    // menu item — routes through one confirm (SEL-01). null = closed; a partition
    // string = delete that one; 'all' = delete every parked cell.
    const [parkedDeleteTarget, setParkedDeleteTarget] = useState<string | 'all' | null>(null);
    const [starterOpen, setStarterOpen] = useState(false);
    // Export Workspace / Export Results modal open-state (also opened via main's menu IPC).
    const {exportWorkspaceOpen, workspaceDialogMode, openExportWorkspace, closeExportWorkspace, exportResultsOpen, openExportResults, closeExportResults} =
        useExportDialogs();
    // One-time boot toasts (e.g. a reset settings file). DLG-08 removed the proxy
    // credential store, so there are no missing-password prompts anymore.
    useStartupNotices();
    // Left rail + right inspector: collapse state + drag-resizable widths (clamped +
    // persisted), all owned by the hook. Collapsed overrides to the 26px strip.
    const {
        railCollapsed, setRailCollapsed,
        inspectorCollapsed, setInspectorCollapsed,
        railSize, inspectorSize, railWidth, inspectorWidth,
        startRailDrag, startInspectorDrag, nudgeRail, nudgeInspector,
    } = useSidePanels();
    // Grid sizing mode + direction (the ▦ Fit ▾ menu) + transient page / scroll,
    // owned by the hook (pushes to main; resets on mode or grid-window change).
    const {gridSizing, applyGridSizing, gridPage, changeGridPage, gridScroll, setGridScroll} =
        useGridSizing(gridState.cols, gridState.rows);
    // Memory-governor detail panel — expands inline above the status row (the
    // status bar "grows"), reserving a bottom inset so cells move up, not under.
    const [govExpanded, setGovExpanded] = useState(false);
    // Grid select mode (▤ Select): multi-select cells (accent ring, no checkbox)
    // + the bulk-action bar. Grid-view only; the table has its own row selection.
    // Grid select mode (bulk actions) — selection set, quick-picks, per-cell toggle,
    // and the bulk ops, all owned by the hook. A cell-body press focuses the cell
    // (via setFocusedSlot) unless we're selecting.
    const {
        selectMode, selectedSlots, selectPick,
        toggleSelectMode, exitSelectMode, toggleSelectSlot, selectSlot, setSelectSlots, applySelectPick,
        bulkReload, bulkMute, bulkAnyMuted, bulkVerify, bulkPark, bulkClose,
    } = useGridSelection(gridState.cells, setFocusedSlot);
    // Report the rail + inspector + bulk-bar footprints so the main process insets
    // the native cell views (they must never sit under a panel or the bulk bar).
    useEffect(() => {
        const bottom = (selectMode ? BULK_BAR_HEIGHT : 0) + (govExpanded ? GOV_PANEL_HEIGHT : 0);
        void window.panoptly.layout.setSideInsets({left: railWidth, right: inspectorWidth, bottom});
    }, [railWidth, inspectorWidth, selectMode, govExpanded]);
    const [workspaceName, setWorkspaceName] = useState('Untitled');
    // Toolbar live-search query + committed-chip state, owned by the hook.
    const {filterText, setFilterText, searchCommitted, onFilterText, commitSearch, clearSearch} =
        useGridSearch();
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
            // First ever launch: open on the grid (panel closed) and auto-open the
            // Welcome starter once (ONB-01 — an in-grid hint was considered and
            // rejected: grid space is scarce, and it would need a Table twin and
            // double up in Split). The starter stays summonable afterwards from
            // the workspace menu's "New session". Mark seen so this runs once.
            if (!s.onboardingSeen) {
                setViewMode('grid');
                persistViewMode('grid');
                window.panoptly.panel.setHeight(0);
                setAppSettings((p) => ({...p, onboardingSeen: true}));
                void window.panoptly.settings.set({onboardingSeen: true});
                void window.panoptly.hideCells().then(() => setStarterOpen(true));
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


    const onToggleMirror = useCallback((): void => {
        void window.panoptly.mirror.setMode(!mirror.enabled);
    }, [mirror.enabled]);
    const onMakeLeader = useCallback((slot: number): void => {
        void window.panoptly.mirror.setLeader(slot);
    }, []);


    useEffect(
        () => window.panoptly.on.cellHover((d) => setHoveredSlot(d.slotIndex)),
        [],
    );

    // Hide native WebContentsViews while any top-bar menu is open.
    // Switching between menus keeps anyMenuOpen=true so there's no flicker.
    const anyMenuOpen = openMenu !== null;
    useEffect(() => {
        if (!anyMenuOpen) return;
        void window.panoptly.hideCells();
        return () => { void window.panoptly.showCells(); };
    }, [anyMenuOpen]);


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
        // A soloed cell must stay attached so it can expand OVER the table (its
        // full-area bounds ignore the table pane), so don't detach while soloing.
        if (!tableOpen || soloedSlot !== null) return;
        void window.panoptly.hideCells();
        return () => void window.panoptly.showCells();
    }, [tableOpen, soloedSlot]);

    // RAM-usage alert. The memory governor's auto-park sends the same channel with a flag.
    useEffect(() => window.panoptly.on.memWarning((d) => {
        if (d.autoParked) {
            toast.warning(
                `Memory governor parked a cell to ease memory pressure (${(d.ramMb / 1024).toFixed(1)} GB). Activate it from its card in the grid when ready.`,
            );
        } else {
            toast.warning(
                `High memory use: ${(d.ramMb / 1024).toFixed(1)} GB (past your ${(d.thresholdMb / 1024).toFixed(1)} GB warning). Consider parking some cells.`,
            );
        }
    }), []);

    // Keep the notification store's retained-history cap in sync with the setting.
    useEffect(() => {
        notifications.setLimit(appSettings.notificationLimit);
    }, [appSettings.notificationLimit]);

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
        // A leak (proxy set but real IP exposed) headlines separately — it looks
        // "verified" but is a security failure, so it must never read as all-clear.
        proxyLeak: countProxyLeak(liveCells, proxyVerified),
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

    // Auto-restore: pull the auto-saved last session (main returns null when the
    // setting is off) and bring the arrangement back. Cells that were live reopen
    // **live** (relaunched immediately) — closing/reopening the app never parks;
    // only cells the user had manually parked (or the governor parked) come back
    // parked. Routed through restoreSessionFile in main (session.restore), which
    // sets the grid and relaunches the live cells.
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

    // Push the current view/table UI state to main (debounced) so any workspace save
    // — including the auto-save on close — folds in "where you left off". Collected
    // from the live hook values so the file is byte-accurate to the screen.
    useEffect(() => {
        const ui: WorkspaceUiState = {
            viewMode,
            splitRatio,
            gridSizing,
            cols: gridState.cols,
            rows: gridState.rows,
            railWidth: railSize,
            railCollapsed,
            inspectorWidth: inspectorSize,
            inspectorCollapsed,
            chromeVisible,
            showProxyLabels,
            table: {hidden: hiddenTableCols, order: tableColOrder, widths: tableColumns.widths},
            emulation: {mode: emulationMode, viewportWidth, locationId},
        };
        const t = setTimeout(() => window.panoptly.pushUiState(ui), 300);
        return () => clearTimeout(t);
    }, [
        viewMode, splitRatio, gridSizing, gridState.cols, gridState.rows,
        railSize, railCollapsed, inspectorSize, inspectorCollapsed,
        chromeVisible, showProxyLabels, hiddenTableCols, tableColOrder, tableColumns,
        emulationMode, viewportWidth, locationId,
    ]);

    // Opening a workspace (main → UI_STATE_APPLY): write its view/table layout to
    // localStorage and reload, so every hook re-inits from it. Open is already a full
    // context switch (main has rebuilt the cells, which survive a renderer reload).
    useEffect(
        () =>
            window.panoptly.on.applyUiState((ui) => {
                applyWorkspaceUiState(ui);
                window.location.reload();
            }),
        [],
    );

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

    // Open the Launch sheet. Pass a preset to pre-fill its three columns (from a
    // rail preset click); the default null path clears any stale preset so a plain
    // Launch opens on the current cells / default URL, not the last-clicked preset.
    const openImport = useCallback(async (preset: LaunchPreset | null = null) => {
        setPresetToLoad(preset);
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

    // Standard browser shortcuts on the FOCUSED cell when its TILE has app focus
    // (not typing in a field, not Select mode). The page-focused case — you clicked
    // into the cell — is handled main-side (before-input-event in cellLaunch). These
    // preventDefault so Ctrl+R / F5 reload the CELL, never the app window.
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => {
            const t = e.target as HTMLElement | null;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
            if (selectMode || focusedSlot === null) return;
            const cell = cellMap.get(focusedSlot);
            if (!cell || cell.state !== 'live') return;
            const mod = e.ctrlKey || e.metaKey;
            const k = e.key.toLowerCase();
            if ((mod && k === 'r') || k === 'f5') {
                e.preventDefault();
                void window.panoptly.cell.reload(focusedSlot, e.shiftKey || (e.ctrlKey && k === 'f5') ? 'hard' : 'normal');
            } else if (e.altKey && k === 'arrowleft') {
                e.preventDefault();
                void window.panoptly.cell.navigateBack(focusedSlot);
            } else if (e.altKey && k === 'arrowright') {
                e.preventDefault();
                void window.panoptly.cell.navigateForward(focusedSlot);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [focusedSlot, selectMode, cellMap]);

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

    const starterLaunchList = useCallback((): void => {
        // The starter's one launch card: open the Launch sheet directly.
        markOnboardingSeen();
        setStarterOpen(false);
        setPresetToLoad(null); // a plain launch, not from a preset
        setImportOpen(true); // cells already hidden by the starter
    }, [markOnboardingSeen]);

    // ── Export Results + auto-verify (extracted from the former ConfigPanel) ──
    const handleExportResults = useExportResults(gridState.cells, navStates, proxyVerified)
    useAutoVerify(gridState.cells, proxyVerified)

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
        [handleCopyIps],
    );

    // Native File menu → open the export modals (mirrors the renderer File menu).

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
    // panelHeightOverride / CONFIG_PANEL_HEIGHT: the startDrag/nudgePanel path still
    // updates panelHeightOverride, but the layout below reads splitTablePaneHeight
    // instead — the drag handle wiring is a legacy path that no longer affects layout.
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

    // Bottom status bar data (governor awake/total + failed cells).
    const liveCount = gridState.cells.filter((c) => c.state === 'live').length;
    const failedSlots = gridState.cells
        .filter((c) => c.status === 'dead' || c.status === 'error' || c.status === 'crashed')
        .map((c) => c.slotIndex);

    // The right inspector reflects the focused (last-clicked) cell.
    const fInfo = cellMap.get(focusedSlot);
    // Live 1-based display position (#) — packed order, matches the table #.
    const fPos = fInfo ? gridState.cells.findIndex((c) => c.slotIndex === focusedSlot) + 1 : 0;
    const inspectorCell = buildInspectorCell(fInfo, focusedSlot, fPos, navStates, proxyVerified, soloedSlot, mirror);
    const inspectorLocationLabel = locationId ? findLocation(locationId)?.label : undefined;
    // M-1: the spoofed location's country (ISO, from its locale) so the inspector can
    // check the browser geo actually matches the proxy's exit country.
    const inspectorLocationCountry = locationId
        ? findLocation(locationId)?.locale.split('-')[1]
        : undefined;

    // Reset the grid — close every cell + placeholder ONLY. Nothing else is
    // touched: not the workspace name, settings, parked cells, or saved sessions.
    // (The focus-clamp effect re-points the inspector once the cells are gone.)
    const doResetGrid = useCallback((): void => {
        void window.panoptly.closeAll();
        setResetConfirmOpen(false);
    }, []);

    // ── Parked-cell actions (keep-in-place) ──────────────────────────────────
    // Activate remounts a parked cell into its own slot; Delete drops its saved
    // session immediately (no confirm — parked cells are cheap to recreate).
    const onActivateParked = useCallback((slotIndex: number, partition?: string): void => {
        if (!partition) return;
        void window.panoptly.parked.remount(partition, slotIndex);
    }, []);
    const onDeleteParked = useCallback((partition?: string): void => {
        if (partition) setParkedDeleteTarget(partition);
    }, []);

    // Bulk parked actions (the Launch-button dropdown). Activate remounts every
    // parked cell into its own slot, staggered so the main process spawns one
    // native view at a time. Delete drops them all immediately.
    const onActivateAllParked = useCallback((): void => {
        const parked = gridState.cells.filter((c) => c.state === 'parked' && c.partition);
        parked.forEach((c, i) => {
            const fire = (): void => void window.panoptly.parked.remount(c.partition as string, c.slotIndex);
            if (i === 0) fire(); else setTimeout(fire, i * 90); // 90 ms spacing spreads native-view spawns
        });
    }, [gridState]);
    const onDeleteAllParked = useCallback((): void => {
        setParkedDeleteTarget('all');
    }, []);
    // Run the confirmed parked delete (one partition, or every parked cell).
    const confirmParkedDelete = useCallback((): void => {
        if (parkedDeleteTarget === 'all') {
            gridState.cells
                .filter((c) => c.state === 'parked' && c.partition)
                .forEach((c) => void window.panoptly.parked.destroy(c.partition as string));
        } else if (parkedDeleteTarget) {
            void window.panoptly.parked.destroy(parkedDeleteTarget);
        }
        setParkedDeleteTarget(null);
    }, [parkedDeleteTarget, gridState]);

    return (
        <div className="app" style={densityVars(appSettings.cellDensity)}>
                {/* ── App shell — title bar + command bar ─────────────────── */}
                <AppShell
                    rows={gridState.rows}
                    cols={gridState.cols}
                    gridCount={gridState.cells.length}
                    setGridSize={setGridSize}
                    gridSizing={gridSizing}
                    onSetGridSizing={applyGridSizing}
                    workspaceName={workspaceName}
                    filterText={filterText}
                    onFilterText={onFilterText}
                    searchCells={searchCells}
                    onSearchSelect={onSearchSelect}
                    searchCommitted={searchCommitted}
                    onCommitSearch={commitSearch}
                    onClearSearch={clearSearch}
                    tableFilter={tableFilter}
                    onTableFilterChange={setTableFilter}
                    onOpenImport={() => void openImport()}
                    launchActive={launchProgress.active}
                    launchDone={launchProgress.done}
                    launchTotal={launchProgress.total}
                    onCancelLaunch={() => void window.panoptly.cancelLaunchBatch()}
                    onResetGrid={() => setResetConfirmOpen(true)}
                    onActivateAllParked={onActivateAllParked}
                    onDeleteAllParked={onDeleteAllParked}
                    activeCells={gridState.cells.length}
                    selectMode={selectMode}
                    onToggleSelectMode={toggleSelectMode}
                    viewMode={viewMode}
                    onViewModeChange={changeViewMode}
                    showProxyLabels={showProxyLabels}
                    onToggleProxyLabels={toggleProxyLabels}
                    chromeVisible={chromeVisible}
                    onToggleChrome={toggleChrome}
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
                    onExportWorkspace={openExportWorkspace}
                    onExportResults={openExportResults}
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
                    onSetEmulationMode={onSetEmulationMode}
                    viewportWidth={viewportWidth}
                    onSetViewportWidth={onSetViewportWidth}
                    locationId={locationId}
                    onSetLocation={onSetLocation}
                    soloedSlot={soloedSlot}
                    onExitSolo={() => void window.panoptly.cell.solo(null)}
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
                            workspaceName={workspaceName}
                            onWorkspaceName={setWorkspaceName}
                            onCollapse={() => setRailCollapsed(true)}
                            onNewSession={() => {
                                void window.panoptly.session.newSession();
                                setWorkspaceName('Untitled');
                                void openStarter();
                            }}
                            onOpenPreset={(preset) => void openImport(preset)}
                            canSaveCurrentPreset={gridState.cells.length > 0}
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
                            locationCountry={inspectorLocationCountry}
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
                        className="side-resizer"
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
                        <span className="side-resizer__grip" />
                    </div>
                )}
                {!inspectorCollapsed && (
                    <div
                        className="side-resizer"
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
                        <span className="side-resizer__grip" />
                    </div>
                )}

                {/* ── Table pane (Table + Split views) ────────────────────── */}
                {/* Hidden while a cell is soloed — the expanded cell covers the
                    whole content area (table pane included), per the full-area
                    getSoloViewBounds. Re-renders on un-solo. */}
                {panelVisible && soloedSlot === null && (
                    <div
                        className="table-panel"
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
                            onClearFilter={() => { setFilterText(''); setTableFilter(EMPTY_FILTER); }}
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
                            onActivateParked={onActivateParked}
                            onDeleteParked={onDeleteParked}
                            hiddenCols={hiddenTableCols}
                            colOrder={tableColOrder}
                        />
                    </div>
                )}

                {/* ── Split divider — drag (or arrow keys) to resize the panes ─ */}
                {/* Also hidden while soloing (the solo overlay covers the split). */}
                {splitOpen && soloedSlot === null && (
                    <div
                        className="split-divider"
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
                        title="Drag, or use arrow keys when focused, to resize the table / grid split. Double-click to reset to 50/50."
                        onMouseDown={startSplitDrag}
                        onKeyDown={nudgeSplit}
                        onDoubleClick={resetSplit}
                    >
                        <span className="split-divider__grip" />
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
                    onRelaunchFailed={() => void window.panoptly.reloadMany(failedSlots, 'normal')}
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
                            anyMuted={bulkAnyMuted}
                            onVerify={bulkVerify}
                            onPark={bulkPark}
                            onClose={() => setBulkCloseConfirmOpen(true)}
                            onDone={exitSelectMode}
                        />
                    </div>
                )}

                {/* Bulk-Close confirmation (SEL-01) — ending N sessions at once is
                    destructive + irreversible, like Reset grid. */}
                <ConfirmDialog
                    open={bulkCloseConfirmOpen}
                    title="Close cells?"
                    confirmLabel={`Close ${selectedSlots.size}`}
                    onConfirm={() => { bulkClose(); setBulkCloseConfirmOpen(false); }}
                    onClose={() => setBulkCloseConfirmOpen(false)}
                >
                    <p className="reset-grid-dialog__text">
                        This closes{' '}
                        <strong className="reset-grid-dialog__emphasis">
                            {selectedSlots.size} selected cell{selectedSlots.size !== 1 ? 's' : ''}
                        </strong>{' '}
                        and ends their sessions. This can&apos;t be undone. Parked cells and saved workspace{' '}
                        <em>files</em> are untouched.
                    </p>
                </ConfirmDialog>

                {/* Parked-session delete confirmation (SEL-01) — one cell or all. */}
                <ConfirmDialog
                    open={parkedDeleteTarget !== null}
                    title={parkedDeleteTarget === 'all' ? 'Delete parked cells?' : 'Delete parked cell?'}
                    confirmLabel={parkedDeleteTarget === 'all' ? `Delete ${parkedCells.length}` : 'Delete'}
                    onConfirm={confirmParkedDelete}
                    onClose={() => setParkedDeleteTarget(null)}
                >
                    <p className="reset-grid-dialog__text">
                        This permanently deletes the saved{' '}
                        {parkedDeleteTarget === 'all' ? (
                            <>
                                sessions of{' '}
                                <strong className="reset-grid-dialog__emphasis">
                                    all {parkedCells.length} parked cell{parkedCells.length !== 1 ? 's' : ''}
                                </strong>
                            </>
                        ) : (
                            <>
                                session for this <strong className="reset-grid-dialog__emphasis">parked cell</strong>
                            </>
                        )}{' '}
                        — its cookies, logins, and storage. This can&apos;t be undone.
                    </p>
                </ConfirmDialog>

                {/* Full Table view replaces the grid entirely; rendering the grid
                    overlay there collapses it to ~0 height and its DOM cell tiles
                    (placeholders have no native view to hide) leak over the status
                    bar. Split view keeps the grid below the table, so only skip it
                    when the table is full-screen. */}
                {(!tableOpen || soloedSlot !== null) && (
                    <CellGrid
                        width={width}
                        cellAreaHeight={cellAreaHeight}
                        gridTopOffset={gridTopOffset}
                        railWidth={railWidth}
                        inspectorWidth={inspectorWidth}
                        currentPanelHeight={currentPanelHeight}
                        bottomInset={bottomInset}
                        gridState={gridState}
                        gridSizing={gridSizing}
                        gridPage={gridPage}
                        changeGridPage={changeGridPage}
                        gridScroll={gridScroll}
                        setGridScroll={setGridScroll}
                        cellMap={cellMap}
                        navStates={navStates}
                        proxyVerified={proxyVerified}
                        hoveredSlot={hoveredSlot}
                        setHoveredSlot={setHoveredSlot}
                        soloedSlot={soloedSlot}
                        focusedSlot={focusedSlot}
                        setFocusedSlot={setFocusedSlot}
                        handleCellKeyDown={handleCellKeyDown}
                        selectMode={selectMode}
                        selectedSlots={selectedSlots}
                        onSelectSlot={selectSlot}
                        mirror={mirror}
                        chromeVisible={chromeVisible}
                        cellLabel={cellLabel}
                        emulationMode={emulationMode}
                        appSettings={appSettings}
                        addCell={addCell}
                        onActivateParked={onActivateParked}
                        onDeleteParked={onDeleteParked}
                        onMakeLeader={onMakeLeader}
                    />
                )}

                {/* Parked cells now live in the left workspace rail. */}

                {/* ── Modals / overlays + toasts ───────────────────────────── */}
                <AppOverlays
                    settingsOpen={settingsOpen}
                    appSettings={appSettings}
                    settingsTab={settingsTab}
                    onSaveSettings={saveSettings}
                    onCloseSettings={closeSettings}
                    themeMode={themeMode}
                    onToggleTheme={onToggleTheme}
                    onOpenUserGuide={() => void openHelp()}
                    resetConfirmOpen={resetConfirmOpen}
                    resetCellCount={gridState.cells.length}
                    resetParkedCount={parkedCells.length}
                    onConfirmReset={doResetGrid}
                    onCloseReset={() => setResetConfirmOpen(false)}
                    exportWorkspaceOpen={exportWorkspaceOpen}
                    workspaceDialogMode={workspaceDialogMode}
                    workspaceCellCount={gridState.cells.length}
                    onCloseExportWorkspace={closeExportWorkspace}
                    exportResultsOpen={exportResultsOpen}
                    onCloseExportResults={closeExportResults}
                    onExportResults={handleExportResults}
                    helpOpen={helpOpen}
                    onCloseHelp={closeHelp}
                    importOpen={importOpen}
                    onCloseImport={closeImport}
                    gridRows={gridState.rows}
                    gridCols={gridState.cols}
                    importExistingCells={gridState.cells.map((c) => ({
                        label: c.label ?? '',
                        proxyLine: c.proxy?.raw ?? '',
                        url: navStates.get(c.slotIndex)?.url ?? c.url ?? '',
                    }))}
                    importDefaultUrl={appSettings.defaultUrl}
                    importPreset={presetToLoad}
                    onApplyImport={handleApplyGrid}
                    starterOpen={starterOpen}
                    onDismissStarter={dismissStarter}
                    onStarterImportList={starterLaunchList}
                />
        </div>
    );
}

