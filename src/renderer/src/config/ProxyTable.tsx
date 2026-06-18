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
    MenuItemCheckbox,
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
    Options16Regular,
    MoreHorizontal16Regular,
} from '@fluentui/react-icons';
import {useCellOverlay} from '../hooks/useCellOverlay';
import {CellActionItems} from '../cells/CellActionItems';
import {getTableColumns, setTableColumns} from '../lib/uiState';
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

export type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url';
export type SortDir = 'asc' | 'desc';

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
    displayUrl: string;
    proxyStatusKey: string;
    geoKey: string;
    browserStatusKey: string;
    urlKey: string;
}

interface ProxyTableProps {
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
}

type ColId =
    | 'num'
    | 'proxy'
    | 'ipGeo'
    | 'proxyStatus'
    | 'url'
    | 'browser'
    | 'actions';

/** The "#" numbering column is pinned to this fixed pixel width (not resizable). */
const NUM_WIDTH = 40;

/** Column order, default width (px), whether it can be hidden, and its sort key. */
const COLUMNS: {
    id: ColId;
    label: string;
    width: number;
    optional: boolean;
    sort?: SortCol;
}[] = [
    {id: 'num', label: '#', width: NUM_WIDTH, optional: false, sort: '#'},
    {id: 'proxy', label: 'Proxy', width: 240, optional: true},
    {id: 'ipGeo', label: 'IP / Geo', width: 176, optional: true},
    {
        id: 'proxyStatus',
        label: 'Proxy Status',
        width: 120,
        optional: true,
        sort: 'proxyStatus',
    },
    {id: 'url', label: 'URL', width: 300, optional: true, sort: 'url'},
    {
        id: 'browser',
        label: 'Browser',
        width: 88,
        optional: true,
        sort: 'browserStatus',
    },
    {id: 'actions', label: 'Actions', width: 172, optional: false},
];

