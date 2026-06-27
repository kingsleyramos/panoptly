import { useCallback, useEffect, useMemo, useState } from 'react'
import { getTableColumns, setTableColumns as persistTableColumns, type TableColumnPrefs } from '../lib/uiState'
import { seedTableColumnPrefs } from '../config/tableColumns'
import { TABLE_COL_DEFS } from '../table/TableView'

export interface TableColumnsState {
  /** Persisted column prefs (widths / hidden / seeded flag). */
  tableColumns: TableColumnPrefs
  setTableColumns: React.Dispatch<React.SetStateAction<TableColumnPrefs>>
  /** Hidden column ids. */
  hiddenTableCols: string[]
  /** Reorderable column order (the pinned `#` anchor excluded). */
  tableColOrder: string[]
  /** {id,label,visible} for the Columns modal, in current order. */
  columnToggles: { id: string; label: string; visible: boolean }[]
  toggleTableColumn: (id: string) => void
  reorderTableColumns: (order: string[]) => void
  resetTableColumns: () => void
}

/**
 * Config-table column prefs — width / visibility / order — shared by the table and
 * its Columns modal so both edit the same state. Widths persist (debounced). The
 * pinned `#` anchor is kept out of the reorderable/hideable set.
 */
export function useTableColumns(): TableColumnsState {
  const [tableColumns, setTableColumns] = useState<TableColumnPrefs>(() => seedTableColumnPrefs(getTableColumns()))
  useEffect(() => {
    const t = setTimeout(() => persistTableColumns(tableColumns), 200)
    return () => clearTimeout(t)
  }, [tableColumns])

  const [hiddenTableCols, setHiddenTableCols] = useState<string[]>(
    () => TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id),
  )
  const [tableColOrder, setTableColOrder] = useState<string[]>(
    () => TABLE_COL_DEFS.filter((c) => !c.pinned).map((c) => c.id),
  )
  const columnToggles = useMemo(
    () =>
      (tableColOrder
        .map((id) => TABLE_COL_DEFS.find((c) => c.id === id))
        .filter(Boolean) as typeof TABLE_COL_DEFS).map((c) => ({
        id: c.id,
        label: c.label,
        visible: !hiddenTableCols.includes(c.id),
      })),
    [hiddenTableCols, tableColOrder],
  )
  const toggleTableColumn = useCallback((id: string): void => {
    setHiddenTableCols((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }, [])
  const reorderTableColumns = useCallback((order: string[]): void => {
    setTableColOrder(order)
  }, [])
  const resetTableColumns = useCallback((): void => {
    setHiddenTableCols(TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id))
    setTableColOrder(TABLE_COL_DEFS.filter((c) => !c.pinned).map((c) => c.id))
  }, [])

  return {
    tableColumns,
    setTableColumns,
    hiddenTableCols,
    tableColOrder,
    columnToggles,
    toggleTableColumn,
    reorderTableColumns,
    resetTableColumns,
  }
}
