import * as React from 'react';
import {
    makeStyles,
    mergeClasses,
    tokens,
    Table,
    TableHeader,
    TableHeaderCell,
    TableBody,
    TableRow,
    TableCell,
    Input,
    Button,
    Tooltip,
    Menu,
    MenuTrigger,
    MenuPopover,
    MenuList,
    MenuItem,
    MenuDivider,
} from '@fluentui/react-components';
import {
    ChevronLeft16Regular,
    ChevronRight16Regular,
    ArrowClockwise16Regular,
    Dismiss16Regular,
    Speaker216Regular,
    SpeakerMute16Regular,
    Add16Regular,
    MoreHorizontal16Regular,
} from '@fluentui/react-icons';
import {useCellOverlay} from '../hooks/useCellOverlay';
import {CellActionItems} from '../cells/CellActionItems';
import type {TableColumnPrefs} from '../lib/uiState';
import {
    type ColId,
    type SortCol,
    type SortDir,
    NUM_WIDTH,
    OPTIONAL_IDS,
    TABLE_COLUMNS as COLUMNS,
} from './tableColumns';
import { browserStatusTip, proxyStatusTip } from '../lib/loadErrors';
import { describeLoadError } from '../../../shared/loadErrorCatalog';
import { STATUS_TOKEN } from '../lib/cellStatus';
import {
    getProxyErrorLabel,
    getProxyErrorMessage,
} from '../lib/proxyErrorMessages';
import type {
    CellStatus,
    CellProxyVerifiedPayload,
    ProxyConfig,
    ReloadMode,
} from '../../../shared/types';

export type {SortCol, SortDir} from './tableColumns';

/** One derived row of the config table (shape produced by ConfigPanel.allRows). */
export interface ConfigRow {
    i: number;
    live: boolean;
    muted: boolean;
    status: CellStatus | null;
    currentUrl: string;
    rawProxy: string;
    hasProxy: boolean;
    label: string;
    parsedProxy: ProxyConfig | null;
    verification?: CellProxyVerifiedPayload;
    /** Proxy field edited away from what's launched — verification is stale (#15). */
    edited: boolean;
    displayUrl: string;
    proxyStatusKey: string;
    geoKey: string;
    browserStatusKey: string;
    urlKey: string;
    loadError?: { code: number; description: string };
}

export interface ProxyTableProps {
    rows: ConfigRow[];
    totalSlots: number;
    sortCol: SortCol;
    sortDir: SortDir;
    onSort: (c: SortCol) => void;
    hoveredSlot: number | null;
    onHoverSlot: (s: number | null) => void;
    showProxyLabels: boolean;
    setLabelValues: React.Dispatch<React.SetStateAction<string[]>>;
    setProxyValues: React.Dispatch<React.SetStateAction<string[]>>;
    setUrlValues: React.Dispatch<React.SetStateAction<string[]>>;
    scheduleVerify: (i: number) => void;
    commitProxy: (i: number, raw: string) => void;
    commitUrl: (i: number, url: string) => void;
    urlEditing: Map<number, string>;
    setUrlEditing: React.Dispatch<React.SetStateAction<Map<number, string>>>;
    onCloseCell: (i: number) => void;
    /** Slot currently expanded to fill the grid (for the row "expand/exit" item). */
    soloedSlot: number | null;
    /** Per-cell RAM/CPU keyed by slot index (for the optional stat columns). */
    cellStats: Map<number, {ramMb: number; cpuPercent: number}>;
    /** Column visibility / width / order — owned by App (View ▸ Table menu also edits it). */
    tableColumns: TableColumnPrefs;
    onTableColumnsChange: React.Dispatch<React.SetStateAction<TableColumnPrefs>>;
    /** Clears every active filter — surfaced by the filtered-to-zero empty state (#24). */
    onClearFilters?: () => void;
}

