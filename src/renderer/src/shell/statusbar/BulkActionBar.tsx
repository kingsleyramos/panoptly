import { CloseIcon, MapPinIcon, ParkIcon, ReloadIcon, UnmuteIcon, VerifyIcon, ChevronDownIcon } from '../../ui/icons'
import { Button, Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator, cx } from '../../ui'
import { LOCATIONS, applyPresetToIdentity } from '../../../../shared/locations'
import type { IdentityConfig } from '../../../../shared/types'
import './bulkbar.css'

/** Quick-pick subsets that set the selection in one click. */
export type SelectPick = 'all' | 'live' | 'dead' | 'crashed' | 'muted'

const PICKS: { key: SelectPick; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'dead', label: 'Dead' },
  { key: 'crashed', label: 'Crashed' },
  { key: 'muted', label: 'Muted' },
]

export interface BulkActionBarProps {
  count: number
  /** The quick-pick whose subset matches the current selection (highlighted). */
  activePick: SelectPick | null
  onPick: (key: SelectPick) => void
  onReload: () => void
  onMute: () => void
  onVerify: () => void
  onPark: () => void
  onClose: () => void
  onDone: () => void
  /** Apply an identity to every selected cell (null = reset to inherit / AUTO). */
  onSetIdentity: (identity: IdentityConfig | null) => void
}

/**
 * Grid select-mode bulk-action bar. Docks above the status bar; the native
 * cells are pushed up by a bottom inset (BULK_BAR_HEIGHT) so they stay visible
 * while selecting.
 */
export function BulkActionBar({
  count,
  activePick,
  onPick,
  onReload,
  onMute,
  onVerify,
  onPark,
  onClose,
  onDone,
  onSetIdentity,
}: BulkActionBarProps): JSX.Element {
  const none = count === 0
  return (
    <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">
      <div className="bulk-bar__count-group">
        <span className="bulk-bar__count">{count}</span>
        <span className="bulk-bar__count-label">selected</span>
      </div>
      <div className="bulk-bar__picks">
        <span className="bulk-bar__pick-label">pick:</span>
        {PICKS.map((p) => (
          <button
            key={p.key}
            type="button"
            className={cx('bulk-bar__pick', activePick === p.key && 'bulk-bar__pick--active')}
            onClick={() => onPick(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="bulk-bar__spacer" />
      <div className="bulk-bar__actions">
        <Button variant="default" size="sm" iconLeft={<ReloadIcon size={14} />} disabled={none} onClick={onReload}>
          Reload
        </Button>
        <Button variant="default" size="sm" iconLeft={<UnmuteIcon size={14} />} disabled={none} onClick={onMute}>
          Mute
        </Button>
        <Button variant="default" size="sm" iconLeft={<VerifyIcon size={14} />} disabled={none} onClick={onVerify}>
          Verify
        </Button>
        <Button variant="default" size="sm" iconLeft={<ParkIcon size={14} />} disabled={none} onClick={onPark}>
          Park
        </Button>
        <Menu>
          <MenuTrigger asChild>
            <Button variant="default" size="sm" iconLeft={<MapPinIcon size={14} />} disabled={none}>
              Location
              <ChevronDownIcon size={12} />
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem onSelect={() => onSetIdentity(null)}>Reset (inherit / auto-match proxy)</MenuItem>
            <MenuItem onSelect={() => onSetIdentity({ geoPosture: 'block' })}>Block geolocation</MenuItem>
            <MenuSeparator />
            {LOCATIONS.map((l) => (
              <MenuItem key={l.id} onSelect={() => onSetIdentity(applyPresetToIdentity({}, l.id))}>
                {l.label}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        <Button variant="danger" size="sm" iconLeft={<CloseIcon size={14} />} disabled={none} onClick={onClose}>
          Close
        </Button>
        <span className="bulk-bar__divider" />
        <Button variant="primary" size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}
