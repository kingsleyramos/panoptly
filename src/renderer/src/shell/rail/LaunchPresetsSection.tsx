import { CloseIcon } from '../../ui/icons'
import { IconButton, Dot, SectionLabel } from '../../ui'
import { useLaunchPresets, presetCellCount } from '../../lib/launchPresets'
import { toast } from '../../toast/Toaster'
import type { LaunchPreset } from '../../../../shared/types'
import './workspacerail.css'

/**
 * The rail's Launch-preset list (NAV-01). Clicking a preset opens the Launch
 * sheet pre-filled from its three columns; the ✕ deletes it (with Undo). Presets
 * are created from the Launch sheet's "Save as preset…", and travel in the
 * workspace file — so this list is per-workspace, not a global pool store.
 */
export function LaunchPresetsSection({
  onOpenPreset,
}: {
  onOpenPreset: (preset: LaunchPreset) => void
}): JSX.Element {
  const { presets, save, remove } = useLaunchPresets()

  return (
    <div className="workspace-rail__section">
      <div className="workspace-rail__section-head">
        <SectionLabel>Launch presets</SectionLabel>
      </div>
      {presets.length === 0 && (
        <div className="workspace-rail__empty">No presets yet. Save one from the Launch sheet.</div>
      )}
      {presets.map((p) => (
        <div
          key={p.id}
          className="workspace-rail__row"
          role="button"
          tabIndex={0}
          title={`Open the Launch sheet with "${p.name}"`}
          onClick={() => onOpenPreset(p)}
          onKeyDown={(e) => e.key === 'Enter' && onOpenPreset(p)}
        >
          <Dot color="var(--faint)" />
          <span className="workspace-rail__row-name">{p.name}</span>
          <span className="workspace-rail__row-count" title="cells this preset launches">{presetCellCount(p)}</span>
          <span className="workspace-rail__row-actions">
            <IconButton
              size="sm"
              aria-label={`Delete preset ${p.name}`}
              onClick={(e) => {
                e.stopPropagation()
                remove(p.id)
                toast(`Deleted preset "${p.name}"`, {
                  action: { label: 'Undo', onClick: () => save(p.name, { labels: p.labels, urls: p.urls, proxies: p.proxies }) },
                })
              }}
            >
              <CloseIcon size={14} />
            </IconButton>
          </span>
        </div>
      ))}
    </div>
  )
}
