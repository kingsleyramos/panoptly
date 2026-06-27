import { Pill } from '../../ui'
import { InspectorFrame, Section, LivePage, EditableName } from './InspectorParts'
import type { InspectorCell } from './Inspector.types'
import './inspector.css'

/** No-URL placeholder: a configured cell with no browser yet. Only the Live Page
 *  (assign a URL → launches it) + the Proxy summary apply. */
export function PlaceholderView({
  cell,
  onCollapse,
  newCellLabelMode,
}: {
  cell: InspectorCell
  onCollapse: () => void
  newCellLabelMode?: 'number' | 'dash'
}): JSX.Element {
  return (
    <InspectorFrame onCollapse={onCollapse}>
      <div className="inspector__section">
        <div className="inspector__section-head">
          <span className="inspector__slot">#{cell.pos ?? cell.slotIndex + 1}</span>
          <Pill variant="soft" color="var(--status-idle)">NO URL</Pill>
        </div>
        <EditableName slotIndex={cell.slotIndex} label={cell.label} mode={newCellLabelMode} defaultName={cell.defaultName} />
      </div>
      <Section label="Live page">
        <LivePage slotIndex={cell.slotIndex} url={cell.url ?? ''} title="New tab — no page loaded" placeholderMode />
      </Section>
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
    </InspectorFrame>
  )
}
