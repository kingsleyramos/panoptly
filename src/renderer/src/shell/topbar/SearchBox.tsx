import * as React from 'react'
import { CloseIcon, SearchIcon } from '../../ui/icons'
import { FilterChip, KeyHint, cx } from '../../ui'
import { STATUS_VAR } from '../../lib/cellStatus'
import { noDrag } from '../chromeUtils'
import type { SearchCellRow, SearchMatchField } from '../searchCells'
import type { AppShellProps, SearchData } from '../AppShell.types'
import '../appshell.css'

// Live search dropdown copy: which fields the free-text filter spans, and a few
// one-tap example queries that pre-fill the box.
const SEARCH_FIELDS = ['Label', 'Status', 'Country / city', 'Exit IP', 'Proxy host', 'URL', 'Page title']
const SEARCH_EXAMPLES = ['live', 'US', 'gateway.io', '198.51']
// How many result rows the dropdown lists before collapsing to "+ N more".
const SEARCH_RESULT_CAP = 7
const MATCH_BADGE: Record<SearchMatchField, string> = {
  label: 'label',
  status: 'status',
  geo: 'geo',
  ip: 'ip',
  proxy: 'proxy',
  url: 'url',
  title: 'title',
}

/** Highlight every case-insensitive occurrence of `query` inside `text`. */
function Highlighted({ text, query }: { text: string; query: string }): JSX.Element {
  const q = query.trim()
  if (!q) return <>{text}</>
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const parts: JSX.Element[] = []
  let from = 0
  let at = lower.indexOf(needle, from)
  let key = 0
  while (at !== -1) {
    if (at > from) parts.push(<span key={key++}>{text.slice(from, at)}</span>)
    parts.push(
      <span key={key++} className="search__highlight">
        {text.slice(at, at + needle.length)}
      </span>,
    )
    from = at + needle.length
    at = lower.indexOf(needle, from)
  }
  if (from < text.length) parts.push(<span key={key++}>{text.slice(from)}</span>)
  return <>{parts}</>
}

function SearchResultRow({
  row,
  query,
  field,
  onPick,
}: {
  row: SearchCellRow
  query: string
  field: SearchMatchField
  onPick: () => void
}): JSX.Element {
  // When matching by URL, lead with the (highlighted) URL and push the cell's
  // status + label into the meta line. Otherwise the label leads and the meta
  // carries status / geo / ip / the matched field's value.
  const isUrl = field === 'url'
  const primary = isUrl ? row.url : row.label
  const fieldExtra =
    field === 'proxy' ? row.proxyHost :
    field === 'title' ? row.pageTitle :
    null
  const secondary = isUrl
    ? [row.statusLabel, row.label].filter(Boolean).join(' · ')
    : [row.statusLabel, row.geo, row.ip, fieldExtra].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      className="search__row"
      // mousedown (not click) so a mouse pick fires before the input's blur
      // closes the panel and unmounts it. Keyboard activation (Enter/Space on
      // the focused button) never fires mousedown, only a synthetic click with
      // event.detail === 0 — onClick below catches exactly that case (A11Y-01).
      onMouseDown={(e) => {
        e.preventDefault()
        onPick()
      }}
      onClick={(e) => {
        if (e.detail === 0) onPick()
      }}
    >
      <span
        className={cx('search__dot', row.live && 'search__dot--live')}
        style={{ background: STATUS_VAR[row.statusKey] ?? 'var(--faint)' }}
      />
      <span className="search__row-body">
        <span className="search__row-name">
          <Highlighted text={primary} query={query} />
        </span>
        {secondary && <span className="search__row-meta">{secondary}</span>}
      </span>
      <span className="search__badge">{MATCH_BADGE[field]}</span>
    </button>
  )
}

/** The toolbar's hero "Search cells…" field + its live-results dropdown. Owns the
 *  panel's open state; the match data (hits/counts) is computed once in AppShell
 *  and passed in via `search` so the view-bar scope chip stays in lockstep. */
