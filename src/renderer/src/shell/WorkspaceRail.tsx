import { useState } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, PlusIcon } from '../ui/icons'
import {
  IconButton,
  Dot,
  Input,
  Button,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuLabel,
  SectionLabel,
} from '../ui'
import { useProxyPools } from '../lib/proxyPools'
import { useWorkspaces } from '../lib/workspaces'
import { poolToText } from '../../../shared/proxyPools'
import { CHROME_HEIGHT } from '../../../shared/constants'
import { toast } from '../toast/Toaster'
import s from './workspacerail.module.css'

/** Slim affordance to re-open the rail after it's collapsed. */
export function RailReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  // Collapsed rail = a 26px strip, not a fully-hidden rail.
  return (
    <div className={s['workspace-rail__collapsed-strip']}>
      <button className={s['workspace-rail__collapsed-expand']} onClick={onClick} aria-label="Open workspace rail">
        <ChevronRightIcon size={16} />
      </button>
    </div>
  )
}

const POOL_COLORS = [
  'var(--status-live)',
  'var(--accent)',
  'var(--status-loading)',
  'var(--status-crashed)',
  'var(--status-dead)',
]
export interface WorkspaceRailProps {
  proxyText: string
  onProxyText: (t: string) => void
  onWorkspaceName: (name: string) => void
  onCollapse: () => void
  onNewSession: () => void
}

export function WorkspaceRail({
  proxyText,
  onProxyText,
  onWorkspaceName,
  onCollapse,
  onNewSession,
}: WorkspaceRailProps): JSX.Element {
  const { pools, saveAs: savePool, remove: removePool } = useProxyPools()
  const { workspaces, saveAs: saveWorkspace } = useWorkspaces()

  const [poolName, setPoolName] = useState('')
  const [poolNameOpen, setPoolNameOpen] = useState(false)
  const [wsName, setWsName] = useState('')
  const [wsNameOpen, setWsNameOpen] = useState(false)
  // ── pools ──
  const loadPool = (proxies: string[]): void => {
    onProxyText(poolToText({ proxies }))
    toast(`Loaded ${proxies.length} ${proxies.length === 1 ? 'proxy' : 'proxies'}`)
  }
  const saveCurrentAsPool = (): void => {
    const name = poolName.trim()
    const lines = proxyText.split('\n').map((l) => l.trim()).filter(Boolean)
    if (!name || lines.length === 0) {
      toast.error('Add proxies to the launch box, then name the pool')
      return
    }
    savePool(name, lines)
    setPoolName('')
    setPoolNameOpen(false)
    toast.success(`Saved pool "${name}"`)
  }

  // ── workspaces ──
  const restoreWorkspace = (id: string): void => {
    const ws = workspaces.find((w) => w.id === id)
    if (ws) {
      void window.panoptly.session.restore(ws.data)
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
    <div className={s['workspace-rail']} data-testid="workspace-rail">
      <div className={s['workspace-rail__header']}>
        <span className={s['workspace-rail__header-title']}>Workspace</span>
        <IconButton size="sm" aria-label="Collapse rail" onClick={onCollapse}>
          <ChevronLeftIcon size={16} />
        </IconButton>
      </div>

      {/* Workspace selector */}
      <div className={s['workspace-rail__section']}>
        <Menu>
          <MenuTrigger asChild>
            <button className={s['workspace-rail__workspace-button']} aria-label="Workspace menu">
              <div>
                <div className={s['workspace-rail__workspace-name']}>Workspace</div>
                <div className={s['workspace-rail__workspace-meta']}>{workspaces.length} saved</div>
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
              <MenuItem key={ws.id} onSelect={() => restoreWorkspace(ws.id)}>
                {ws.name}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        {wsNameOpen ? (
          <div className={s['workspace-rail__save-row']}>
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
          <button className={s['workspace-rail__add-row']} onClick={() => setWsNameOpen(true)}>
            <PlusIcon size={14} /> Save current as…
          </button>
        )}
      </div>

      {/* Proxy pools */}
      <div className={s['workspace-rail__section']}>
        <div className={s['workspace-rail__section-head']}>
          <SectionLabel>Proxy pools</SectionLabel>
        </div>
        {pools.length === 0 && <div className={s['workspace-rail__empty']}>No saved pools yet.</div>}
        {pools.map((p, i) => (
          <div
            key={p.id}
            className={s['workspace-rail__row']}
            role="button"
            tabIndex={0}
            onClick={() => loadPool(p.proxies)}
            onKeyDown={(e) => e.key === 'Enter' && loadPool(p.proxies)}
          >
            <Dot color={POOL_COLORS[i % POOL_COLORS.length]} />
            <span className={s['workspace-rail__row-name']}>{p.name}</span>
            <span className={s['workspace-rail__row-count']}>{p.proxies.length}</span>
            <span className={s['workspace-rail__row-actions']}>
              <IconButton
                size="sm"
                aria-label={`Delete pool ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation()
                  removePool(p.id)
                }}
              >
                <CloseIcon size={14} />
              </IconButton>
            </span>
          </div>
        ))}
        {poolNameOpen ? (
          <div className={s['workspace-rail__save-row']}>
            <Input
              autoFocus
              value={poolName}
              onChange={(e) => setPoolName(e.target.value)}
              placeholder="Pool name"
              onKeyDown={(e) => e.key === 'Enter' && saveCurrentAsPool()}
            />
            <Button size="sm" variant="primary" onClick={saveCurrentAsPool}>
              Save
            </Button>
          </div>
        ) : (
          <button className={s['workspace-rail__add-row']} onClick={() => setPoolNameOpen(true)}>
            <PlusIcon size={14} /> New pool…
          </button>
        )}
      </div>

    </div>
  )
}
