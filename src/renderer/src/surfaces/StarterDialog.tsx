import { useEffect, useState } from 'react'
import { Rocket, List, LayoutGrid, ChevronRight } from 'lucide-react'
import { Dialog, DialogContent, Button, Input, Textarea, cx } from '../ui'
import s from './starter.module.css'

export interface StarterDialogProps {
  open: boolean
  defaultUrl: string
  /** Start blank / Esc / backdrop — marks onboarding seen and closes. */
  onDismiss: () => void
  /** Open one URL across N tabs. `proxies` map one-per-tab; [] = explicit direct. */
  onSameUrl: (url: string, tabs: number, proxies: string[]) => void
  /** Proceed to the "open a list of URLs" flow. */
  onUrlList: () => void
  /** Open the advanced per-cell config table. */
  onAdvanced: () => void
}

/**
 * First-run starter — three on-ramps from "dead simple" to "power". Proxies are
 * explicitly optional (the middle card needs none). Shown once on first launch;
 * summonable later via "New session…".
 */
export function StarterDialog({
  open,
  defaultUrl,
  onDismiss,
  onSameUrl,
  onUrlList,
  onAdvanced,
}: StarterDialogProps): JSX.Element {
  const [url, setUrl] = useState(defaultUrl)
  const [tabs, setTabs] = useState(6)
  const [proxies, setProxies] = useState('')

  useEffect(() => {
    if (open) {
      setUrl(defaultUrl)
      setTabs(6)
      setProxies('')
    }
  }, [open, defaultUrl])

  // M6 / D3 — the primary card carries the proxy choice, so a proxy-armed user
  // can't launch real-IP traffic before discovering Proxies. Blank = direct.
  const submitSameUrl = (): void => {
    if (!url.trim()) return
    const lines = proxies.split('\n').map((l) => l.trim()).filter(Boolean)
    onSameUrl(url, tabs, lines)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onDismiss() }}>
      <DialogContent title="Welcome to Panoptly" width={560}>
        <span className={s.sub}>Open many isolated browsers in one window. Proxies optional.</span>

        <div className={s.cards}>
          {/* Same URL × N tabs */}
          <div className={s.card}>
            <span className={s.head}>
              <Rocket size={18} />
              Same URL across cells
            </span>
            <div className={s.row}>
              <Input
                className={s.url}
                mono
                value={url}
                placeholder="example.com"
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') submitSameUrl() }}
              />
              <span className={s.cellsLabel}>Cells</span>
              <Input
                className={s.cells}
                mono
                type="number"
                aria-label="Number of cells"
                min={1}
                max={600}
                value={String(tabs)}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10)
                  if (Number.isFinite(v)) setTabs(Math.max(1, Math.min(600, v)))
                }}
              />
            </div>
            <Textarea
              mono
              rows={2}
              value={proxies}
              placeholder="user:pass@host:port (one per tab)"
              aria-label="Proxies (one per tab, optional)"
              onChange={(e) => setProxies(e.target.value)}
            />
            <span className={s.desc}>One proxy per tab. Leave blank to connect directly (your real IP).</span>
            <div className={s.cardActions}>
              <Button variant="primary" disabled={!url.trim()} onClick={submitSameUrl}>Open</Button>
            </div>
          </div>

          {/* A list of URLs (no proxy) */}
          <button className={cx(s.card, s.cardClickable)} onClick={onUrlList}>
            <span className={s.head}>
              <List size={18} />
              A list of URLs
              <ChevronRight size={16} className={s.chevronEnd} />
            </span>
            <span className={s.desc}>Paste many sites, one per tab.</span>
          </button>

          {/* Advanced: URLs × proxies */}
          <button className={cx(s.card, s.cardClickable)} onClick={onAdvanced}>
            <span className={s.head}>
              <LayoutGrid size={18} />
              Advanced: URLs × proxies
              <ChevronRight size={16} className={s.chevronEnd} />
            </span>
            <span className={s.desc}>Pair proxies with URLs and customise per cell.</span>
          </button>
        </div>

        <div className={s.footer}>
          <Button variant="subtle" onClick={onDismiss}>Start blank</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
