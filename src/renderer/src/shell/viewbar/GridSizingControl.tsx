import {
  ArrowDownIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CircleIcon,
  FitModeIcon,
  MinusIcon,
  PagesModeIcon,
  PlusIcon,
  ScrollModeIcon,
  type LucideIcon,
} from '../../ui/icons'
import { Popover, cx } from '../../ui'
import { noDrag } from '../chromeUtils'
import type { GridSizingPref } from '../../lib/uiState'
import s from '../appshell.module.css'

// ── Grid sizing & scroll (▦ Fit ▾ menu) ──────────────────────────────────────
// Three modes; C×R is the per-screen window. Pages & Snap-scroll add a Direction
// toggle that also sets reading order, so axis and order can't contradict.
const SIZING_MODES: { value: GridSizingPref['mode']; icon: LucideIcon; label: string; hint: string }[] = [
  { value: 'fit', icon: FitModeIcon, label: 'Fit', hint: 'Everything on one screen — cells shrink to fit. No scrolling.' },
  { value: 'pages', icon: PagesModeIcon, label: 'Pages', hint: 'Whole cells only — flip a full screen at a time.' },
  { value: 'scroll', icon: ScrollModeIcon, label: 'Snap-scroll', hint: 'Whole cells only — scroll, snapping to complete rows or columns.' },
]

function DimStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}): JSX.Element {
  return (
    <div className={s['grid-sizing__step-row']}>
      <span className={s['view-bar__dim-label']}>{label}</span>
      <div className={s['grid-sizing__step-control']}>
        <button type="button" className={s['grid-sizing__step-button']} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <MinusIcon size={13} />
        </button>
        <span className={s['grid-sizing__step-value']}>{value}</span>
        <button type="button" className={s['grid-sizing__step-button']} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <PlusIcon size={13} />
        </button>
      </div>
    </div>
  )
}

/** Grid sizing pill (the ▦ Fit ▾ menu): cols×rows steppers + the Fit/Pages/Snap-
 *  scroll mode picker + (non-Fit) a scroll-direction toggle. */
export function GridSizingControl({
  sizing,
  onChange,
  onOverlayOpenChange,
  rows,
  cols,
  setGridSize,
}: {
  sizing: GridSizingPref
  onChange: (next: GridSizingPref) => void
  onOverlayOpenChange: (open: boolean) => void
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
}): JSX.Element {
  const active = SIZING_MODES.find((m) => m.value === sizing.mode) ?? SIZING_MODES[0]
  const ActiveIcon = active.icon
  // C×R is the per-screen WINDOW, not total capacity (grid-sizing-redesign §3):
  // shrinking the grid never orphans cells — they spread across more pages / a
  // longer scroll. So resizes apply immediately, with no active-cell floor.
  const trySetGrid = (r: number, c: number): void => {
    setGridSize(r, c)
  }
  const pickMode = (mode: GridSizingPref['mode']): void => {
    onChange({ ...sizing, mode })
  }
  return (
    <Popover
      onOpenChange={(o) => { onOverlayOpenChange(o) }}
      trigger={
        <button className={cx(s['pill-button'], s['view-bar__control'], sizing.mode !== 'fit' && s['pill-button--active'])} style={noDrag} aria-label="Grid sizing and scroll">
          <ActiveIcon size={14} aria-hidden className={s['grid-sizing__mode-glyph']} />
          {active.label}
          <ChevronDownIcon size={14} />
        </button>
      }
    >
      <div className={s['grid-sizing__popover']}>
        <span className={s['view-bar__dim-label']}>Grid sizing &amp; scroll</span>
        {/* The cols × rows steppers are the only way to change the grid window. */}
        <div className={s['grid-sizing__steppers']}>
          <DimStepper label="Columns" value={cols} min={1} max={30} onChange={(c) => trySetGrid(rows, c)} />
          <DimStepper label="Rows" value={rows} min={1} max={20} onChange={(r) => trySetGrid(r, cols)} />
        </div>
        <div className={s['grid-sizing__modes']}>
          {SIZING_MODES.map((m) => {
            const ModeIcon = m.icon
            return (
              <button
                key={m.value}
                type="button"
                className={cx(s['grid-sizing__mode'], sizing.mode === m.value && s['grid-sizing__mode--active'])}
                aria-current={sizing.mode === m.value ? 'true' : undefined}
                onClick={() => pickMode(m.value)}
              >
                <span className={s['grid-sizing__mode-icon']} aria-hidden><ModeIcon size={16} /></span>
                <span className={s['grid-sizing__mode-text']}>
                  <span className={s['grid-sizing__mode-label']}>{m.label}</span>
                  <span className={s['grid-sizing__mode-hint']}>{m.hint}</span>
                </span>
                {sizing.mode === m.value && <CircleIcon size={8} fill="currentColor" aria-hidden className={s['grid-sizing__mode-dot']} />}
              </button>
            )
          })}
        </div>
        {sizing.mode !== 'fit' && (
          <div className={s['grid-sizing__dir-row']}>
            <span className={s['view-bar__dim-label']}>Scroll Direction</span>
            <div className={s['grid-sizing__dir-seg']} role="group" aria-label="Scroll Direction">
              <button
                type="button"
                className={cx(s['grid-sizing__dir-seg-button'], sizing.dir === 'vertical' && s['grid-sizing__dir-seg-button--on'])}
                aria-pressed={sizing.dir === 'vertical'}
                onClick={() => onChange({ ...sizing, dir: 'vertical' })}
              >
                <ArrowDownIcon size={13} aria-hidden /> Vertical
              </button>
              <button
                type="button"
                className={cx(s['grid-sizing__dir-seg-button'], sizing.dir === 'horizontal' && s['grid-sizing__dir-seg-button--on'])}
                aria-pressed={sizing.dir === 'horizontal'}
                onClick={() => onChange({ ...sizing, dir: 'horizontal' })}
              >
                <ArrowRightIcon size={13} aria-hidden /> Horizontal
              </button>
            </div>
          </div>
        )}
      </div>
    </Popover>
  )
}