/** Browser-status dot color, mapped to Fluent status tokens. */
const useStyles = makeStyles({
    scroll: {flex: 1, overflowY: 'auto', overflowX: 'hidden'},
    // Always spans the full width; column widths are proportional (see weightOf),
    // and a resize only shifts the border between two adjacent columns, so the
    // total never changes.
    table: {tableLayout: 'fixed', width: '100%'},
    header: {
        position: 'sticky',
        top: 0,
        zIndex: 1,
        backgroundColor: tokens.colorNeutralBackground1,
    },
    headerCell: {
        fontSize: tokens.fontSizeBase200,
        height: '32px',
        position: 'relative',
    },
    resizeHandle: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: '9px',
        cursor: 'col-resize',
        userSelect: 'none',
        touchAction: 'none',
        zIndex: 2,
        // Always-visible divider line so it's clear the column edge can be dragged.
        '::after': {
            content: '""',
            position: 'absolute',
            top: '6px',
            bottom: '6px',
            right: '4px',
            width: '2px',
            borderRadius: tokens.borderRadiusSmall,
            // M16 — a resize boundary is a meaningful, interactive edge; Stroke2
            // (~1.32:1 in light) was nearly invisible at rest. Stroke1 reads.
            backgroundColor: tokens.colorNeutralStroke1,
            transitionProperty: 'background-color',
            transitionDuration: tokens.durationFaster,
        },
        ':hover::after': {backgroundColor: tokens.colorBrandStroke1},
    },
    row: {cursor: 'default'},
    rowHovered: {
        backgroundColor: tokens.colorBrandBackground2,
        outline: `1px solid ${tokens.colorBrandStroke2}`,
        outlineOffset: '-1px',
    },
    numCell: {
        fontFamily: tokens.fontFamilyMonospace,
        color: tokens.colorNeutralForeground4,
        fontSize: tokens.fontSizeBase200,
    },
    proxyCell: {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        paddingTop: '4px',
        paddingBottom: '4px',
    },
    mono: {fontFamily: tokens.fontFamilyMonospace},
    // Fluent Input is inline-flex by default; stretch it to fill the table column.
    cellInput: {width: '100%'},
    ipBtn: {
        border: 'none',
        background: 'transparent',
        padding: 0,
        width: '100%',
        textAlign: 'left',
        fontFamily: tokens.fontFamilyMonospace,
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground3,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        ':hover': {color: tokens.colorBrandForeground1},
    },
    ipBtnStatic: {
        cursor: 'default',
        ':hover': {color: tokens.colorNeutralForeground3},
    },
    // #7 — a real (no-proxy) IP is shown in warning amber so it reads as "exposed",
    // distinct from a neutral proxy exit IP; stays amber on hover (it's a state, not a link).
    ipReal: {
        color: tokens.colorStatusWarningForeground1,
        ':hover': {color: tokens.colorStatusWarningForeground1},
    },
    statusLabel: {
        fontSize: tokens.fontSizeBase200,
        fontWeight: tokens.fontWeightSemibold,
        whiteSpace: 'nowrap',
        // #3 — truncate within the cell instead of bleeding into the URL column at
        // narrow widths; the relaunch button stays (flex-shrink:0), the label clips.
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        minWidth: 0,
        flexShrink: 1,
    },
    // #3 — clip the row to the column so neither the status text nor the relaunch
    // button can overlap the adjacent URL field.
    statusRow: {display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, overflow: 'hidden'},
    statusDot: {
        width: '8px',
        height: '8px',
        borderRadius: tokens.borderRadiusCircular,
        flexShrink: 0,
    },
    actions: {display: 'flex', gap: '2px'},
    statValue: {
        fontFamily: tokens.fontFamilyMonospace,
        fontSize: tokens.fontSizeBase200,
        color: tokens.colorNeutralForeground2,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
    },
    // Reorderable header: grab cursor + drag feedback.
    headerDraggable: {cursor: 'grab'},
    headerDragging: {opacity: 0.4},
    headerDropTarget: {
        boxShadow: `inset 2px 0 0 0 ${tokens.colorBrandStroke1}`,
    },
    pulse: {
        animationName: {'0%,100%': {opacity: 1}, '50%': {opacity: 0.35}},
        animationDuration: '1.6s',
        animationIterationCount: 'infinite',
        animationTimingFunction: 'ease-in-out',
    },
});

/** Per-row reload split-control: left-click reloads, right-click opens options. */
function ReloadAction({
    slotIndex,
    isLoading,
    navUrl,
    rawProxy,
}: {
    slotIndex: number;
    isLoading: boolean;
    navUrl: string;
    rawProxy: string;
}): JSX.Element {
    const [open, setOpen] = React.useState(false);
    const overlay = useCellOverlay();
    const change = (o: boolean): void => {
        setOpen(o);
        overlay(o);
    };
    return (
        <Menu open={open} onOpenChange={(_e, d) => change(d.open)}>
            <MenuTrigger disableButtonEnhancement>
                <Button
                    appearance='subtle'
                    size='small'
                    title={
                        isLoading
                            ? 'Stop (right-click for more)'
                            : 'Reload (right-click for more)'
                    }
                    icon={
                        isLoading ? (
                            <Dismiss16Regular />
                        ) : (
                            <ArrowClockwise16Regular />
                        )
                    }
                    onPointerDown={(e) => {
                        if (e.button === 0) e.preventDefault();
                    }}
                    onClick={() =>
                        window.panoptly.cell.reload(slotIndex, 'normal')
                    }
                    onContextMenu={(e) => {
                        e.preventDefault();
                        change(true);
                    }}
                />
            </MenuTrigger>
            <MenuPopover>
                <MenuList>
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.reload(slotIndex, 'normal')
                        }
                    >
                        Reload
                    </MenuItem>
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.reload(slotIndex, 'hard')
                        }
                    >
                        Hard reload (ignore cache)
                    </MenuItem>
                    <MenuDivider />
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.reload(
                                slotIndex,
                                'hard-clear-cookies',
                            )
                        }
                    >
                        Hard reload + clear cookies
                    </MenuItem>
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.reload(slotIndex, 'clear-all')
                        }
                    >
                        Hard reload + clear all site data
                    </MenuItem>
                    <MenuDivider />
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.launch(
                                slotIndex,
                                rawProxy,
                                navUrl || 'about:blank',
                                false,
                            )
                        }
                    >
                        Relaunch (fresh session)
                    </MenuItem>
                    <MenuItem
                        onClick={() =>
                            window.panoptly.cell.launch(
                                slotIndex,
                                rawProxy,
                                navUrl || 'about:blank',
                                true,
                            )
                        }
                    >
                        Relaunch (reuse session)
                    </MenuItem>
                </MenuList>
            </MenuPopover>
        </Menu>
    );
}

