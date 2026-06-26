import { useState } from 'react'
import { CloseIcon, PlusIcon } from '../../ui/icons'
import { IconButton, Dot, Input, Button, SectionLabel } from '../../ui'
import { useProxyPools } from '../../lib/proxyPools'
import { poolToText } from '../../../../shared/proxyPools'
import { toast } from '../../toast/Toaster'
import s from './workspacerail.module.css'

const POOL_COLORS = [
  'var(--status-live)',
  'var(--accent)',
  'var(--status-loading)',
  'var(--status-crashed)',
  'var(--status-dead)',
]

/** The rail's proxy-pool list: load a saved pool into the launch box, delete a
 *  pool, or save the launch box's current proxies as a new named pool. */
export function ProxyPoolsSection({
  proxyText,
  onProxyText,
}: {
  proxyText: string
  onProxyText: (t: string) => void
}): JSX.Element {
  const { pools, saveAs: savePool, remove: removePool } = useProxyPools()
  const [poolName, setPoolName] = useState('')
  const [poolNameOpen, setPoolNameOpen] = useState(false)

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

  return (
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
  )
}
