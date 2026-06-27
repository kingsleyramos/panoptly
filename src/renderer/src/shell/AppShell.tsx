import * as React from 'react'
import { CHROME_HEIGHT } from '../../../shared/constants'
import { drag } from './chromeUtils'
import { Toolbar } from './topbar/Toolbar'
import { ViewBar } from './viewbar/ViewBar'
import { matchField, type SearchCellRow, type SearchMatchField } from './searchCells'
import type { AppShellProps, SearchData } from './AppShell.types'
import s from './appshell.module.css'

// Re-export the public prop/menu types so existing importers
// (`import { AppShell, type MenuId } from './shell/AppShell'`) keep working
// after the toolbar/view-bar split.
export type { MenuId, AppShellProps } from './AppShell.types'

/**
 * The app chrome: two stacked rows — the {@link Toolbar} (top bar) and the
 * {@link ViewBar} (view bar) — over the frameless window. Each row and its
 * controls live in their own file; this component only wires shared state.
 *
 * The one piece of cross-row state is the live search: the toolbar's SearchBox
 * dropdown and the view-bar's committed `⌕ N of M` scope chip read the same
 * match set, so it's computed here once and passed to both as `search`.
 */
export function AppShell(props: AppShellProps): JSX.Element {
  const query = props.filterText.trim()
  const searchHits = React.useMemo(
    () =>
      query
        ? props.searchCells
            .map((row) => ({ row, field: matchField(row, query) }))
            .filter((h): h is { row: SearchCellRow; field: SearchMatchField } => h.field !== null)
        : [],
    [props.searchCells, query],
  )
  const search: SearchData = {
    query,
    hits: searchHits,
    matchCount: searchHits.length,
    totalCells: props.searchCells.length,
  }

  return (
    <div className={s['app-chrome']} style={{ ...drag, height: CHROME_HEIGHT }} data-testid="toolbar">
      <Toolbar {...props} search={search} />
      <ViewBar {...props} search={search} />
    </div>
  )
}