/** Per-row "more actions" overflow — same items as the in-cell chrome menu. */
function RowActionsMenu({
    slotIndex,
    rawProxy,
    verification,
    navUrl,
    soloed,
    includeNav,
}: {
    slotIndex: number;
    rawProxy: string;
    verification?: CellProxyVerifiedPayload;
    navUrl: string;
    soloed: boolean;
    /** Include Back/Forward here only when they don't fit inline (#5). */
    includeNav: boolean;
}): JSX.Element {
    const [open, setOpen] = React.useState(false);
    const overlay = useCellOverlay();
    const change = (o: boolean): void => {
        setOpen(o);
        overlay(o);
    };
    return (
        <Menu open={open} onOpenChange={(_e, d) => change(d.open)}>
            <MenuTrigger disableButtonEnhancement>
                <Tooltip content='More actions' relationship='label'>
                    <Button
                        appearance='subtle'
                        size='small'
                        aria-label='More actions'
                        icon={<MoreHorizontal16Regular />}
                    />
                </Tooltip>
            </MenuTrigger>
            <MenuPopover>
                <MenuList>
                    {/* #5 — Back/Forward live here only when the column is too narrow
                        to show them inline; otherwise they're inline in the strip. */}
                    {includeNav && (
                        <>
                            <MenuItem
                                icon={<ChevronLeft16Regular />}
                                onClick={() => window.panoptly.cell.navigateBack(slotIndex)}
                            >
                                Back
                            </MenuItem>
                            <MenuItem
                                icon={<ChevronRight16Regular />}
                                onClick={() => window.panoptly.cell.navigateForward(slotIndex)}
                            >
                                Forward
                            </MenuItem>
                            <MenuDivider />
                        </>
                    )}
                    <CellActionItems
                        slotIndex={slotIndex}
                        proxyRaw={rawProxy}
                        proxyVerified={verification}
                        navUrl={navUrl}
                        soloed={soloed}
                        includeClose={false}
                    />
                </MenuList>
            </MenuPopover>
        </Menu>
    );
}

const sortDirOf = (
    active: boolean,
    dir: SortDir,
): 'ascending' | 'descending' | undefined =>
    active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined;

/**
 * Proxy-status label for a config-table row. #15 — an edited-but-unlaunched
 * proxy must NOT keep showing the stale "Verified". M12 — the running session
 * still uses the OLD proxy until relaunch, so name the remedy, not just the
 * state: "Edited — relaunch to apply" (or "Invalid format" when it no longer
 * parses) until it's relaunched/checked.
 */
export function proxyStatusLabelFor(p: {
    hasProxy: boolean;
    edited: boolean;
    proxyValid: boolean;
    verified: boolean;
    dead: boolean;
    live: boolean;
    deadLabel: string;
}): string {
    if (!p.hasProxy) return 'No proxy';
    if (p.edited) return p.proxyValid ? 'Edited, relaunch to apply' : 'Invalid format';
    if (p.verified) return p.dead ? p.deadLabel : 'Verified';
    return p.live ? 'Checking…' : '—';
}

