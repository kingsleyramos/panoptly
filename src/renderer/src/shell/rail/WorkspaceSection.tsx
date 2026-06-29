import { useState } from 'react'
import { ChevronDownIcon, PlusIcon } from '../../ui/icons'
import {
  Input,
  Button,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuLabel,
} from '../../ui'
import { useWorkspaces } from '../../lib/workspaces'
import { toast } from '../../toast/Toaster'
import './workspacerail.css'

/** The rail's workspace selector: the standard document menu (New / Save / Save
 *  As / Open) + the saved-workspace list, and a "Save current as…" inline field. */
export function WorkspaceSection({
  onWorkspaceName,
  onNewSession,
}: {
  onWorkspaceName: (name: string) => void
  onNewSession: () => void
}): JSX.Element {
  const { workspaces, saveAs: saveWorkspace } = useWorkspaces()
  const [wsName, setWsName] = useState('')
  const [wsNameOpen, setWsNameOpen] = useState(false)

  const restoreWorkspace = async (id: string): Promise<void> => {
    const ws = workspaces.find((w) => w.id === id)
    if (!ws) return
    const ok = await window.panoptly.session.restore(ws.data).catch((): boolean => false)
    if (ok !== false) {
      onWorkspaceName(ws.name)
      toast(`Opened "${ws.name}"`)
    }
  }
  const saveCurrentWorkspace = async (): Promise<void> => {
    const name = wsName.trim()
    if (!name) return
    const data = await window.panoptly.session.snapshot()
    saveWorkspace(name, data)
    onWorkspaceName(name)
    setWsName('')
    setWsNameOpen(false)
    toast.success(`Saved workspace "${name}"`)
  }

  return (
    <div className="workspace-rail__section">
      <Menu>
        <MenuTrigger asChild>
          <button className="workspace-rail__workspace-button" aria-label="Workspace menu">
            <div>
              <div className="workspace-rail__workspace-name">Workspace</div>
              <div className="workspace-rail__workspace-meta">{workspaces.length} saved</div>
            </div>
            <ChevronDownIcon size={15} />
          </button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={onNewSession}>New session</MenuItem>
          <MenuItem shortcut="Ctrl+S" onSelect={() => window.panoptly.session.save()}>
            Save
          </MenuItem>
          <MenuItem shortcut="Ctrl+Shift+S" onSelect={() => window.panoptly.session.saveAs()}>
            Save As…
          </MenuItem>
          <MenuItem shortcut="Ctrl+O" onSelect={() => window.panoptly.session.load()}>
            Open Workspace…
          </MenuItem>
          {workspaces.length > 0 && <MenuSeparator />}
          {workspaces.length > 0 && <MenuLabel>Saved workspaces</MenuLabel>}
          {workspaces.map((ws) => (
            <MenuItem key={ws.id} onSelect={() => void restoreWorkspace(ws.id)}>
              {ws.name}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
      {wsNameOpen ? (
        <div className="workspace-rail__save-row">
          <Input
            autoFocus
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            placeholder="Workspace name"
            onKeyDown={(e) => e.key === 'Enter' && void saveCurrentWorkspace()}
          />
          <Button size="sm" variant="primary" onClick={() => void saveCurrentWorkspace()}>
            Save
          </Button>
        </div>
      ) : (
        <button className="workspace-rail__add-row" onClick={() => setWsNameOpen(true)}>
          <PlusIcon size={14} /> Save current as…
        </button>
      )}
    </div>
  )
}
