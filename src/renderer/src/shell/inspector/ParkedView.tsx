import { Button, Pill } from '../../ui'
import { PARK_REASON_TEXT } from '../../lib/parked'
import { InspectorFrame, Section, EditableName } from './InspectorParts'
import type { InspectorCell } from './Inspector.types'
import s from './inspector.module.css'

/** Parked (suspended) cell: it holds its slot but has no browser. Show why it was
 *  parked + Activate (remount) / Delete (drop the session). */
export function ParkedView({
  cell,
  onCollapse,
  newCellLabelMode,
  onActivateParked,
  onDeleteParked,
}: {
  cell: InspectorCell
  onCollapse: () => void
  newCellLabelMode?: 'number' | 'dash'
  onActivateParked?: (slotIndex: number, partition?: string) => void
  onDeleteParked?: (partition?: string) => void
}): JSX.Element {
  return (
    <InspectorFrame onCollapse={onCollapse}>
      <div className={s['inspector__section']}>
        <div className={s['inspector__section-head']}>
          <span className={s['inspector__slot']}>SLOT {String(cell.slotIndex + 1).padStart(2, '0')}</span>
          <Pill variant="soft" color="var(--status-idle)">PARKED</Pill>
        </div>
        <EditableName slotIndex={cell.slotIndex} label={cell.label} mode={newCellLabelMode} />
        <div className={s['inspector__empty']}>
          <div className={s['inspector__park-why']}>
            <span>{cell.parkReason ? PARK_REASON_TEXT[cell.parkReason] : 'Parked'}</span>
            {cell.parkDetail && <span className={s['inspector__park-detail']}>{cell.parkDetail}</span>}
          </div>
        </div>
      </div>
      {cell.hasProxy && cell.proxy && (
        <Section label="Proxy">
          <div className={s['inspector__proxy-line']}>
            <Pill variant="soft">{(cell.proxy.scheme || 'http').toUpperCase()}</Pill>
            <span className={s['inspector__proxy-host']}>
              {cell.proxy.host}
              {cell.proxy.port ? `:${cell.proxy.port}` : ''}
            </span>
          </div>
        </Section>
      )}
      <Section label="Parked cell">
        <div className={s['inspector__parked-actions']}>
          <Button variant="primary" size="sm" onClick={() => onActivateParked?.(cell.slotIndex, cell.partition)}>
            Activate
          </Button>
          <Button variant="subtle" size="sm" onClick={() => onDeleteParked?.(cell.partition)}>
            Delete
          </Button>
        </div>
      </Section>
    </InspectorFrame>
  )
}
