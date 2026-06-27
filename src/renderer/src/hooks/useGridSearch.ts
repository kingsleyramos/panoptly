import { useCallback, useState } from 'react'

export interface GridSearch {
  /** The live-search query text. */
  filterText: string
  /** Raw setter (the table's "Clear filter" sets it directly). */
  setFilterText: React.Dispatch<React.SetStateAction<string>>
  /** Whether the query was committed (Enter) → the `⌕ N of M` scope chip shows. */
  searchCommitted: boolean
  /** Edit the query; emptying it drops the committed chip. */
  onFilterText: (v: string) => void
  /** Commit the current query (Enter) → show the scope chip. */
  commitSearch: () => void
  /** Clear the query and the committed chip. */
  clearSearch: () => void
}

/**
 * Toolbar live-search state: the query text and whether it's been committed
 * (Enter) into the `⌕ N of M` scope chip. Editing the text to empty (or clearing)
 * drops the chip. (Selecting a result — which also moves grid focus — stays in the
 * component, since it's coupled to the roving focus + tile scroll.)
 */
export function useGridSearch(): GridSearch {
  const [filterText, setFilterText] = useState('')
  const [searchCommitted, setSearchCommitted] = useState(false)

  const onFilterText = useCallback((v: string): void => {
    setFilterText(v)
    if (v.trim() === '') setSearchCommitted(false)
  }, [])
  const commitSearch = useCallback((): void => setSearchCommitted(true), [])
  const clearSearch = useCallback((): void => {
    setFilterText('')
    setSearchCommitted(false)
  }, [])

  return { filterText, setFilterText, searchCommitted, onFilterText, commitSearch, clearSearch }
}