/** Browser-status dot color, mapped to Fluent status tokens. */
const STATUS_TOKEN: Record<string, string> = {
    live: tokens.colorStatusSuccessForeground1,
    loading: tokens.colorStatusWarningForeground1,
    error: tokens.colorStatusDangerForeground1,
    dead: tokens.colorStatusDangerForeground1,
    idle: tokens.colorBrandForeground1,
    empty: tokens.colorNeutralForeground4,
};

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
            backgroundColor: tokens.colorNeutralStroke2,
            transitionProperty: 'background-color',
            transitionDuration: tokens.durationFaster,
        },
        ':hover::after': {backgroundColor: tokens.colorBrandStroke1},
    },
    actionsHead: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '4px',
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
    statusLabel: {
        fontSize: tokens.fontSizeBase200,
        fontWeight: tokens.fontWeightSemibold,
        whiteSpace: 'nowrap',
    },
    statusRow: {display: 'flex', alignItems: 'center', gap: '6px'},
    statusDot: {
        width: '8px',
        height: '8px',
        borderRadius: tokens.borderRadiusCircular,
        flexShrink: 0,
    },
    actions: {display: 'flex', gap: '2px'},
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
                        Clear all &amp; reload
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
                        Relaunch — fresh session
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
                        Relaunch — reuse session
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
}: {
    slotIndex: number;
    rawProxy: string;
    verification?: CellProxyVerifiedPayload;
    navUrl: string;
    soloed: boolean;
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
    } = props;

    // ── Column show/hide + resize (persisted) ──────────────────────────────
    const [prefs, setPrefs] = React.useState(() => getTableColumns());
    const prefsRef = React.useRef(prefs);
    prefsRef.current = prefs;
    const [colMenuOpen, setColMenuOpen] = React.useState(false);
    const colOverlay = useCellOverlay();
    const tableRef = React.useRef<HTMLTableElement>(null);
    const scrollRef = React.useRef<HTMLDivElement>(null);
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
    const visibleCols = COLUMNS.filter((c) => isVisible(c.id));
    // "#" is fixed-pixel; the remaining columns share the rest of the width by weight.
    const flexTotal = visibleCols.reduce(
        (sum, c) => (c.id === 'num' ? sum : sum + weightOf(c.id)),
        0,
    );

    const commitPrefs = (next: typeof prefs): void => {
        setPrefs(next);
        setTableColumns(next);
    };
    const resetColumns = (): void => commitPrefs({hidden: [], widths: {}});
    const onColumnsChange = (checked: string[]): void => {
        const hidden = COLUMNS.filter(
            (c) => c.optional && !checked.includes(c.id),
        ).map((c) => c.id);
        commitPrefs({...prefs, hidden});
    };
    const handleColMenuOpenChange = (open: boolean): void => {
        setColMenuOpen(open);
        colOverlay(open);
    };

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
        setPrefs((p) => ({
            ...p,
            widths: {...p.widths, [r.leftId]: left, [r.rightId]: right},
        }));
    };
    const endResize = (e: React.PointerEvent): void => {
        if (!resizeRef.current) return;
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        resizeRef.current = null;
        setTableColumns(prefsRef.current); // persist final widths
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
                                    className={styles.headerCell}
                                    {...sortProps}
                                >
                                    {c.id === 'actions' ? (
                                        <span className={styles.actionsHead}>
                                            <span>{c.label}</span>
                                            <Menu
                                                open={colMenuOpen}
                                                onOpenChange={(_e, d) =>
                                                    handleColMenuOpenChange(
                                                        d.open,
                                                    )
                                                }
                                                checkedValues={{
                                                    cols: visibleCols
                                                        .filter(
                                                            (v) => v.optional,
                                                        )
                                                        .map((v) => v.id),
                                                }}
                                                onCheckedValueChange={(_e, d) =>
                                                    onColumnsChange(
                                                        d.checkedItems,
                                                    )
                                                }
                                            >
                                                <MenuTrigger
                                                    disableButtonEnhancement
                                                >
                                                    <Button
                                                        appearance='subtle'
                                                        size='small'
                                                        aria-label='Show / hide columns'
                                                        icon={
                                                            <Options16Regular />
                                                        }
                                                        onClick={(e) =>
                                                            e.stopPropagation()
                                                        }
                                                    />
                                                </MenuTrigger>
                                                <MenuPopover>
                                                    <MenuList>
                                                        {COLUMNS.filter(
                                                            (col) =>
                                                                col.optional,
                                                        ).map((col) => (
                                                            <MenuItemCheckbox
                                                                key={col.id}
                                                                name='cols'
                                                                value={col.id}
                                                            >
                                                                {col.label}
                                                            </MenuItemCheckbox>
                                                        ))}
                                                        <MenuDivider />
                                                        <MenuItem
                                                            onClick={
                                                                resetColumns
                                                            }
                                                        >
                                                            Reset columns
                                                        </MenuItem>
                                                    </MenuList>
                                                </MenuPopover>
                                            </Menu>
                                        </span>
                                    ) : (
                                        c.label
                                    )}
                                    {resizable && (
                                        <span
                                            className={styles.resizeHandle}
                                            title='Drag to resize'
                                            onPointerDown={(e) =>
                                                startResize(c.id, rightId, e)
                                            }
                                            onPointerMove={onResizeMove}
                                            onPointerUp={endResize}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    )}
                                </TableHeaderCell>
                            );
                        })}
                    </TableRow>
                </TableHeader>
                <TableBody>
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
                            displayUrl,
                        } = row;
                        const proxyValid = parsedProxy?.valid ?? false;
                        const geoDisplay =
                            v && !v.dead
                                ? [v.ip, v.geo].filter(Boolean).join('  ')
                                : '—';
                        const proxyStatusLabel = !hasProxy
                            ? 'No proxy'
                            : v
                              ? v.dead
                                  ? getProxyErrorLabel(v)
                                  : 'Verified'
                              : live
                                ? 'Checking…'
                                : '—';
                        const failTooltip =
                            hasProxy && v?.dead
                                ? getProxyErrorMessage(v)
                                : undefined;
                        const statusColor = !hasProxy
                            ? tokens.colorNeutralForeground4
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
                        const browserLabel =
                            rawBrowser === 'dead' ? 'error' : rawBrowser;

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
                                {isVisible('num') && (
                                    <TableCell className={styles.numCell}>
                                        {i}
                                    </TableCell>
                                )}

                                {isVisible('proxy') && (
                                    <TableCell>
                                        <div className={styles.proxyCell}>
                                            {showProxyLabels && (
                                                <Input
                                                    size='small'
                                                    appearance='filled-darker'
                                                    value={label}
                                                    placeholder='Nickname…'
                                                    className={styles.cellInput}
                                                    title='Optional label for this proxy — shown in the cell grid'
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
                                                            fontSize: '11px',
                                                            fontStyle: 'italic',
                                                        },
                                                    }}
                                                />
                                            )}
                                            <Tooltip
                                                content={
                                                    parsedProxy && !proxyValid
                                                        ? 'Invalid proxy format — expected user:pass@host:port or host:port:user:pass'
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
                                                    placeholder='host:port…'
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
                                )}

                                {isVisible('ipGeo') && (
                                    <TableCell>
                                        <Tooltip
                                            content={
                                                v && !v.dead
                                                    ? `IP: ${v.ip} · ${v.geo} — click to copy`
                                                    : ''
                                            }
                                            relationship='label'
                                            visible={
                                                v && !v.dead ? undefined : false
                                            }
                                        >
                                            <button
                                                className={mergeClasses(
                                                    styles.ipBtn,
                                                    !(v && !v.dead) &&
                                                        styles.ipBtnStatic,
                                                )}
                                                onClick={() =>
                                                    v &&
                                                    !v.dead &&
                                                    navigator.clipboard
                                                        .writeText(v.ip)
                                                        .catch(() => {})
                                                }
                                            >
                                                {geoDisplay}
                                            </button>
                                        </Tooltip>
                                    </TableCell>
                                )}

                                {isVisible('proxyStatus') && (
                                    <TableCell>
                                        <Tooltip
                                            content={failTooltip ?? ''}
                                            relationship='label'
                                            visible={
                                                failTooltip ? undefined : false
                                            }
                                        >
                                            <span
                                                className={styles.statusLabel}
                                                style={{color: statusColor}}
                                            >
                                                {proxyStatusLabel}
                                            </span>
                                        </Tooltip>
                                    </TableCell>
                                )}

                                {isVisible('url') && (
                                    <TableCell>
                                        <Input
                                            size='small'
                                            appearance='filled-darker'
                                            className={styles.cellInput}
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
                                )}

                                {isVisible('browser') && (
                                    <TableCell>
                                        <div className={styles.statusRow}>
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
                                    </TableCell>
                                )}

                                {isVisible('actions') && (
                                    <TableCell>
                                        <div className={styles.actions}>
                                            {live ? (
                                                <>
                                                    <Tooltip
                                                        content='Back'
                                                        relationship='label'
                                                    >
                                                        <Button
                                                            appearance='subtle'
                                                            size='small'
                                                            icon={
                                                                <ChevronLeft16Regular />
                                                            }
                                                            onClick={() =>
                                                                window.panoptly.cell.navigateBack(
                                                                    i,
                                                                )
                                                            }
                                                        />
                                                    </Tooltip>
                                                    <Tooltip
                                                        content='Forward'
                                                        relationship='label'
                                                    >
                                                        <Button
                                                            appearance='subtle'
                                                            size='small'
                                                            icon={
                                                                <ChevronRight16Regular />
                                                            }
                                                            onClick={() =>
                                                                window.panoptly.cell.navigateForward(
                                                                    i,
                                                                )
                                                            }
                                                        />
                                                    </Tooltip>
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
                                )}
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
