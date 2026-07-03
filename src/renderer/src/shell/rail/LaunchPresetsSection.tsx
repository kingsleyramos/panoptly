import { useState } from 'react'
import { CloseIcon, PlusIcon } from '../../ui/icons'
import { IconButton, Input, Button, Dot } from '../../ui'
import { useLaunchPresets, presetCellCount } from '../../lib/launchPresets'
import { toast } from '../../notifications/store'
import { getRailPresetsOpen, setRailPresetsOpen } from '../../lib/uiState'
import { RailSection } from './RailSection'
import type { LaunchPreset } from '../../../../shared/types'
import './workspacerail.css'

/**
 * The rail's Launch-preset list (NAV-01) — the one home for saving AND loading
 * presets. "Save current grid…" snapshots the live cells into a preset (main
 * embeds proxy passwords, so it re-launches intact); clicking a preset opens the
 * Launch sheet pre-filled; the ✕ deletes it (with Undo). Presets travel in the
 * workspace file, so this list is per-workspace, not a global pool store.
 */
export function LaunchPresetsSection({
  onOpenPreset,
  canSaveCurrent,
}: {
  onOpenPreset: (preset: LaunchPreset) => void
  /** True when the live grid has at least one cell to snapshot. */
  canSaveCurrent: boolean
}): JSX.Element {
  const { presets, save, remove } = useLaunchPresets()
  const [name, setName] = useState('')
  const [nameOpen, setNameOpen] = useState(false)
  const [open, setOpen] = useState(getRailPresetsOpen)
  const toggle = (): void => setOpen((o) => { setRailPresetsOpen(!o); return !o })
  const collision = presets.some((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase())

  const saveCurrent = (): void => {
    const nm = name.trim()
    if (!nm) return
    // Main snapshots the current grid columns WITH proxy passwords (the renderer
    // only sees redacted lines). The PRESETS_UPDATE push refreshes this list.
    void window.panoptly.preset.saveCurrent(nm)
    setName('')
    setNameOpen(false)
    toast.success(`Saved preset "${nm}"`)
  }

  return (
    <RailSection title="Launch presets" open={open} onToggle={toggle} count={presets.length}>
      {presets.length === 0 && (
        <div className="workspace-rail__empty">No presets yet. Save the current grid below.</div>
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

      {nameOpen ? (
        <div className="workspace-rail__save-row-wrap">
          <div className="workspace-rail__save-row">
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Preset name"
              aria-label="Preset name"
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveCurrent()
                else if (e.key === 'Escape') { setName(''); setNameOpen(false) }
              }}
            />
            <Button size="sm" variant="primary" disabled={!name.trim()} onClick={saveCurrent}>
              {collision ? 'Replace' : 'Save'}
            </Button>
          </div>
          {collision && name.trim() && (
            <span className="workspace-rail__collision-hint">Replaces existing &quot;{name.trim()}&quot;</span>
          )}
        </div>
      ) : (
        <button
          className="workspace-rail__add-row"
          disabled={!canSaveCurrent}
          title={canSaveCurrent ? 'Save the current grid as a launch preset' : 'Launch some cells first'}
          onClick={() => setNameOpen(true)}
        >
          <PlusIcon size={14} /> Save current grid…
        </button>
      )}
    </RailSection>
  )
}
