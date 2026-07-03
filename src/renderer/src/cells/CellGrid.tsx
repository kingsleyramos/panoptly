import React, {useEffect, useRef} from 'react'
import {computeGridLayout, scrollGutter} from '../../../shared/layout'
import {
    CHROME_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    GRID_PAGER_THICKNESS,
    GRID_SCROLLBAR_THICKNESS,
    GRID_SCROLL_GAP,
} from '../../../shared/constants'
import type {
    AppSettings,
    CellInfo,
    CellLabelMode,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    EmulationMode,
    GridStatePayload,
    MirrorStatePayload,
} from '../../../shared/types'
import type {GridSizingPref} from '../lib/uiState'
import {CellTile} from './CellTile'
import {GridPager} from './GridPager'
import {deviceBadgeVisible} from './deviceBadge'

export interface CellGridProps {
    /** Full window width (from useWindowSize in App). */
    width: number
    /** Height available for cells (height - CHROME_HEIGHT - currentPanelHeight - bottomInset). */
    cellAreaHeight: number
    /** Top offset inside the grid area (drag-handle + GRID_TOP_PAD). */
    gridTopOffset: number
    /** Left side-panel width. */
    railWidth: number
    /** Right side-panel width. */
    inspectorWidth: number
    /** Panel height offset for the grid div's `top` CSS value. */
    currentPanelHeight: number
    /** Bottom inset (status bar + bulk bar + gov panel) for the grid div's `bottom` CSS value. */
    bottomInset: number
    /** Authoritative grid layout from main (cells, cols, rows, gap). */
    gridState: GridStatePayload
    /** Sizing mode + scroll direction (persisted). */
    gridSizing: GridSizingPref
    /** Current page (Pages mode). */
    gridPage: number
    changeGridPage: (page: number) => void
    /** Current scroll offset (Snap-scroll). */
    gridScroll: {left: number; top: number}
    setGridScroll: React.Dispatch<React.SetStateAction<{left: number; top: number}>>
    /** Memoized slot→CellInfo map (derived from gridState.cells). */
    cellMap: Map<number, CellInfo>
    /** Per-cell nav state (URL, canGoBack, isLoading …). */
    navStates: Map<number, CellNavStatePayload>
    /** Per-cell proxy verification result. */
    proxyVerified: Map<number, CellProxyVerifiedPayload>
    hoveredSlot: number | null
    setHoveredSlot: (slot: number | null) => void
    soloedSlot: number | null
    focusedSlot: number
    setFocusedSlot: React.Dispatch<React.SetStateAction<number>>
    handleCellKeyDown: (e: React.KeyboardEvent) => void
    selectMode: boolean
    selectedSlots: Set<number>
    onSelectSlot: (slot: number, mods: { shift: boolean; meta: boolean }) => void
    mirror: MirrorStatePayload
    chromeVisible: boolean
    cellLabel: CellLabelMode
    emulationMode: EmulationMode
    appSettings: AppSettings
    addCell: () => void
    onActivateParked: (slotIndex: number, partition?: string) => void
    onDeleteParked: (partition?: string) => void
    onMakeLeader: (slot: number) => void
}

