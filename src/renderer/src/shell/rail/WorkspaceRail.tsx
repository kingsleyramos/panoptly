import { ChevronLeftIcon } from '../../ui/icons'
import { IconButton } from '../../ui'
import { WorkspaceSection } from './WorkspaceSection'
import { LaunchPresetsSection } from './LaunchPresetsSection'
import { NotificationsSection } from '../../notifications/NotificationsSection'
import type { LaunchPreset } from '../../../../shared/types'
import './workspacerail.css'

export interface WorkspaceRailProps {
  /** The currently-open workspace's name (App.tsx state). */
  workspaceName: string
  onWorkspaceName: (name: string) => void
  onCollapse: () => void
  onNewSession: () => void
  /** Open the Launch sheet pre-filled from a clicked preset (NAV-01). */
  onOpenPreset: (preset: LaunchPreset) => void
  /** The live grid has ≥1 cell to snapshot into a preset (enables "Save current grid"). */
  canSaveCurrentPreset: boolean
}

/** The left workspace rail: a header + the Workspace selector and Launch-presets
 *  sections (each self-contained in its own file). */
export function WorkspaceRail({
  workspaceName,
  onWorkspaceName,
  onCollapse,
  onNewSession,
  onOpenPreset,
  canSaveCurrentPreset,
}: WorkspaceRailProps): JSX.Element {
  return (
    <div className="workspace-rail" data-testid="workspace-rail">
      <div className="workspace-rail__header">
        <span className="workspace-rail__header-title">Workspace</span>
        <IconButton size="sm" aria-label="Collapse rail" onClick={onCollapse}>
          <ChevronLeftIcon size={16} />
        </IconButton>
      </div>
      <WorkspaceSection workspaceName={workspaceName} onWorkspaceName={onWorkspaceName} onNewSession={onNewSession} />
      <LaunchPresetsSection onOpenPreset={onOpenPreset} canSaveCurrent={canSaveCurrentPreset} />
      <NotificationsSection />
    </div>
  )
}
