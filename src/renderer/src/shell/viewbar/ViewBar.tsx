import { CloseIcon, DownloadIcon, SearchIcon, SelectModeIcon, SoloIcon } from '../../ui/icons'
import { Button, SegmentedControl, Tooltip } from '../../ui'
import { VIEWBAR_HEIGHT } from '../../../../shared/constants'
import { FilterControl } from '../../table/FilterControl'
import { StatusLegendDialog } from '../../surfaces/StatusLegendDialog'
import { noDrag } from '../chromeUtils'
import { GridSizingControl } from './GridSizingControl'
import { ColumnsControl } from './ColumnsControl'
import { StatusLegend } from './StatusLegend'
import type { ViewMode } from '../../lib/uiState'
import type { AppShellProps, SearchData } from '../AppShell.types'
import '../appshell.css'

/** The second app-chrome row: the Grid/Split/Table switch, Export, grid sizing,
 *  the table filter + committed-search scope chip, the Columns modal trigger,
 *  Select mode, and the status legend. */
export function ViewBar(props: AppShellProps & { search: SearchData }): JSX.Element {
  const {
    rows,
    cols,
    setGridSize,
    gridCount,
    gridSizing,
    onSetGridSizing,
    searchCommitted,
    tableFilter,
    onTableFilterChange,
    selectMode,
    onToggleSelectMode,
    viewMode,
    onViewModeChange,
    columnToggles,
    onToggleColumn,
    onReorderColumns,
    onResetTableColumns,
    statusCounts,
    onClearSearch,
    onOverlayOpenChange,
    onExportWorkspace,
    onExportResults,
    soloedSlot,
    onExitSolo,
    search,
  } = props
  const { query, matchCount, totalCells } = search

  return (
    <div className="view-bar" style={{ ...noDrag, height: VIEWBAR_HEIGHT }}>
      <SegmentedControl
        aria-label="View"
        value={viewMode}
        onValueChange={(v) => v !== viewMode && onViewModeChange(v as ViewMode)}
        options={[
          { value: 'grid', label: 'Grid', testid: 'grid-toggle' },
          { value: 'split', label: 'Split', testid: 'split-toggle' },
          { value: 'table', label: 'Table', testid: 'advanced-toggle' },
        ]}
      />

      {/* Expand mode indicator (GRID-10). Native cell views composite above the
          DOM, so a floating "you're expanded" chip over the grid isn't possible —
          this lives in chrome instead, right where the mode was entered from. */}
      {soloedSlot != null && (
        <span className="scope-chip" title="One cell is expanded to fill the grid. Press Esc, or click here, to exit.">
          <SoloIcon size={12} />
          <span className="scope-chip__count">Expand</span>
          <button type="button" className="scope-chip__clear" aria-label="Collapse" onClick={onExitSolo}>
            <CloseIcon size={11} />
          </button>
        </span>
      )}

      {/* Context-aware: in Table view you're looking at results data, so Export
          exports the results; elsewhere it exports the workspace config (the
          toolbar menu still offers both explicitly). */}
      <Tooltip content={viewMode === 'table' ? 'Export results (table data)' : 'Export workspace (proxies, URLs, emulation)'}>
        <Button
          variant="default"
          size="sm"
          className="bar-button--dim"
          iconLeft={<DownloadIcon size={14} />}
          onClick={viewMode === 'table' ? onExportResults : onExportWorkspace}
        >
          Export…
        </Button>
      </Tooltip>

      {/* Grid-size presets only make sense where a grid is visible, so they're
          hidden in Table view. */}
      {viewMode !== 'table' && (
        <>
          <div className="view-bar__divider" />
          <GridSizingControl
            sizing={gridSizing}
            onChange={onSetGridSizing}
            onOverlayOpenChange={onOverlayOpenChange}
            rows={rows}
            cols={cols}
            gridCount={gridCount}
            setGridSize={setGridSize}
          />
        </>
      )}

      <div className="view-bar__divider" />
      <FilterControl
        filter={tableFilter}
        onChange={onTableFilterChange}
        onOverlayOpenChange={onOverlayOpenChange}
      />

      {/* Committed live-search filter (Enter): a `⌕ N of M` scope chip the
          user can dismiss to clear the grid filter. */}
      {searchCommitted && query !== '' && (
        <span className="scope-chip" title={`Search "${query}" — ${matchCount} of ${totalCells} cells`}>
          <SearchIcon size={12} />
          <span className="scope-chip__count">
            {matchCount} of {totalCells}
          </span>
          <button
            type="button"
            className="scope-chip__clear"
            aria-label="Clear search filter"
            onClick={onClearSearch}
          >
            <CloseIcon size={11} />
          </button>
        </span>
      )}

      {/* Column visibility applies wherever the table pane shows (Split + Table). */}
      {viewMode !== 'grid' && (
        <>
          <div className="view-bar__divider" />
          <ColumnsControl
            columns={columnToggles}
            onToggle={onToggleColumn}
            onReorder={onReorderColumns}
            onReset={onResetTableColumns}
            onOverlayOpenChange={onOverlayOpenChange}
          />
        </>
      )}

      {/* Select mode is available in every view: it toggles checkbox overlays
          on grid tiles and adds a separate sticky checkbox column to the table
          (the # column stays put). */}
      <div className="view-bar__divider" />
      <Tooltip content="Select cells for bulk actions">
        <Button
          variant={selectMode ? 'primary' : 'subtle'}
          size="sm"
          iconLeft={<SelectModeIcon size={14} />}
          onClick={onToggleSelectMode}
          aria-pressed={selectMode}
        >
          Select
        </Button>
      </Tooltip>

      <div className="view-bar__spacer" />

      {/* CPU/RAM live only in the footer status bar, not the top bar. */}

      <StatusLegend counts={statusCounts} />

      {/* The user guide now opens from the bottom of Settings (and F1 / the
          app menu), so it's no longer a view-bar button. */}
      <StatusLegendDialog />
    </div>
  )
}
