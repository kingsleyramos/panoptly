import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, Plus, RotateCcw, X, ShieldCheck, ShieldAlert } from 'lucide-react'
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
  cx,
} from '../ui'
import { useProxyPools } from '../lib/proxyPools'
import { useWorkspaces } from '../lib/workspaces'
import { poolToText } from '../../../shared/proxyPools'
import { CHROME_HEIGHT } from '../../../shared/constants'
import { toast } from '../toast/Toaster'
import type { ParkedCellInfo } from '../../../shared/types'
import s from './workspacerail.module.css'

/** Slim affordance to re-open the rail after it's collapsed. */
export function RailReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  // Collapsed = a 26px strip (interaction-map §5), not a fully-hidden rail.
  return (
    <div className={s.collapsedStrip}>
      <button className={s.collapsedExpand} onClick={onClick} aria-label="Open workspace rail">
        <ChevronRight size={16} />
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
const DISCARD_UNDO_MS = 6000

export interface WorkspaceRailProps {
  parkedCells: ParkedCellInfo[]
  totalSlots: number
  occupiedSlots: Set<number>
  proxyText: string
  onProxyText: (t: string) => void
  credStoreUnavailable: boolean
  onWorkspaceName: (name: string) => void
  onCollapse: () => void
  onNewSession: () => void
}

export function WorkspaceRail({
  parkedCells,
  totalSlots,
  occupiedSlots,
  proxyText,
  onProxyText,
  credStoreUnavailable,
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
  const discardTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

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

  // ── parked (ported from ParkedTray: slot-claiming restore + undo discard) ──
  const restoreMany = (toRestore: ParkedCellInfo[]): void => {
    const claimed = new Set(occupiedSlots)
    const firstFree = (): number | null => {
      for (let i = 0; i < totalSlots; i++) if (!claimed.has(i)) return i
      return null
    }
    for (const cell of toRestore) {
      const target = !claimed.has(cell.originalSlotIndex) ? cell.originalSlotIndex : firstFree()
      if (target === null) {
        toast.error('No empty slot — grow the grid or close a cell first')
        break
      }
      claimed.add(target)
      void window.panoptly.parked.remount(cell.partition, target)
    }
  }
  const discardMany = (toDiscard: ParkedCellInfo[]): void => {
    const fresh = toDiscard.filter((c) => !discardTimers.current.has(c.partition))
    if (fresh.length === 0) return
    const partitions = fresh.map((c) => {
      const id = setTimeout(() => {
        discardTimers.current.delete(c.partition)
        void window.panoptly.parked.destroy(c.partition)
      }, DISCARD_UNDO_MS)
      discardTimers.current.set(c.partition, id)
      return c.partition
    })
    toast.warning(fresh.length === 1 ? 'Parked cell discarded' : `${fresh.length} parked cells discarded`, {
      duration: DISCARD_UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          partitions.forEach((p) => {
            const t = discardTimers.current.get(p)
            if (t) {
              clearTimeout(t)
              discardTimers.current.delete(p)
            }
          })
        },
      },
    })
  }

  const parkedLabel = (c: ParkedCellInfo): string => {
    if (c.lastUrl) {
      try {
        return new URL(c.lastUrl).hostname
      } catch {
        /* fall through to slot label */
      }
    }
    return `Slot ${c.originalSlotIndex + 1}`
  }

  return (
    <div className={s.rail} data-testid="workspace-rail">
      <div className={s.header}>
        <span className={s.headerTitle}>Workspace</span>
        <IconButton size="sm" aria-label="Collapse rail" onClick={onCollapse}>
          <ChevronLeft size={16} />
        </IconButton>
      </div>

      {/* Workspace selector */}
      <div className={s.section}>
        <Menu>
          <MenuTrigger asChild>
            <button className={s.wsButton} aria-label="Workspace menu">
              <div>
                <div className={s.wsName}>Workspace</div>
                <div className={s.wsMeta}>{workspaces.length} saved</div>
              </div>
              <ChevronDown size={15} />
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
          <div className={s.saveRow}>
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
          <button className={s.addRow} onClick={() => setWsNameOpen(true)}>
            <Plus size={14} /> Save current as…
          </button>
        )}
      </div>

      {/* Proxy pools */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <SectionLabel>Proxy pools</SectionLabel>
        </div>
        {pools.length === 0 && <div className={s.empty}>No saved pools yet.</div>}
        {pools.map((p, i) => (
          <div
            key={p.id}
            className={s.row}
            role="button"
            tabIndex={0}
            onClick={() => loadPool(p.proxies)}
            onKeyDown={(e) => e.key === 'Enter' && loadPool(p.proxies)}
          >
            <Dot color={POOL_COLORS[i % POOL_COLORS.length]} />
            <span className={s.rowName}>{p.name}</span>
            <span className={s.rowCount}>{p.proxies.length}</span>
            <span className={s.rowActions}>
              <IconButton
                size="sm"
                aria-label={`Delete pool ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation()
                  removePool(p.id)
                }}
              >
                <X size={14} />
              </IconButton>
            </span>
          </div>
        ))}
        {poolNameOpen ? (
          <div className={s.saveRow}>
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
          <button className={s.addRow} onClick={() => setPoolNameOpen(true)}>
            <Plus size={14} /> New pool…
          </button>
        )}
      </div>

      {/* Parked */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <SectionLabel>Parked · {parkedCells.length}</SectionLabel>
          {parkedCells.length > 0 && (
            <span className={s.bulkRow}>
              <Tooltip content="Restore all parked cells">
                <IconButton size="sm" aria-label="Restore all parked" onClick={() => restoreMany(parkedCells)}>
                  <RotateCcw size={15} />
                </IconButton>
              </Tooltip>
              <Tooltip content="Discard all parked cells">
                <IconButton size="sm" aria-label="Discard all parked" onClick={() => discardMany(parkedCells)}>
                  <X size={15} />
                </IconButton>
              </Tooltip>
            </span>
          )}
        </div>
        {parkedCells.length === 0 && <div className={s.empty}>Cells you park appear here.</div>}
        {parkedCells.map((c) => (
          <div key={c.partition} className={s.parkedRow}>
            <div className={s.parkedInfo}>
              <div className={s.parkedName}>{parkedLabel(c)}</div>
              <div className={s.parkedMeta}>{c.persistent ? 'Reused session' : 'Ephemeral session'}</div>
            </div>
            <Tooltip content="Restore">
              <IconButton size="sm" aria-label={`Restore ${parkedLabel(c)}`} onClick={() => restoreMany([c])}>
                <RotateCcw size={15} />
              </IconButton>
            </Tooltip>
            <Tooltip content="Discard">
              <IconButton size="sm" aria-label={`Discard ${parkedLabel(c)}`} onClick={() => discardMany([c])}>
                <X size={15} />
              </IconButton>
            </Tooltip>
          </div>
        ))}
      </div>

      {/* Credential store */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <SectionLabel>Credential store</SectionLabel>
        </div>
        {credStoreUnavailable ? (
          <div className={cx(s.credBox, s.credWarn)}>
            <ShieldAlert size={16} className={s.credIconWarn} />
            Proxy passwords won&apos;t persist (no OS credential store).
          </div>
        ) : (
          <div className={cx(s.credBox, s.credOk)}>
            <ShieldCheck size={16} className={s.credIconOk} />
            System credential store available
          </div>
        )}
      </div>
    </div>
  )
}
