import { Button, Pill } from '../../ui'
import { PARK_REASON_TEXT } from '../../lib/parked'
import { InspectorFrame, Section, EditableName } from './InspectorParts'
import type { InspectorCell } from './Inspector.types'
import './inspector.css'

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
      <div className="inspector__section">
        <div className="inspector__section-head">
          <span className="inspector__slot">#{cell.pos ?? cell.slotIndex + 1}</span>
          <Pill variant="soft" color="var(--status-idle)">PARKED</Pill>
        </div>
        <EditableName slotIndex={cell.slotIndex} label={cell.label} mode={newCellLabelMode} defaultName={cell.defaultName} />
        <div className="inspector__empty">
          <div className="inspector__park-why">
            <span>{cell.parkReason ? PARK_REASON_TEXT[cell.parkReason] : 'Parked'}</span>
            {cell.parkDetail && <span className="inspector__park-detail">{cell.parkDetail}</span>}
          </div>
        </div>
      </div>
      {cell.hasProxy && cell.proxy && (
        <Section label="Proxy">
          <div className="inspector__proxy-line">
            <Pill variant="soft">{(cell.proxy.scheme || 'http').toUpperCase()}</Pill>
            <span className="inspector__proxy-host">
              {cell.proxy.host}
              {cell.proxy.port ? `:${cell.proxy.port}` : ''}
            </span>
          </div>
        </Section>
      )}
      <Section label="Parked cell">
        <div className="inspector__parked-actions">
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
