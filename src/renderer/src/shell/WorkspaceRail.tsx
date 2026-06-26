import { useEffect, useRef, useState } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, PlusIcon, ProxyAlertIcon, ProxyOkIcon, ResetIcon } from '../ui/icons'
import {
  IconButton,
  Dot,
  Input,
  Button,
  Spinner,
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
const DISCARD_UNDO_MS = 6000
const RESTORE_UNDO_MS = 6000
// Gap between successive remount dispatches so the main process spawns one native
// view at a time (each is a synchronous renderer-process spawn) and the UI stays
// responsive / cells pop in progressively instead of one big freeze.
const RESTORE_STAGGER_MS = 90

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
  // Partitions hidden optimistically while their discard-undo window is open
  // (so "Discard" feels instant; Undo brings them back).
  const [pendingDiscard, setPendingDiscard] = useState<Set<string>>(new Set())
  // Partitions whose remount is in flight — the chip shows a "Restoring…" spinner
  // until the cell mounts (and leaves parkedCells) or Undo re-parks it.
  const [restoring, setRestoring] = useState<Set<string>>(new Set())

  // Prune optimistic state once the backend confirms: a restored cell leaves
  // parkedCells when it mounts; a discarded one when destroy() lands.
  useEffect(() => {
    const live = new Set(parkedCells.map((c) => c.partition))
    const prune = (prev: Set<string>): Set<string> => {
      const next = new Set([...prev].filter((p) => live.has(p)))
      return next.size === prev.size ? prev : next
    }
    setRestoring(prune)
    setPendingDiscard(prune)
  }, [parkedCells])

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
    // Plan target slots up front (skip cells already restoring / pending discard).
    const plan: { partition: string; target: number }[] = []
    for (const cell of toRestore) {
      if (restoring.has(cell.partition) || pendingDiscard.has(cell.partition)) continue
      const target = !claimed.has(cell.originalSlotIndex) ? cell.originalSlotIndex : firstFree()
      if (target === null) {
        toast.error('No empty slot — grow the grid or close a cell first')
        break
      }
      claimed.add(target)
      plan.push({ partition: cell.partition, target })
    }
    if (plan.length === 0) return
    setRestoring((prev) => new Set([...prev, ...plan.map((p) => p.partition)]))
    // Stagger the remounts so the main process spawns one native view at a time.
    // The first fires immediately (no delay for a single / first cell); the rest
    // are spaced out so the UI stays responsive and cells pop in progressively.
    const timers: ReturnType<typeof setTimeout>[] = []
    plan.forEach((p, i) => {
      if (i === 0) {
        void window.panoptly.parked.remount(p.partition, p.target)
      } else {
        timers.push(setTimeout(() => void window.panoptly.parked.remount(p.partition, p.target), i * RESTORE_STAGGER_MS))
      }
    })
    toast(plan.length === 1 ? 'Restoring parked cell' : `Restoring ${plan.length} parked cells`, {
      duration: RESTORE_UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          // Cancel any not-yet-dispatched remounts and re-park the ones that mounted.
          timers.forEach(clearTimeout)
          plan.forEach((p) => void window.panoptly.cell.park(p.target))
          setRestoring((prev) => {
            const next = new Set(prev)
            plan.forEach((p) => next.delete(p.partition))
            return next
          })
        },
      },
    })
  }
  const discardMany = (toDiscard: ParkedCellInfo[]): void => {
    const fresh = toDiscard.filter((c) => !discardTimers.current.has(c.partition) && !restoring.has(c.partition))
    if (fresh.length === 0) return
    const partitions = fresh.map((c) => {
      const id = setTimeout(() => {
        discardTimers.current.delete(c.partition)
        void window.panoptly.parked.destroy(c.partition)
      }, DISCARD_UNDO_MS)
      discardTimers.current.set(c.partition, id)
      return c.partition
    })
    // Hide them immediately so "Discard" feels instant; Undo un-hides.
    setPendingDiscard((prev) => new Set([...prev, ...partitions]))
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
          setPendingDiscard((prev) => {
            const next = new Set(prev)
            partitions.forEach((p) => next.delete(p))
            return next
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

  // Hide cells whose discard-undo window is open (optimistic discard).
  const visibleParked = parkedCells.filter((c) => !pendingDiscard.has(c.partition))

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

      {/* Parked */}
      <div className={s['workspace-rail__section']}>
        <div className={s['workspace-rail__section-head']}>
          <SectionLabel>Parked · {visibleParked.length}</SectionLabel>
          {visibleParked.length > 0 && (
            <span className={s['workspace-rail__bulk-row']}>
              <Tooltip content="Restore all parked cells">
                <IconButton size="sm" aria-label="Restore all parked" onClick={() => restoreMany(visibleParked)}>
                  <ResetIcon size={15} />
                </IconButton>
              </Tooltip>
              <Tooltip content="Discard all parked cells">
                <IconButton size="sm" aria-label="Discard all parked" onClick={() => discardMany(visibleParked)}>
                  <CloseIcon size={15} />
                </IconButton>
              </Tooltip>
            </span>
          )}
        </div>
        {visibleParked.length === 0 && <div className={s['workspace-rail__empty']}>Cells you park appear here.</div>}
        {visibleParked.map((c) => {
          const isRestoring = restoring.has(c.partition)
          return (
            <div key={c.partition} className={cx(s['workspace-rail__parked-row'], isRestoring && s['workspace-rail__parked-row--restoring'])}>
              <div className={s['workspace-rail__parked-info']}>
                <div className={s['workspace-rail__parked-name']}>{parkedLabel(c)}</div>
                <div className={s['workspace-rail__parked-meta']}>
                  {isRestoring ? (
                    <span className={s['workspace-rail__parked-restoring']}>
                      <Spinner size={11} /> Restoring…
                    </span>
                  ) : (
                    c.persistent ? 'Reused session' : 'Ephemeral session'
                  )}
                </div>
              </div>
              <Tooltip content="Restore">
                <IconButton size="sm" aria-label={`Restore ${parkedLabel(c)}`} disabled={isRestoring} onClick={() => restoreMany([c])}>
                  <ResetIcon size={15} />
                </IconButton>
              </Tooltip>
              <Tooltip content="Discard">
                <IconButton size="sm" aria-label={`Discard ${parkedLabel(c)}`} disabled={isRestoring} onClick={() => discardMany([c])}>
                  <CloseIcon size={15} />
                </IconButton>
              </Tooltip>
            </div>
          )
        })}
      </div>

      {/* Credential store */}
      <div className={s['workspace-rail__section']}>
        <div className={s['workspace-rail__section-head']}>
          <SectionLabel>Credential store</SectionLabel>
        </div>
        {credStoreUnavailable ? (
          <div className={cx(s['workspace-rail__cred-box'], s['workspace-rail__cred--warn'])}>
            <ProxyAlertIcon size={16} className={s['workspace-rail__cred-icon--warn']} />
            Proxy passwords won&apos;t persist (no OS credential store).
          </div>
        ) : (
          <div className={cx(s['workspace-rail__cred-box'], s['workspace-rail__cred--ok'])}>
            <ProxyOkIcon size={16} className={s['workspace-rail__cred-icon--ok']} />
            System credential store available
          </div>
        )}
      </div>
    </div>
  )
}
