import * as React from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon } from '../ui/icons'
import type { GridDir } from '../../../shared/layout'
import s from './gridPager.module.css'

interface GridPagerProps {
  dir: GridDir
  page: number
  pageCount: number
  onPage: (page: number) => void
  /** Grid-top band offset (matches the cell rects). */
  topOffset: number
  /** Grid area (the cells span this, minus the reserved gutter). */
  areaW: number
  areaH: number
  thickness: number
  outerPad: number
  /** Spacing between the cells and the pager. */
  gap: number
}

/**
 * The Pages-mode page-scrollbar (spec §7). It follows the scroll axis and sits
 * IN FLOW in the strip reserved by pagerInset, so it never covers a cell:
 *   vertical   → right rail (segments stacked, chevrons + count stacked upright)
 *   horizontal → bottom strip (segments left→right, chevrons grouped with count)
 * The filled segment is the current page (a scrollbar "thumb"); click any
 * segment to jump, the chevrons step ±1.
 */
export function GridPager({
  dir,
  page,
  pageCount,
  onPage,
  topOffset,
  areaW,
  areaH,
  thickness,
  outerPad,
  gap,
}: GridPagerProps): JSX.Element {
  const vertical = dir !== 'horizontal'
  const atStart = page <= 0
  const atEnd = page >= pageCount - 1

  const segs = (
    <div className={vertical ? s['grid-pager__track--vertical'] : s['grid-pager__track--horizontal']}>
      {Array.from({ length: pageCount }, (_, i) => (
        <button
          key={i}
          type="button"
          className={i === page ? `${s['grid-pager__segment']} ${s['grid-pager__segment--on']}` : s['grid-pager__segment']}
          aria-label={`Go to page ${i + 1}`}
          aria-current={i === page ? 'true' : undefined}
          onClick={() => onPage(i)}
        />
      ))}
    </div>
  )

  const prev = (
    <button
      type="button"
      className={atStart ? `${s['grid-pager__chevron']} ${s['grid-pager__chevron--off']}` : s['grid-pager__chevron']}
      aria-label="Previous page"
      disabled={atStart}
      onClick={() => onPage(page - 1)}
    >
      {vertical ? <ChevronUpIcon size={16} /> : <ChevronLeftIcon size={16} />}
    </button>
  )
  const next = (
    <button
      type="button"
      className={atEnd ? `${s['grid-pager__chevron']} ${s['grid-pager__chevron--off']}` : s['grid-pager__chevron']}
      aria-label="Next page"
      disabled={atEnd}
      onClick={() => onPage(page + 1)}
    >
      {vertical ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
    </button>
  )

  // Sit a `gap` clear of the cells (the cells end at outerPad+areaW / +areaH).
  const style: React.CSSProperties = vertical
    ? { position: 'absolute', left: outerPad + areaW + gap, top: topOffset, width: thickness, height: areaH }
    : { position: 'absolute', left: outerPad, top: topOffset + areaH + gap, width: areaW, height: thickness }

  return (
    <div className={vertical ? s['grid-pager__pager--vertical'] : s['grid-pager__pager--horizontal']} style={style} role="group" aria-label="Pages">
      {segs}
      <div className={vertical ? s['grid-pager__cluster--vertical'] : s['grid-pager__cluster--horizontal']}>
        {prev}
        {next}
        <span className={vertical ? s['grid-pager__count--vertical'] : s['grid-pager__count--horizontal']} aria-live="polite">
          {vertical ? (
            <>
              <span>{page + 1}</span>
              <span>/</span>
              <span>{pageCount}</span>
            </>
          ) : (
            `${page + 1} / ${pageCount}`
          )}
        </span>
      </div>
    </div>
  )
}
