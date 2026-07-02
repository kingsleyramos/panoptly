import * as React from 'react'
import { ChevronDownIcon } from '../../ui/icons'
import { Button, Input, SegmentedControl, Select, Popover, cx } from '../../ui'
import { VIEWPORT_PRESETS, clampViewportWidth } from '../../../../shared/emulation'
import { LOCATIONS, findLocation } from '../../../../shared/locations'
import { noDrag } from '../chromeUtils'
import type { AppShellProps } from '../AppShell.types'
import '../appshell.css'

/** Emulation pill (render mode + viewport width + location spoof) — applies to
 *  every cell and to new launches while active. */
export function EmulationControl({
  emulationMode,
  onSetEmulationMode,
  viewportWidth,
  onSetViewportWidth,
  locationId,
  onSetLocation,
  onOverlayOpenChange,
}: Pick<
  AppShellProps,
  | 'emulationMode'
  | 'onSetEmulationMode'
  | 'viewportWidth'
  | 'onSetViewportWidth'
  | 'locationId'
  | 'onSetLocation'
  | 'onOverlayOpenChange'
>): JSX.Element {
  const [custom, setCustom] = React.useState('')
  const loc = findLocation(locationId)
  const active = emulationMode !== 'off' || viewportWidth > 0 || !!locationId
  const modeLabel = emulationMode === 'mobile' ? 'Mobile' : emulationMode === 'desktop' ? 'Desktop' : 'Auto'
  const label = [modeLabel, viewportWidth > 0 ? `${viewportWidth}px` : null, loc ? loc.label.split(',')[0] : null]
    .filter(Boolean)
    .join(' · ')
  const applyCustom = (): void => {
    const cw = clampViewportWidth(Number(custom))
    if (cw > 0) onSetViewportWidth(cw)
    setCustom('')
  }
  return (
    <Popover
      onOpenChange={onOverlayOpenChange}
      trigger={
        <button className={cx('pill-button', active && 'pill-button--active')} style={noDrag} aria-label="Emulation (device, viewport, location)">
          <span className="pill-button__label">Emulation</span>
          {label}
          <ChevronDownIcon size={14} />
        </button>
      }
    >
      <div className="emulation__popover">
        <div className="emulation__section">
          <span className="view-bar__dim-label">Render mode (all cells + new launches)</span>
          <SegmentedControl
            aria-label="Render mode"
            value={emulationMode}
            onValueChange={onSetEmulationMode}
            options={[
              { value: 'off', label: 'Auto' },
              { value: 'mobile', label: 'Mobile' },
              { value: 'desktop', label: 'Desktop' },
            ]}
          />
        </div>
        <div className="emulation__section">
          <span className="view-bar__dim-label">Viewport width</span>
          <div className="emulation__row">
            <Select
              aria-label="Viewport width"
              value={String(viewportWidth)}
              onValueChange={(v) => onSetViewportWidth(Number(v))}
              options={[
                { value: '0', label: 'Auto (fit cell)' },
                ...VIEWPORT_PRESETS.map((vp) => ({ value: String(vp), label: `${vp}px` })),
              ]}
            />
            <Input
              type="number"
              placeholder="Custom"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyCustom()}
              className="emulation__viewport-input"
            />
            <Button size="sm" variant="subtle" disabled={!custom.trim()} onClick={applyCustom}>
              Set
            </Button>
          </div>
        </div>
        <div className="emulation__section">
          <span className="view-bar__dim-label">Location (geo + locale spoof)</span>
          <Select
            aria-label="Location"
            value={locationId ?? 'off'}
            onValueChange={(v) => onSetLocation(v === 'off' ? null : v)}
            // M-13: null = AUTO (each cell matches its OWN proxy's country); a city
            // here forces every cell (without a per-cell override) to that location.
            options={[{ value: 'off', label: 'Auto (match each proxy)' }, ...LOCATIONS.map((l) => ({ value: l.id, label: l.label }))]}
          />
        </div>
      </div>
    </Popover>
  )
}