export function SearchBox({
  filterText,
  onFilterText,
  onSearchSelect,
  onCommitSearch,
  onClearSearch,
  onOverlayOpenChange,
  search,
}: Pick<
  AppShellProps,
  'filterText' | 'onFilterText' | 'onSearchSelect' | 'onCommitSearch' | 'onClearSearch' | 'onOverlayOpenChange'
> & { search: SearchData }): JSX.Element {
  const { query, hits, matchCount, totalCells } = search
  // Native cell views paint over the DOM, so we hide them while the panel is open
  // (as every other toolbar popover does) and reveal the filtered grid when it
  // closes. hideCells/showCells are ref-counted in main, so onOverlayOpenChange
  // must fire exactly once per open/close transition.
  const [searchOpen, setSearchOpen] = React.useState(false)
  const searchOpenRef = React.useRef(false)
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const setSearch = (open: boolean): void => {
    if (searchOpenRef.current === open) return
    searchOpenRef.current = open
    setSearchOpen(open)
    onOverlayOpenChange(open)
  }
  const tryExample = (q: string): void => {
    onFilterText(q)
    searchInputRef.current?.focus()
  }
  const clearSearch = (): void => {
    onClearSearch()
    searchInputRef.current?.focus()
  }
  const pickResult = (slot: number): void => {
    onSearchSelect(slot)
    setSearch(false)
    searchInputRef.current?.blur()
  }

  return (
    <div
      className="search"
      style={noDrag}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSearch(false)
      }}
    >
      <span className="search__icon">
        <SearchIcon size={15} />
      </span>
      <input
        ref={searchInputRef}
        className="search__input"
        style={query ? { fontFamily: 'var(--font-mono)' } : undefined}
        placeholder="Search cells…"
        aria-label="Search cells"
        value={filterText}
        onChange={(e) => onFilterText(e.target.value)}
        onFocus={() => setSearch(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onClearSearch()
            setSearch(false)
            searchInputRef.current?.blur()
          } else if (e.key === 'Enter') {
            if (query) onCommitSearch()
            setSearch(false)
            searchInputRef.current?.blur()
          }
        }}
        spellCheck={false}
      />
      {filterText !== '' && (
        <button
          type="button"
          className="search__clear"
          aria-label="Clear search"
          onMouseDown={(e) => {
            e.preventDefault()
            clearSearch()
          }}
          onClick={(e) => {
            if (e.detail === 0) clearSearch()
          }}
        >
          <CloseIcon size={11} />
        </button>
      )}
      {searchOpen && (
        <div className="search__panel">
          {query === '' ? (
            <div className="search__tips">
              <div className="search__group">
                <div className="search__group-label">Search across</div>
                <div className="search__chips">
                  {SEARCH_FIELDS.map((f) => (
                    <FilterChip key={f} muted>
                      {f}
                    </FilterChip>
                  ))}
                </div>
              </div>
              <div className="search__group">
                <div className="search__group-label">Try</div>
                <div className="search__chips">
                  {SEARCH_EXAMPLES.map((q) => (
                    <FilterChip key={q} onClick={() => tryExample(q)}>
                      {q}
                    </FilterChip>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="search__summary">
                <span className="search__count">
                  {matchCount} of {totalCells} cells
                </span>
                <span className="search__spacer" />
                <span className="search__query">&quot;{query}&quot;</span>
              </div>
              {matchCount > 0 ? (
                <div className="search__results">
                  {hits.slice(0, SEARCH_RESULT_CAP).map(({ row, field }) => (
                    <SearchResultRow
                      key={row.slot}
                      row={row}
                      query={query}
                      field={field}
                      onPick={() => pickResult(row.slot)}
                    />
                  ))}
                  {matchCount > SEARCH_RESULT_CAP && (
                    <div className="search__more">+ {matchCount - SEARCH_RESULT_CAP} more matches</div>
                  )}
                </div>
              ) : (
                <div className="search__empty">
                  <span className="search__empty-icon">
                    <SearchIcon size={18} />
                  </span>
                  <span className="search__empty-title">No cells match</span>
                  <span className="search__empty-hint">
                    Try a label, status, country code, IP, proxy host, URL, or page title.
                  </span>
                  <button
                    type="button"
                    className="search__clear-link"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      clearSearch()
                    }}
                    onClick={(e) => {
                      if (e.detail === 0) clearSearch()
                    }}
                  >
                    Clear search
                  </button>
                </div>
              )}
            </>
          )}
          <div className="search__footer">
            <KeyHint keys="↵">filter grid</KeyHint>
            <KeyHint keys="esc">clear</KeyHint>
          </div>
        </div>
      )}
    </div>
  )
}
