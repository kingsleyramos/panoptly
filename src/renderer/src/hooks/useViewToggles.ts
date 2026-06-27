import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getChromeVisible,
  setChromeVisible as persistChromeVisible,
  getShowProxyLabels,
  setShowProxyLabels as persistShowProxyLabels,
} from '../lib/uiState'

export interface ViewToggles {
  /** Whether the per-cell chrome (address bar + footer) is shown. */
  chromeVisible: boolean
  /** Toggle cell chrome — flips local state and tells main (it re-insets the
   *  native cell views to match). */
  toggleChrome: () => void
  /** Whether proxy labels are emphasised on the cells. */
  showProxyLabels: boolean
  toggleProxyLabels: () => void
}

/**
 * Two runtime view toggles. Cell-chrome visibility is two-way with main (main
 * pushes `chromeVisibleChange`, and toggling tells main so it can re-inset the
 * native views); proxy labels are renderer-local but also flip on the
 * `toggleProxyLabels` menu/IPC signal.
 */
export function useViewToggles(): ViewToggles {
  const [chromeVisible, setChromeVisible] = useState<boolean>(() => getChromeVisible())
  const [showProxyLabels, setShowProxyLabels] = useState<boolean>(() => getShowProxyLabels())

  // Chrome visibility persists across restarts; push the restored value to main once
  // on mount so the native cell views inset to match (main defaults to visible).
  const pushedChromeRef = useRef(false)
  useEffect(() => {
    if (pushedChromeRef.current) return
    pushedChromeRef.current = true
    if (!chromeVisible) void window.panoptly.setCellChromeVisible(false)
  }, [chromeVisible])

  useEffect(() => window.panoptly.on.chromeVisibleChange((d) => setChromeVisible(d.visible)), [])
  useEffect(() => window.panoptly.on.toggleProxyLabels(() => setShowProxyLabels((show) => !show)), [])
  // Persist both toggles on change (restart fidelity).
  useEffect(() => persistChromeVisible(chromeVisible), [chromeVisible])
  useEffect(() => persistShowProxyLabels(showProxyLabels), [showProxyLabels])

  const toggleChrome = useCallback(() => {
    const next = !chromeVisible
    setChromeVisible(next)
    void window.panoptly.setCellChromeVisible(next)
  }, [chromeVisible])
  const toggleProxyLabels = useCallback(() => setShowProxyLabels((s) => !s), [])

  return { chromeVisible, toggleChrome, showProxyLabels, toggleProxyLabels }
}
