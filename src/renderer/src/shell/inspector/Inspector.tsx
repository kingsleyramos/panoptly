import { InspectorFrame } from './InspectorParts'
import { PlaceholderView } from './PlaceholderView'
import { ParkedView } from './ParkedView'
import { LiveView } from './LiveView'
import type { InspectorProps } from './Inspector.types'
import s from './inspector.module.css'

/**
 * The right-hand per-cell inspector. A thin dispatcher: it picks the view for the
 * selected cell's state — placeholder (no URL), parked, empty (no/!live), or the
 * full live-cell view — each in its own file.
 */
export function Inspector(props: InspectorProps): JSX.Element {
  const { cell, onCollapse, newCellLabelMode, onActivateParked, onDeleteParked } = props

  if (cell && cell.isPlaceholder) {
    return <PlaceholderView cell={cell} onCollapse={onCollapse} newCellLabelMode={newCellLabelMode} />
  }
  if (cell && cell.isParked) {
    return (
      <ParkedView
        cell={cell}
        onCollapse={onCollapse}
        newCellLabelMode={newCellLabelMode}
        onActivateParked={onActivateParked}
        onDeleteParked={onDeleteParked}
      />
    )
  }
  if (!cell || !cell.isLive) {
    return (
      <InspectorFrame onCollapse={onCollapse}>
        <div className={s['inspector__empty']}>Click a live cell to inspect its page, proxy, and identity.</div>
      </InspectorFrame>
    )
  }
  return <LiveView {...props} cell={cell} />
}
