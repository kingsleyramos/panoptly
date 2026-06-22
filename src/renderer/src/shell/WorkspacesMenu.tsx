import * as React from 'react'
import {
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
  Input,
  Button,
} from '@fluentui/react-components'
import { SaveRegular, DeleteRegular } from '@fluentui/react-icons'
import { useWorkspaces } from '../lib/workspaces'

/**
 * Named workspaces submenu (M18 → A) for the File menu. Save the current
 * arrangement (grid + cells + layout) under a name and reopen it in one click.
 * The snapshot comes from / is restored by main; the list is main-owned
 * (userData/workspaces.json, migrated once from the legacy localStorage store).
 * Restored cells come back parked (never auto-navigated), matching Open Workspace.
 */
export function WorkspacesMenu(): JSX.Element {
  const { workspaces, saveAs, remove } = useWorkspaces()
  const [name, setName] = React.useState('')

  const onSave = async (): Promise<void> => {
    const n = name.trim()
    if (!n) return
    const data = await window.panoptly.session.snapshot()
    saveAs(n, data)
    setName('')
  }
  const onLoad = (id: string): void => {
    const ws = workspaces.find((w) => w.id === id)
    if (ws) void window.panoptly.session.restore(ws.data)
  }

  return (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        {/* #51 — match the File menu's other items (Save/Load/Export/Quit are
            iconless); drop the lone folder icon so the family is consistent. */}
        <MenuItem>Workspaces</MenuItem>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {workspaces.length === 0 && <MenuItem disabled>No saved workspaces</MenuItem>}
          {workspaces.map((w) => (
            <MenuItem key={w.id} onClick={() => onLoad(w.id)} secondaryContent={`${w.data.cells.length}`}>
              {w.name}
            </MenuItem>
          ))}
          {workspaces.length > 0 && (
            <>
              <MenuDivider />
              <Menu>
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem icon={<DeleteRegular />}>Delete…</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    {workspaces.map((w) => (
                      <MenuItem key={w.id} icon={<DeleteRegular />} onClick={() => remove(w.id)}>
                        {w.name}
                      </MenuItem>
                    ))}
                  </MenuList>
                </MenuPopover>
              </Menu>
            </>
          )}
          <MenuDivider />
          <div
            style={{ display: 'flex', gap: '6px', padding: '4px 10px', alignItems: 'center' }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Input
              size="small"
              value={name}
              placeholder="Save current as…"
              aria-label="New workspace name"
              onChange={(_e, d) => setName(d.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void onSave() }}
              style={{ width: '150px' }}
            />
            <Button size="small" appearance="primary" icon={<SaveRegular />} disabled={!name.trim()} onClick={() => void onSave()}>
              Save
            </Button>
          </div>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}
