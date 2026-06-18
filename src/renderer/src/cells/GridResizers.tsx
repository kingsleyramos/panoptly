import * as React from 'react'
import { makeStyles, tokens } from '@fluentui/react-components'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface GridResizersProps {
  slotRects: Rect[]
  cols: number
  rows: number
  gap: number
  outerPad: number
  topOffset: number
  /** computeLayout area width (window width - 2*outerPad). */
  totalWidth: number
  /** computeLayout area height. */
  totalHeight: number
  colWeights: number[]
  rowWeights: number[]
  onColWeights: (w: number[]) => void
  onRowWeights: (w: number[]) => void
}

const useStyles = makeStyles({
  vHandle: {
    position: 'absolute',
    width: '8px',
    cursor: 'col-resize',
    zIndex: 5,
    touchAction: 'none',
    borderRadius: tokens.borderRadiusSmall,
    ':hover': { backgroundColor: tokens.colorBrandBackground },
  },
  hHandle: {
    position: 'absolute',
    height: '8px',
    cursor: 'row-resize',
    zIndex: 5,
    touchAction: 'none',
    borderRadius: tokens.borderRadiusSmall,
    ':hover': { backgroundColor: tokens.colorBrandBackground },
  },
})

const MIN = 0.15 // minimum weight per cell (keeps a column/row from collapsing)

/**
 * Shift weight between cell `index` and `index+1` by `deltaFrac` of the total
 * (the fraction of the axis the divider was dragged). The pair's combined
 * weight is preserved; each side is clamped to `min`. Pure — unit-tested.
 */
export function shiftWeights(weights: number[], index: number, deltaFrac: number, min = MIN): number[] {
  const total = weights.reduce((a, b) => a + b, 0)
  const sum = weights[index] + weights[index + 1]
  let a = weights[index] + deltaFrac * total
  a = Math.max(min, Math.min(a, sum - min))
  const next = [...weights]
  next[index] = a
  next[index + 1] = sum - a
  return next
}

/**
 * Drag dividers that resize whole grid columns/rows by shifting weight between
 * the two cells adjacent to the divider. The weights are owned by App (which
 * also feeds them to the native-view layout), so dragging reflows both the DOM
 * tiles and the browser views together.
 */
export function GridResizers(props: GridResizersProps): JSX.Element | null {
  const styles = useStyles()
  const { slotRects, cols, rows, gap, outerPad, topOffset, totalWidth, totalHeight, colWeights, rowWeights, onColWeights, onRowWeights } = props
  const drag = React.useRef<{ axis: 'col' | 'row'; index: number; start: number; weights: number[] } | null>(null)

  if (slotRects.length < cols * rows || cols * rows === 0) return null

  const gridTop = slotRects[0].y + topOffset
  const gridBottom = slotRects[(rows - 1) * cols].y + topOffset + slotRects[(rows - 1) * cols].height
  const gridLeft = slotRects[0].x + outerPad
  const gridRight = slotRects[cols - 1].x + outerPad + slotRects[cols - 1].width

  const apply = (axis: 'col' | 'row', clientPos: number): void => {
    const d = drag.current
    if (!d) return
    const span = axis === 'col' ? totalWidth : totalHeight
    const next = shiftWeights(d.weights, d.index, (clientPos - d.start) / span)
    if (axis === 'col') onColWeights(next)
    else onRowWeights(next)
  }

  const begin = (axis: 'col' | 'row', index: number, clientStart: number, weights: number[], e: React.PointerEvent): void => {
    e.preventDefault()
    drag.current = { axis, index, start: clientStart, weights: [...weights] }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent): void => {
    const d = drag.current
    if (d) apply(d.axis, d.axis === 'col' ? e.clientX : e.clientY)
  }
  const end = (e: React.PointerEvent): void => {
    if (!drag.current) return
    ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    drag.current = null
  }

  return (
    <>
      {Array.from({ length: cols - 1 }, (_, k) => {
        const x = slotRects[k].x + outerPad + slotRects[k].width + gap / 2
        return (
          <div
            key={`c${k}`}
            className={styles.vHandle}
            style={{ left: x - 4, top: gridTop, height: gridBottom - gridTop }}
            onPointerDown={(e) => begin('col', k, e.clientX, colWeights, e)}
            onPointerMove={onMove}
            onPointerUp={end}
          />
        )
      })}
      {Array.from({ length: rows - 1 }, (_, r) => {
        const y = slotRects[r * cols].y + topOffset + slotRects[r * cols].height + gap / 2
        return (
          <div
            key={`r${r}`}
            className={styles.hHandle}
            style={{ top: y - 4, left: gridLeft, width: gridRight - gridLeft }}
            onPointerDown={(e) => begin('row', r, e.clientY, rowWeights, e)}
            onPointerMove={onMove}
            onPointerUp={end}
          />
        )
      })}
    </>
  )
}