export function CellGrid({
    width,
    cellAreaHeight,
    gridTopOffset,
    railWidth,
    inspectorWidth,
    currentPanelHeight,
    bottomInset,
    gridState,
    gridSizing,
    gridPage,
    changeGridPage,
    gridScroll,
    setGridScroll,
    cellMap,
    navStates,
    proxyVerified,
    hoveredSlot,
    setHoveredSlot,
    soloedSlot,
    focusedSlot,
    setFocusedSlot,
    handleCellKeyDown,
    selectMode,
    selectedSlots,
    onSelectSlot,
    mirror,
    chromeVisible,
    cellLabel,
    emulationMode,
    appSettings,
    addCell,
    onActivateParked,
    onDeleteParked,
    onMakeLeader,
}: CellGridProps): JSX.Element {
    // Throttles the Snap-scroll wheel so one flick steps one whole line, not many.
    const wheelTsRef = useRef(0)

    // Latest grid keyboard handler (paging / snap-stepping); a stable window
    // listener calls through this ref so it always sees current state.
    const gridNavRef = useRef<(e: KeyboardEvent) => void>(() => {})
    useEffect(() => {
        const onKey = (e: KeyboardEvent): void => gridNavRef.current(e)
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [])

    // Cells that exist (active + placeholders), packed in display order.
    const cellCount = gridState.cells.length
    // Reserve a strip (+ spacing) for the pager / snap indicator; subtract the
    // SAME gutter main uses so the DOM tiles and native views stay aligned.
    const sg = scrollGutter(gridSizing.mode, gridSizing.dir, cellCount, gridState.cols, gridState.rows, GRID_PAGER_THICKNESS, GRID_SCROLLBAR_THICKNESS, GRID_SCROLL_GAP)
    const gridAreaW = width - GRID_OUTER_PAD * 2 - railWidth - inspectorWidth - sg.right
    const gridAreaH = cellAreaHeight - gridTopOffset - GRID_OUTER_PAD - sg.bottom

    // Single source of truth shared with main (computeGridLayout). A cell is
    // shown whole or hidden (native views can't be clipped); off-page (Pages) /
    // scrolled-off (Snap-scroll) cells come back visible:false and don't render.
    const horiz = gridSizing.dir === 'horizontal'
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
    })
    const slotRects = gridLayoutResult.cells
    const pageCount = gridLayoutResult.pageCount
    const curPage = gridLayoutResult.page
    const gridScrollable = gridSizing.mode === 'scroll' && gridLayoutResult.scrollable
    // Snap step = one whole line (tile + gap) along the active scroll axis.
    const scrollStep = (horiz ? gridLayoutResult.colW : gridLayoutResult.rowH) + gridState.gap
    const scrollMax = horiz
        ? Math.max(0, gridLayoutResult.contentW - gridAreaW)
        : Math.max(0, gridLayoutResult.contentH - gridAreaH)
    const curScroll = horiz ? gridScroll.left : gridScroll.top

    // Apply a clamped scroll offset along the active axis (reports to main so the
    // native views follow). The cross axis is always 0 in Snap-scroll.
    const applyScroll = (next: number): void => {
        const v = Math.min(scrollMax, Math.max(0, next))
        if (v === curScroll) return
        const off = horiz ? {left: v, top: 0} : {left: 0, top: v}
        setGridScroll(off)
        void window.panoptly.grid.setScroll(off.left, off.top)
    }
    // Step one whole line in the scroll direction (wheel notch / arrow key) —
    // a discrete snap, not an animated scroll.
    const stepScroll = (dir: 1 | -1): void => {
        if (scrollStep <= 0) return
        applyScroll((Math.round(curScroll / scrollStep) + dir) * scrollStep)
    }
    // Snap-scroll wheel: one notch = one whole line, instantly. Throttled so a
    // single trackpad flick doesn't skip several lines.
    const onGridWheel = (e: React.WheelEvent): void => {
        if (!gridScrollable) return
        const d = horiz ? e.deltaX || e.deltaY : e.deltaY
        if (d === 0) return
        e.preventDefault()
        const now = Date.now()
        if (now - wheelTsRef.current < 70) return // ~70 ms: empirical pacing for one wheel notch
        wheelTsRef.current = now
        stepScroll(d > 0 ? 1 : -1)
    }

    const onQuickLaunch = (): void => { addCell() }

    // One cell tile (solo + grid share this so the prop list lives once).
    const cellTile = (i: number, style: React.CSSProperties): JSX.Element => {
        const info = cellMap.get(i)
        return (
            <CellTile
                key={i}
                index={i}
                style={style}
                isLive={info?.state === 'live'}
                isPlaceholder={info?.state === 'placeholder'}
                isParked={info?.state === 'parked'}
                parkReason={info?.parkReason}
                parkDetail={info?.parkDetail}
                onActivateParked={() => onActivateParked(i, info?.partition)}
                onDeleteParked={() => onDeleteParked(info?.partition)}
                placeholderUrl={info?.url}
                isHovered={hoveredSlot === i}
                soloed={soloedSlot === i}
                chromeVisible={chromeVisible}
                muted={info?.muted ?? false}
                label={info?.label}
                defaultName={info?.defaultName}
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
                onToggleSelect={(e) => onSelectSlot(i, { shift: !!e?.shiftKey, meta: !!(e?.metaKey || e?.ctrlKey) })}
                onKeyDown={handleCellKeyDown}
                cellLabel={cellLabel}
                mobile={(info?.override?.device ?? emulationMode) === 'mobile'}
                deviceOverridden={deviceBadgeVisible(info?.override?.device, emulationMode)}
                density={appSettings.cellDensity}
                proxyEnforce={appSettings.proxyEnforcementWarn}
                newCellLabelMode={appSettings.newCellLabelMode}
            />
        )
    }

    // One EMPTY pad — non-interactive padding; the lead pad (first after the last
    // active cell) carries a quick-launch (+) to add a browser inline.
    const emptyPad = (key: string, style: React.CSSProperties, lead: boolean): JSX.Element => (
        <div
            key={key}
            data-testid="empty-pad"
            data-lead={lead ? 'true' : 'false'}
            className={lead ? `${'grid__empty-pad'} ${'grid__empty-pad--lead'}` : 'grid__empty-pad'}
            style={style}
            aria-label="Empty grid slot"
        >
            {lead ? (
                <button type="button" className="grid__quick-launch" onClick={onQuickLaunch} aria-label="Add cell" title="Add a cell (Ctrl+Enter)">
                    <span className="grid__quick-launch-plus" aria-hidden>+</span>
                    <span className="grid__quick-launch-text">Add cell</span>
                </button>
            ) : (
                // Non-lead pads label themselves "EMPTY" so a trailing slot reads as an
                // intentional empty position, not a broken/blank tile (owner-requested).
                <span className="grid__empty-pad-label" aria-hidden>EMPTY</span>
            )}
        </div>
    )

    // Grid keyboard: Pages flips pages; Snap-scroll steps one whole
    // line. Ignores typing and cell-focused arrow nav (the roving grid owns
    // those); PageUp/PageDown always act. preventDefault only when it acts.
    gridNavRef.current = (e: KeyboardEvent): void => {
        if (soloedSlot !== null) return
        const t = e.target as HTMLElement | null
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
        const inCell = !!t?.closest?.('[data-testid="cell-tile"]')
        const isArrow = e.key.startsWith('Arrow')
        if (inCell && isArrow) return // roving cell nav owns arrows when a cell is focused
        if (gridSizing.mode === 'pages' && pageCount > 1) {
            const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown'
            const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp'
            if (fwd && curPage < pageCount - 1) { e.preventDefault(); changeGridPage(curPage + 1) }
            else if (back && curPage > 0) { e.preventDefault(); changeGridPage(curPage - 1) }
        } else if (gridScrollable) {
            const fwd = horiz ? e.key === 'ArrowRight' : e.key === 'ArrowDown' || e.key === 'PageDown'
            const back = horiz ? e.key === 'ArrowLeft' : e.key === 'ArrowUp' || e.key === 'PageUp'
            if (fwd) { e.preventDefault(); stepScroll(1) }
            else if (back) { e.preventDefault(); stepScroll(-1) }
        }
    }

    return (
        <div
            className="grid"
            style={{
                // A soloed cell fills the whole content area (ignore the split table
                // pane); otherwise the grid sits below the toolbar + any table pane.
                top: soloedSlot !== null ? CHROME_HEIGHT : CHROME_HEIGHT + currentPanelHeight,
                left: railWidth, right: inspectorWidth, bottom: bottomInset,
                // While soloing, lift the overlay above the table pane (z-9) and
                // split divider (z-11) so the solo chrome/URL bar can't be occluded.
                zIndex: soloedSlot !== null ? 15 : undefined,
            }}
            role="group"
            aria-label="Cell grid, use arrow keys to move between cells"
            onWheel={onGridWheel}
        >
            {soloedSlot !== null && cellMap.get(soloedSlot)?.state === 'live'
                ? cellTile(soloedSlot, {
                      position: 'absolute',
                      left: GRID_OUTER_PAD,
                      // Full-area top pad (no split drag handle) so the DOM chrome
                      // aligns with the native view's getSoloViewBounds.
                      top: GRID_TOP_PAD,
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
                            const info = gridState.cells[p]
                            if (!rect.visible || !info) return null
                            const style: React.CSSProperties = {
                                position: 'absolute',
                                left: rect.x + GRID_OUTER_PAD,
                                top: rect.y + gridTopOffset,
                                width: rect.width,
                                height: rect.height,
                            }
                            return cellTile(info.slotIndex, style)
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
                <div className="grid__scrollbar--vertical" style={{top: gridTopOffset, height: gridAreaH}} aria-hidden>
                    <span
                        className="grid__scrollbar-thumb"
                        style={{
                            top: `${(curScroll / gridLayoutResult.contentH) * 100}%`,
                            height: `${(gridAreaH / gridLayoutResult.contentH) * 100}%`,
                        }}
                    />
                </div>
            )}
            {soloedSlot === null && gridScrollable && horiz && (
                <div className="grid__scrollbar--horizontal" style={{left: GRID_OUTER_PAD, width: gridAreaW}} aria-hidden>
                    <span
                        className="grid__scrollbar-thumb"
                        style={{
                            left: `${(curScroll / gridLayoutResult.contentW) * 100}%`,
                            width: `${(gridAreaW / gridLayoutResult.contentW) * 100}%`,
                        }}
                    />
                </div>
            )}
        </div>
    )
}
