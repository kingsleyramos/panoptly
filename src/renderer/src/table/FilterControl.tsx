import { Funnel, ChevronDown, X } from 'lucide-react'
import { Popover, Input, cx } from '../ui'
import { type TableFilter, EMPTY_FILTER, filterCount } from './filter'
import s from './filtercontrol.module.css'

const STATUSES = ['live', 'loading', 'dead', 'error', 'crashed']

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
        <button className={cx(s.trigger, count > 0 && s.triggerActive)} aria-label="Filter cells">
          <Funnel size={13} />
          Filter
          {count > 0 && <span className={s.badge}>{count}</span>}
          <ChevronDown size={13} />
        </button>
      }
    >
      <div className={s.pop}>
        <div className={s.head}>
          <span className={s.title}>Filter cells</span>
          <button className={s.clear} disabled={count === 0} onClick={() => onChange(EMPTY_FILTER)}>
            <X size={12} /> Clear all
          </button>
        </div>

        <div className={s.facet}>
          <span className={s.label}>Browser status</span>
          <div className={s.chips}>
            {STATUSES.map((st) => (
              <button key={st} className={cx(s.chip, filter.status.includes(st) && s.chipOn)} onClick={() => toggleStatus(st)}>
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
    <div className={s.facet}>
      <span className={s.label}>{label}</span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}
