import * as React from 'react'
import { ChevronDownIcon, CheckIcon, DragHandleIcon } from '../../ui/icons'
import { Button, Dialog, DialogContent, cx } from '../../ui'
import s from '../appshell.module.css'

/** Table-column visibility + reorder modal (the view-bar "Columns ▾" button).
 *  Lists every reorderable/hideable column (the pinned `#` anchor is excluded by
 *  the caller); drag to reorder with a live drop-line, click to show/hide. */
export function ColumnsControl({
  columns,
  onToggle,
  onReorder,
  onReset,
  onOverlayOpenChange,
}: {
  columns: { id: string; label: string; visible: boolean }[]
  onToggle: (id: string) => void
  onReorder: (order: string[]) => void
  onReset: () => void
  onOverlayOpenChange: (open: boolean) => void
}): JSX.Element {
  const [open, setOpen] = React.useState(false)
  const [order, setOrder] = React.useState<string[]>([])
  // Live drag feedback: which row is being dragged, and which row it's hovering
  // over (so we can draw a drop-line showing where it would land).
  const [dragIdx, setDragIdx] = React.useState<number | null>(null)
  const [overIdx, setOverIdx] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (open) setOrder(columns.map((c) => c.id))
  }, [open, columns])

  const setOpenAndNotify = (o: boolean): void => {
    setOpen(o)
    onOverlayOpenChange(o)
  }

  const byOrder = order.length ? order.map((id) => columns.find((c) => c.id === id)).filter(Boolean) as typeof columns : columns

  const endDrag = (): void => {
    setDragIdx(null)
    setOverIdx(null)
  }
  const onDragStart = (e: React.DragEvent, i: number): void => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(i))
    setDragIdx(i)
  }
  const onDragOver = (e: React.DragEvent, i: number): void => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (i !== overIdx) setOverIdx(i)
  }
  const onDrop = (e: React.DragEvent, toIdx: number): void => {
    e.preventDefault()
    const fromIdx = Number(e.dataTransfer.getData('text/plain'))
    endDrag()
    if (fromIdx === toIdx || Number.isNaN(fromIdx)) return
    const next = [...order]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setOrder(next)
    onReorder(next)
  }
  // Where the drop-line shows on the hovered row: above when dragging upward,
  // below when dragging downward (matches the splice insertion point).
  const dropEdge = (i: number): 'above' | 'below' | null => {
    if (dragIdx === null || overIdx !== i || dragIdx === i) return null
    return dragIdx < i ? 'below' : 'above'
  }

  return (
    <>
      <Button
        variant="default"
        size="sm"
        className={s['bar-button--dim']}
        iconRight={<ChevronDownIcon size={13} />}
        aria-label="Columns"
        onClick={() => setOpenAndNotify(true)}
      >
        Columns
      </Button>
      <Dialog open={open} onOpenChange={setOpenAndNotify}>
        <DialogContent
          title="Columns"
          width={360}
          footer={
            <>
              <Button variant="subtle" onClick={onReset}>Reset to defaults</Button>
              <Button variant="primary" onClick={() => setOpenAndNotify(false)}>Done</Button>
            </>
          }
        >
          <div className={s['columns']}>
            <div className={s['columns__hint']}>Drag <DragHandleIcon size={11} aria-hidden /> to reorder · click to show/hide</div>
            {byOrder.map((col, i) => {
              const edge = dropEdge(i)
              return (
              <div
                key={col.id}
                className={cx(
                  s['columns__row'],
                  dragIdx === i && s['columns__row--dragging'],
                  edge === 'above' && s['columns__row--drop-above'],
                  edge === 'below' && s['columns__row--drop-below'],
                )}
                draggable
                onDragStart={(e) => onDragStart(e, i)}
                onDragOver={(e) => onDragOver(e, i)}
                onDragEnd={endDrag}
                onDrop={(e) => onDrop(e, i)}
                onClick={() => onToggle(col.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(col.id) }}
                aria-pressed={col.visible}
              >
                <span className={s['columns__drag-handle']} aria-hidden><DragHandleIcon size={14} /></span>
                <span className={cx(s['columns__check'], col.visible && s['columns__check--on'])} aria-hidden>
                  {col.visible ? <CheckIcon size={13} /> : null}
                </span>
                <span className={s['columns__label']}>{col.label}</span>
              </div>
            )})}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
