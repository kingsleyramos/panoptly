import { CloseIcon, ParkIcon, ReloadIcon, UnmuteIcon, VerifyIcon } from '../ui/icons'
import { Button, cx } from '../ui'
import s from './bulkbar.module.css'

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
}

/**
 * Grid select-mode bulk-action bar (design select-mode.html / handoff §7.10).
 * Docks above the status bar; the native cells are pushed up by a bottom inset
 * (BULK_BAR_HEIGHT) so they stay visible while selecting.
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
}: BulkActionBarProps): JSX.Element {
  const none = count === 0
  return (
    <div className={s['bulk-bar']} role="toolbar" aria-label="Bulk actions">
      <div className={s['bulk-bar__count-group']}>
        <span className={s['bulk-bar__count']}>{count}</span>
        <span className={s['bulk-bar__count-label']}>selected</span>
      </div>
      <div className={s['bulk-bar__picks']}>
        <span className={s['bulk-bar__pick-label']}>pick:</span>
        {PICKS.map((p) => (
          <button
            key={p.key}
            type="button"
            className={cx(s['bulk-bar__pick'], activePick === p.key && s['bulk-bar__pick--active'])}
            onClick={() => onPick(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className={s['bulk-bar__spacer']} />
      <div className={s['bulk-bar__actions']}>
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
        <Button variant="danger" size="sm" iconLeft={<CloseIcon size={14} />} disabled={none} onClick={onClose}>
          Close
        </Button>
        <span className={s['bulk-bar__divider']} />
        <Button variant="primary" size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}
