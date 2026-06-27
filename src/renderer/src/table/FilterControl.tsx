import { ChevronDownIcon, CloseIcon, FilterIcon } from '../ui/icons'
import { Popover, Input, cx } from '../ui'
import { type TableFilter, EMPTY_FILTER, filterCount } from './filter'
import './filtercontrol.css'

// 'dead' and 'error' both surface as the "error" label/row, so the facet offers a
// single "error" chip (not a separate "dead").
const STATUSES = ['live', 'loading', 'error', 'crashed']

export interface FilterControlProps {
  filter: TableFilter
  onChange: (f: TableFilter) => void
  /** Hide native cell views while the popover is open (grid mode occlusion). */
  onOverlayOpenChange?: (open: boolean) => void
}

export function FilterControl({ filter, onChange, onOverlayOpenChange }: FilterControlProps): JSX.Element {
  const count = filterCount(filter)
  const set = (patch: Partial<TableFilter>): void => onChange({ ...filter, ...patch })
  const toggleStatus = (st: string): void =>
    set({ status: filter.status.includes(st) ? filter.status.filter((x) => x !== st) : [...filter.status, st] })

  return (
    <Popover
      align="end"
      onOpenChange={onOverlayOpenChange}
      trigger={
        <button className={cx('filter-control__trigger', count > 0 && 'filter-control__trigger--active')} aria-label="Filter cells">
          <FilterIcon size={13} />
          Filter
          {count > 0 && <span className="filter-control__badge">{count}</span>}
          <ChevronDownIcon size={13} />
        </button>
      }
    >
      <div className="filter-control__pop">
        <div className="filter-control__head">
          <span className="filter-control__title">Filter cells</span>
          <button className="filter-control__clear" disabled={count === 0} onClick={() => onChange(EMPTY_FILTER)}>
            <CloseIcon size={12} /> Clear all
          </button>
        </div>

        <div className="filter-control__facet">
          <span className="filter-control__label">Browser status</span>
          <div className="filter-control__chips">
            {STATUSES.map((st) => (
              <button key={st} className={cx('filter-control__chip', filter.status.includes(st) && 'filter-control__chip--on')} onClick={() => toggleStatus(st)}>
                {st}
              </button>
            ))}
          </div>
        </div>

        <Facet label="Location" value={filter.geo} onChange={(v) => set({ geo: v })} placeholder="City or country" />
        <Facet label="Exit IP" value={filter.ip} onChange={(v) => set({ ip: v })} placeholder="e.g. 203.0.113" />
        <Facet label="URL / Domain" value={filter.url} onChange={(v) => set({ url: v })} placeholder="e.g. example.com" />
        <Facet label="Proxy host" value={filter.proxyHost} onChange={(v) => set({ proxyHost: v })} placeholder="host or :port" />
      </div>
    </Popover>
  )
}

function Facet({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
}): JSX.Element {
  return (
    <div className="filter-control__facet">
      <span className="filter-control__label">{label}</span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}