export function ProxyTable(props: ProxyTableProps): JSX.Element {
    const styles = useStyles();
    const {
        rows,
        totalSlots,
        sortCol,
        sortDir,
        onSort,
        hoveredSlot,
        onHoverSlot,
        showProxyLabels,
        setLabelValues,
        setProxyValues,
        setUrlValues,
        scheduleVerify,
        commitProxy,
        commitUrl,
        urlEditing,
        setUrlEditing,
        onCloseCell,
        soloedSlot,
        cellStats,
        tableColumns: prefs,
        onTableColumnsChange,
        onClearFilters,
    } = props;

    // ── Column show/hide + resize + order ──────────────────────────────────
    // `prefs` is owned by App (so the View ▸ Table menu and the table agree);
    // App also persists it. We only emit changes via onTableColumnsChange.
    const tableRef = React.useRef<HTMLTableElement>(null);
    const scrollRef = React.useRef<HTMLDivElement>(null);
    // Drag-to-reorder the optional column headers.
    const [draggingId, setDraggingId] = React.useState<ColId | null>(null);
    const [dragOverId, setDragOverId] = React.useState<ColId | null>(null);
    // Set while grabbing a resize handle, so the (draggable) header doesn't also
    // start a reorder drag.
    const suppressDragRef = React.useRef(false);
    // Live pixel width of the table. Column widths are computed in *pixels* from
    // this (not CSS calc) — Chromium ignores `calc()` in `<col>` widths under
    // `table-layout: fixed` and falls back to equal columns.
    const [tableW, setTableW] = React.useState(0);
    React.useLayoutEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        const update = (): void => setTableW(el.clientWidth);
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    // Resize moves the border between two adjacent columns: `leftId` grows by the
    // drag delta, `rightId` shrinks by the same amount, so the total stays
    // constant and the table always fills its width (like the grid resizers).
    const resizeRef = React.useRef<{
        leftId: ColId;
        rightId: ColId;
        startX: number;
        leftW: number;
        rightW: number;
        basisW: number;
    } | null>(null);

    // Column "widths" are stored as relative weights; they're rendered as a share
    // of the table's full width, so the table always spans 100% regardless of the
    // absolute numbers (existing px-valued prefs work unchanged as weights).
    const weightOf = (id: ColId): number =>
        prefs.widths[id] ?? COLUMNS.find((c) => c.id === id)!.width;
    // Non-optional columns (#, Actions) can never be hidden, even by a stale pref.
    const isVisible = (id: ColId): boolean => {
        const def = COLUMNS.find((c) => c.id === id);
        return def ? !def.optional || !prefs.hidden.includes(id) : false;
    };
    // Apply the persisted custom order to the reorderable (optional) columns,
    // keeping "#" pinned first and "Actions" pinned last.
    const orderedOptional: ColId[] = (() => {
        const ord = (prefs.order ?? []).filter((id): id is ColId =>
            OPTIONAL_IDS.includes(id as ColId),
        );
        const missing = OPTIONAL_IDS.filter((id) => !ord.includes(id));
        return [...ord, ...missing];
    })();
    const colOrder: ColId[] = ['num', ...orderedOptional, 'actions'];
    const visibleCols = colOrder
        .map((id) => COLUMNS.find((c) => c.id === id)!)
        .filter((c) => isVisible(c.id));
    // "#" is fixed-pixel; the remaining columns share the rest of the width by weight.
    const flexTotal = visibleCols.reduce(
        (sum, c) => (c.id === 'num' ? sum : sum + weightOf(c.id)),
        0,
    );
    // Feedback #5 — show Back/Forward inline in the Actions cell when the column is
    // wide enough for all six controls; otherwise fold them into the ⋯ menu. ~180px
    // ≈ six 28px buttons + gaps.
    const actionsPx =
        tableW > 0 && flexTotal > 0
            ? (weightOf('actions') / flexTotal) * Math.max(0, tableW - NUM_WIDTH)
            : weightOf('actions');
    const actionsWide = actionsPx >= 180;

    const startResize = (
        leftId: ColId,
        rightId: ColId,
        e: React.PointerEvent,
    ): void => {
        e.preventDefault();
        e.stopPropagation(); // don't trigger column sort
        // Read the table width straight from the DOM (Fluent's <Table> ref does
        // not reliably reach the <table> element); the flexible/resizable area
        // excludes the fixed "#" column.
        const tableEl =
            (e.currentTarget as HTMLElement).closest('table') ??
            tableRef.current;
        const tableW = tableEl?.clientWidth ?? 1;
        resizeRef.current = {
            leftId,
            rightId,
            startX: e.clientX,
            leftW: weightOf(leftId),
            rightW: weightOf(rightId),
            basisW: Math.max(1, tableW - NUM_WIDTH),
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const onResizeMove = (e: React.PointerEvent): void => {
        const r = resizeRef.current;
        if (!r) return;
        // px delta → weight delta (in the same units as the stored weights)
        const dW = ((e.clientX - r.startX) / r.basisW) * flexTotal;
        const pair = r.leftW + r.rightW;
        const minW = (48 / r.basisW) * flexTotal; // ≈ 48px minimum per column
        const left = Math.max(minW, Math.min(pair - minW, r.leftW + dW));
        const right = pair - left;
        onTableColumnsChange((p) => ({
            ...p,
            widths: {...p.widths, [r.leftId]: left, [r.rightId]: right},
        }));
    };
    const endResize = (e: React.PointerEvent): void => {
        if (!resizeRef.current) return;
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        resizeRef.current = null;
    };

    // #40 — keyboard resize: shift weight between two adjacent columns by a fixed
    // step (same weight units the drag uses), clamped to a sensible minimum.
    const nudgeColumnWidth = (
        leftId: ColId,
        rightId: ColId,
        deltaWeight: number,
    ): void => {
        const pair = weightOf(leftId) + weightOf(rightId);
        const minW = flexTotal * 0.04;
        const left = Math.max(minW, Math.min(pair - minW, weightOf(leftId) + deltaWeight));
        const right = pair - left;
        onTableColumnsChange((p) => ({
            ...p,
            widths: {...p.widths, [leftId]: left, [rightId]: right},
        }));
    };

    // Move `dragId` to just before `targetId` in the optional-column order.
    const reorderColumn = (dragId: ColId, targetId: ColId): void => {
        if (dragId === targetId) return;
        const next = orderedOptional.filter((id) => id !== dragId);
        const ti = next.indexOf(targetId);
        if (ti < 0) return;
        next.splice(ti, 0, dragId);
        onTableColumnsChange((p) => ({...p, order: next}));
    };

    if (totalSlots === 0) {
        return (
            <div
                className={styles.scroll}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: tokens.colorNeutralForeground4,
                    fontSize: tokens.fontSizeBase200,
                }}
            >
                Set Rows and Cols in the toolbar to define your grid.
            </div>
        );
    }

    return (
        <div className={styles.scroll} ref={scrollRef}>
            <Table
                ref={tableRef}
                className={styles.table}
                size='small'
                sortable
                aria-label='Proxy slots'
            >
                <colgroup>
                    {visibleCols.map((c) => {
                        const flexW = Math.max(0, tableW - NUM_WIDTH);
                        const width =
                            c.id === 'num'
                                ? `${NUM_WIDTH}px`
                                : tableW > 0
                                  ? `${(weightOf(c.id) / flexTotal) * flexW}px`
                                  : `${(weightOf(c.id) / flexTotal) * 100}%`;
                        return <col key={c.id} style={{ width }} />;
                    })}
                </colgroup>
                <TableHeader className={styles.header}>
                    <TableRow>
                        {visibleCols.map((c, idx) => {
                            const isLast = idx === visibleCols.length - 1;
                            // A handle sits on this column's right edge and drags the border
                            // with the next column. The "#" numbering column isn't resizable.
                            const rightId = visibleCols[idx + 1]?.id;
                            const resizable =
                                !isLast && c.id !== 'num' && !!rightId;
                            // #A1 — a focusable separator is a window-splitter, so
                            // ARIA REQUIRES aria-valuenow (the #40 fix shipped it on
                            // the panel divider but not here → critical axe). Express
                            // the column's share of the flexible area as a percent,
                            // clamped to the same 4% floor the resize handlers use.
                            const widthPct = Math.round(
                                (weightOf(c.id) / flexTotal) * 100,
                            );
                            const sortProps = c.sort
                                ? {
                                      sortDirection: sortDirOf(
                                          sortCol === c.sort,
                                          sortDir,
                                      ),
                                      onClick: () => onSort(c.sort as SortCol),
                                  }
                                : {};
                            return (
                                <TableHeaderCell
                                    key={c.id}
                                    className={mergeClasses(
                                        styles.headerCell,
                                        c.optional && styles.headerDraggable,
                                        draggingId === c.id && styles.headerDragging,
                                        dragOverId === c.id && styles.headerDropTarget,
                                    )}
                                    draggable={c.optional}
                                    onDragStart={(e) => {
                                        if (suppressDragRef.current || !c.optional) {
                                            e.preventDefault();
                                            return;
                                        }
                                        setDraggingId(c.id);
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/plain', c.id);
                                    }}
                                    onDragOver={(e) => {
                                        if (c.optional && draggingId && draggingId !== c.id) {
                                            e.preventDefault();
                                            if (dragOverId !== c.id) setDragOverId(c.id);
                                        }
                                    }}
                                    onDragLeave={() => {
                                        if (dragOverId === c.id) setDragOverId(null);
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        if (draggingId && c.optional)
                                            reorderColumn(draggingId, c.id);
                                        setDraggingId(null);
                                        setDragOverId(null);
                                    }}
                                    onDragEnd={() => {
                                        setDraggingId(null);
                                        setDragOverId(null);
                                    }}
                                    {...sortProps}
                                >
                                    {c.label}
                                    {resizable && (
                                        // #40 — a real, keyboard-operable separator:
                                        // focusable, labelled, ←/→ resize the border.
                                        <span
                                            className={styles.resizeHandle}
                                            role='separator'
                                            aria-orientation='vertical'
                                            aria-label={`Resize ${c.label} column (arrow keys)`}
                                            aria-valuenow={widthPct}
                                            aria-valuemin={4}
                                            aria-valuemax={96}
                                            aria-valuetext={`${c.label} column, ${widthPct}% width`}
                                            tabIndex={0}
                                            title='Drag (or focus + ← →) to resize'
                                            draggable={false}
                                            onPointerDown={(e) => {
                                                suppressDragRef.current = true;
                                                startResize(c.id, rightId, e);
                                            }}
                                            onPointerMove={onResizeMove}
                                            onPointerUp={(e) => {
                                                suppressDragRef.current = false;
                                                endResize(e);
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                            onKeyDown={(e) => {
                                                const step = flexTotal * 0.05;
                                                if (e.key === 'ArrowLeft') {
                                                    e.preventDefault();
                                                    nudgeColumnWidth(c.id, rightId, -step);
                                                } else if (e.key === 'ArrowRight') {
                                                    e.preventDefault();
                                                    nudgeColumnWidth(c.id, rightId, step);
                                                }
                                            }}
                                        />
                                    )}
                                </TableHeaderCell>
                            );
                        })}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {/* #24 — filtered-to-zero must read as "no matches", not a
                        broken empty body. Offer a one-click escape back. */}
                    {rows.length === 0 && (
                        <TableRow>
                            <TableCell
                                colSpan={visibleCols.length}
                                style={{
                                    textAlign: 'center',
                                    padding: tokens.spacingVerticalXXL,
                                    color: tokens.colorNeutralForeground3,
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: tokens.spacingVerticalS,
                                    }}
                                >
                                    <span>No slots match the current filters.</span>
                                    {onClearFilters && (
                                        <Button size='small' appearance='subtle' onClick={onClearFilters}>
                                            Clear filters
                                        </Button>
                                    )}
                                </div>
                            </TableCell>
                        </TableRow>
                    )}
                    {rows.map((row) => {
                        const {
                            i,
                            live,
                            muted,
                            status,
                            rawProxy,
                            hasProxy,
                            label,
                            parsedProxy,
                            verification: v,
                            edited,
                            displayUrl,
                        } = row;
                        const proxyValid = parsedProxy?.valid ?? false;
                        // #15 — once edited, the stale IP must not read as the
                        // verified exit IP. Exit IP and Location are separate
                        // columns now (C4), so compute each independently. An edited
                        // live cell reads "pending" (verifies on relaunch) rather
                        // than a bare blank, so the column is never just empty.
                        const ipDisplay =
                            v && !v.dead && !edited && v.ip
                                ? v.ip
                                : edited && live
                                  ? 'pending'
                                  : '—';
                        const geoDisplay =
                            v && !v.dead && !edited && v.geo ? v.geo : '—';
                        const proxyStatusLabel = proxyStatusLabelFor({
                            hasProxy,
                            edited,
                            proxyValid,
                            verified: !!v,
                            dead: !!v?.dead,
                            live,
                            deadLabel: v ? getProxyErrorLabel(v) : '',
                        });
                        const failTooltip =
                            hasProxy && !edited && v?.dead
                                ? getProxyErrorMessage(v)
                                : undefined;
                        const statusColor = !hasProxy
                            ? tokens.colorNeutralForeground4
                            : edited
                              ? proxyValid
                                  ? tokens.colorStatusWarningForeground1
                                  : tokens.colorStatusDangerForeground1
                              : v?.dead
                                ? tokens.colorStatusDangerForeground1
                                : v
                                  ? tokens.colorStatusSuccessForeground1
                                  : live
                                    ? tokens.colorStatusWarningForeground1
                                    : tokens.colorNeutralForeground4;
                        const rawBrowser = live ? (status ?? 'idle') : 'empty';
                        const dotColor =
                            STATUS_TOKEN[rawBrowser] ?? STATUS_TOKEN.empty;
                        const browserKey =
                            rawBrowser === 'dead' ? 'error' : rawBrowser;
                        // (A) single-column model — show the specific outcome
                        // (HTTP 404 / DNS error / Refused) instead of a bare "error",
                        // from the shared catalog. Full reason is in the tooltip.
                        const browserLabel =
                            browserKey === 'error' && row.loadError
                                ? describeLoadError(
                                      row.loadError.code,
                                      row.loadError.description,
                                  ).short
                                : browserKey;
                        // Hover descriptions for both status columns (all states).
                        const browserTip = browserStatusTip(
                            browserKey,
                            row.loadError,
                        );
                        const proxyTip = proxyStatusTip({
                            hasProxy,
                            checking: proxyStatusLabel === 'Checking…',
                            verified:
                                v && !v.dead
                                    ? {ip: v.ip, geo: v.geo}
                                    : undefined,
                            dead: !!v?.dead,
                            failMessage: failTooltip,
                        });
                        const stat = cellStats.get(i);

                        const cellFor = (id: ColId): JSX.Element | null => {
                            switch (id) {
                                case 'num':
                                    return (
                                        // #12 — 1-based cell number (slot 0 → "1"),
                                        // matching cell aria-names + mirror tooltip.
                                        <TableCell key='num' className={styles.numCell}>
                                            {i + 1}
                                        </TableCell>
                                    );
                                case 'ram':
                                    return (
                                        <TableCell key='ram'>
                                            <span className={styles.statValue}>
                                                {live && stat ? `${Math.round(stat.ramMb)} MB` : '—'}
                                            </span>
                                        </TableCell>
                                    );
                                case 'cpu':
                                    return (
                                        <TableCell key='cpu'>
                                            <span className={styles.statValue}>
                                                {live && stat ? `${stat.cpuPercent.toFixed(1)}%` : '—'}
                                            </span>
                                        </TableCell>
                                    );
                                case 'proxy':
                                    return (
                                    <TableCell key='proxy'>
                                        <div className={styles.proxyCell}>
                                            {showProxyLabels && (
                                                <Input
                                                    size='small'
                                                    appearance='filled-darker'
                                                    value={label}
                                                    placeholder='Nickname…'
                                                    aria-label={`Cell ${i + 1} proxy label`}
                                                    className={styles.cellInput}
                                                    title='Optional label for this proxy (shown in the cell grid)'
                                                    onChange={(_e, d) =>
                                                        setLabelValues(
                                                            (prev) => {
                                                                const n = [
                                                                    ...prev,
                                                                ];
                                                                n[i] = d.value;
                                                                return n;
                                                            },
                                                        )
                                                    }
                                                    input={{
                                                        style: {
                                                            fontSize: tokens.fontSizeBase200, // #53
                                                            fontStyle: 'italic',
                                                        },
                                                    }}
                                                />
                                            )}
                                            <Tooltip
                                                content={
                                                    parsedProxy && !proxyValid
                                                        ? 'Invalid proxy format: expected user:pass@host:port or host:port:user:pass'
                                                        : ''
                                                }
                                                relationship='description'
                                                visible={
                                                    parsedProxy && !proxyValid
                                                        ? undefined
                                                        : false
                                                }
                                            >
                                                <Input
                                                    size='small'
                                                    appearance='filled-darker'
                                                    value={rawProxy}
                                                    placeholder='user:pass@host:port'
                                                    aria-label={`Cell ${i + 1} proxy`}
                                                    // M12 — a live cell keeps its
                                                    // launched proxy until relaunch;
                                                    // say so (mirrors the URL field).
                                                    title={
                                                        live
                                                            ? 'Press Enter (or click away) to relaunch with this proxy'
                                                            : 'Press Enter (or click away) to launch with this proxy'
                                                    }
                                                    className={mergeClasses(
                                                        styles.mono,
                                                        styles.cellInput,
                                                    )}
                                                    onChange={(_e, d) => {
                                                        setProxyValues(
                                                            (prev) => {
                                                                const n = [
                                                                    ...prev,
                                                                ];
                                                                n[i] = d.value;
                                                                return n;
                                                            },
                                                        );
                                                        scheduleVerify(i);
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter')
                                                            commitProxy(
                                                                i,
                                                                rawProxy,
                                                            );
                                                    }}
                                                    // #2 — also apply on blur (click
                                                    // away) when there's a pending,
                                                    // valid edit, so it feels automatic
                                                    // without relaunching per keystroke.
                                                    onBlur={() => {
                                                        if (edited && proxyValid)
                                                            commitProxy(i, rawProxy);
                                                    }}
                                                    input={{
                                                        style: {
                                                            fontSize:
                                                                tokens.fontSizeBase200,
                                                            color:
                                                                parsedProxy &&
                                                                !proxyValid
                                                                    ? tokens.colorStatusDangerForeground1
                                                                    : undefined,
                                                        },
                                                    }}
                                                />
                                            </Tooltip>
                                        </div>
                                    </TableCell>
                                    );
                                case 'ip': {
                                    const ipCopyable = !!(v && !v.dead && !edited && v.ip);
                                    // #7 — with no proxy, this is the user's REAL IP:
                                    // amber + a distinct tooltip vs a proxy exit IP.
                                    const isRealIp = ipCopyable && !!v?.direct;
                                    return (
                                    <TableCell key='ip'>
                                        <Tooltip
                                            content={
                                                !ipCopyable
                                                    ? ''
                                                    : isRealIp
                                                      ? 'Your real IP: no proxy on this cell. Click to copy.'
                                                      : 'Proxy exit IP (click to copy)'
                                            }
                                            relationship='label'
                                            visible={ipCopyable ? undefined : false}
                                        >
                                            <button
                                                className={mergeClasses(
                                                    styles.ipBtn,
                                                    !ipCopyable && styles.ipBtnStatic,
                                                    isRealIp && styles.ipReal,
                                                )}
                                                onClick={() =>
                                                    ipCopyable &&
                                                    navigator.clipboard
                                                        .writeText(v!.ip)
                                                        .catch(() => {})
                                                }
                                            >
                                                {ipDisplay}
                                            </button>
                                        </Tooltip>
                                    </TableCell>
                                    );
                                }
                                case 'geo':
                                    return (
                                    <TableCell key='geo'>
                                        <span
                                            className={mergeClasses(
                                                styles.ipBtn,
                                                styles.ipBtnStatic,
                                            )}
                                        >
                                            {geoDisplay}
                                        </span>
                                    </TableCell>
                                    );
                                case 'proxyStatus':
                                    return (
                                    <TableCell key='proxyStatus'>
                                        <div className={styles.statusRow}>
                                            {/* #30 — no tab stop: the tooltip still
                                                labels the cell for AT + mouse hover,
                                                but a status label isn't actionable so
                                                it shouldn't sit in the tab order. */}
                                            {/* role="img" so the tooltip's aria-label is
                                                valid on this non-interactive status
                                                indicator (aria-prohibited-attr). */}
                                            <Tooltip content={proxyTip} relationship='label'>
                                                <span
                                                    role='img'
                                                    className={styles.statusLabel}
                                                    style={{color: statusColor}}
                                                >
                                                    {proxyStatusLabel}
                                                </span>
                                            </Tooltip>
                                            {/* M12 — the running session still uses the
                                                OLD proxy; offer the relaunch right next
                                                to the "relaunch to apply" label so it's
                                                not a hunt through the overflow menu. */}
                                            {live && edited && proxyValid && (
                                                <Tooltip content='Relaunch this cell with the edited proxy' relationship='label'>
                                                    {/* Quieter than primary-blue — the amber "Edited" label already
                                                        signals the pending state; a column of blue buttons was loud. */}
                                                    <Button
                                                        appearance='secondary'
                                                        size='small'
                                                        icon={<ArrowClockwise16Regular />}
                                                        aria-label={`Relaunch cell ${i + 1} to apply the edited proxy`}
                                                        onClick={() => commitProxy(i, rawProxy)}
                                                    />
                                                </Tooltip>
                                            )}
                                        </div>
                                    </TableCell>
                                    );
                                case 'url':
                                    return (
                                    <TableCell key='url'>
                                        <Input
                                            size='small'
                                            appearance='filled-darker'
                                            className={styles.cellInput}
                                            aria-label={`Cell ${i + 1} URL`}
                                            value={
                                                urlEditing.has(i)
                                                    ? urlEditing.get(i)!
                                                    : displayUrl
                                            }
                                            placeholder='https://…'
                                            title={
                                                live
                                                    ? 'Press Enter to navigate'
                                                    : 'Press Enter to store URL'
                                            }
                                            onChange={(_e, d) =>
                                                setUrlEditing((prev) =>
                                                    new Map(prev).set(
                                                        i,
                                                        d.value,
                                                    ),
                                                )
                                            }
                                            onFocus={() =>
                                                setUrlEditing((prev) =>
                                                    new Map(prev).set(
                                                        i,
                                                        displayUrl,
                                                    ),
                                                )
                                            }
                                            onBlur={() => {
                                                const val = urlEditing.get(i);
                                                setUrlEditing((prev) => {
                                                    const m = new Map(prev);
                                                    m.delete(i);
                                                    return m;
                                                });
                                                if (val !== undefined)
                                                    setUrlValues((prev) => {
                                                        const n = [...prev];
                                                        n[i] = val;
                                                        return n;
                                                    });
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    const val =
                                                        urlEditing.get(i) ??
                                                        displayUrl;
                                                    commitUrl(i, val);
                                                    setUrlEditing((prev) => {
                                                        const m = new Map(prev);
                                                        m.delete(i);
                                                        return m;
                                                    });
                                                }
                                            }}
                                            input={{
                                                style: {
                                                    fontSize:
                                                        tokens.fontSizeBase200,
                                                },
                                            }}
                                        />
                                    </TableCell>
                                    );
                                case 'browser':
                                    return (
                                    <TableCell key='browser'>
                                        {/* #30 — informational status, not a tab stop.
                                            role="img" makes the tooltip aria-label valid. */}
                                        <Tooltip content={browserTip} relationship='label'>
                                            <div className={styles.statusRow} role='img'>
                                                <div
                                                    className={mergeClasses(
                                                        styles.statusDot,
                                                        rawBrowser === 'loading' &&
                                                            styles.pulse,
                                                    )}
                                                    style={{
                                                        backgroundColor: dotColor,
                                                    }}
                                                />
                                                <span
                                                    className={styles.statusLabel}
                                                    style={{
                                                        color:
                                                            rawBrowser === 'empty'
                                                                ? tokens.colorNeutralForeground4
                                                                : dotColor,
                                                    }}
                                                >
                                                    {browserLabel}
                                                </span>
                                            </div>
                                        </Tooltip>
                                    </TableCell>
                                    );
                                case 'actions':
                                    return (
                                    <TableCell key='actions'>
                                        <div className={styles.actions}>
                                            {live ? (
                                                <>
                                                    {/* #5 — Back/Forward inline when the column is wide enough,
                                                        else folded into the ⋯ menu below. */}
                                                    {actionsWide && (
                                                        <>
                                                            <Tooltip content='Back' relationship='label'>
                                                                <Button appearance='subtle' size='small' icon={<ChevronLeft16Regular />}
                                                                    aria-label={`Cell ${i + 1} back`}
                                                                    onClick={() => window.panoptly.cell.navigateBack(i)} />
                                                            </Tooltip>
                                                            <Tooltip content='Forward' relationship='label'>
                                                                <Button appearance='subtle' size='small' icon={<ChevronRight16Regular />}
                                                                    aria-label={`Cell ${i + 1} forward`}
                                                                    onClick={() => window.panoptly.cell.navigateForward(i)} />
                                                            </Tooltip>
                                                        </>
                                                    )}
                                                    <ReloadAction
                                                        slotIndex={i}
                                                        isLoading={
                                                            status === 'loading'
                                                        }
                                                        navUrl={displayUrl}
                                                        rawProxy={rawProxy}
                                                    />
                                                    <Tooltip
                                                        content={
                                                            muted
                                                                ? 'Unmute this cell'
                                                                : 'Mute this cell'
                                                        }
                                                        relationship='label'
                                                    >
                                                        <Button
                                                            appearance='subtle'
                                                            size='small'
                                                            icon={
                                                                muted ? (
                                                                    <SpeakerMute16Regular />
                                                                ) : (
                                                                    <Speaker216Regular />
                                                                )
                                                            }
                                                            onClick={() =>
                                                                window.panoptly.cell.setMuted(
                                                                    i,
                                                                    !muted,
                                                                )
                                                            }
                                                        />
                                                    </Tooltip>
                                                    <RowActionsMenu
                                                        slotIndex={i}
                                                        rawProxy={rawProxy}
                                                        verification={v}
                                                        navUrl={displayUrl}
                                                        soloed={
                                                            soloedSlot === i
                                                        }
                                                        includeNav={!actionsWide}
                                                    />
                                                    <Tooltip
                                                        content='Close cell'
                                                        relationship='label'
                                                    >
                                                        <Button
                                                            appearance='subtle'
                                                            size='small'
                                                            icon={
                                                                <Dismiss16Regular />
                                                            }
                                                            onClick={() =>
                                                                onCloseCell(i)
                                                            }
                                                        />
                                                    </Tooltip>
                                                </>
                                            ) : (
                                                <Button
                                                    size='small'
                                                    icon={<Add16Regular />}
                                                    onClick={() =>
                                                        window.panoptly.cell.launch(
                                                            i,
                                                            rawProxy,
                                                            displayUrl ||
                                                                'about:blank',
                                                        )
                                                    }
                                                >
                                                    Launch
                                                </Button>
                                            )}
                                        </div>
                                    </TableCell>
                                    );
                                default:
                                    return null;
                            }
                        };

                        return (
                            <TableRow
                                key={i}
                                className={mergeClasses(
                                    styles.row,
                                    hoveredSlot === i && styles.rowHovered,
                                )}
                                onMouseEnter={() => onHoverSlot(i)}
                                onMouseLeave={() => onHoverSlot(null)}
                            >
                                {visibleCols.map((c) => cellFor(c.id))}
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
