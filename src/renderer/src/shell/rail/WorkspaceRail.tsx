import { ChevronLeftIcon } from '../../ui/icons'
import { IconButton } from '../../ui'
import { WorkspaceSection } from './WorkspaceSection'
import { ProxyPoolsSection } from './ProxyPoolsSection'
import './workspacerail.css'

export interface WorkspaceRailProps {
  proxyText: string
  onProxyText: (t: string) => void
  /** The currently-open workspace's name (App.tsx state). */
  workspaceName: string
  onWorkspaceName: (name: string) => void
  onCollapse: () => void
  onNewSession: () => void
}

/** The left workspace rail: a header + the Workspace selector and Proxy-pools
 *  sections (each self-contained in its own file). */
export function WorkspaceRail({
  proxyText,
  onProxyText,
  workspaceName,
  onWorkspaceName,
  onCollapse,
  onNewSession,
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
      <ProxyPoolsSection proxyText={proxyText} onProxyText={onProxyText} />
    </div>
  )
}
