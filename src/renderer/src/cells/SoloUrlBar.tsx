import { useState, useEffect } from 'react'
import { SOLO_URL_BAR_HEIGHT } from '../../../shared/constants'
import { ArrowLeftIcon, ArrowRightIcon, ReloadIcon } from '../ui/icons'
import { normalizeUrl } from '../lib/launchPlan'
import './solourlbar.css'

/**
 * The editable address bar shown under the chrome ONLY on the expanded (soloed)
 * cell, so an expanded cell is navigable like a normal browser tab. Its height is
 * the shared SOLO_URL_BAR_HEIGHT — reserved in the native view's getSoloViewBounds
 * so the page sits right below it.
 */
export function SoloUrlBar({
  slotIndex,
  url,
  canGoBack,
  canGoForward,
}: {
  slotIndex: number
  url?: string
  canGoBack?: boolean
  canGoForward?: boolean
}): JSX.Element {
  const [draft, setDraft] = useState(url ?? '')
  useEffect(() => setDraft(url ?? ''), [url])
  const c = window.panoptly.cell
  const go = (): void => {
    const u = normalizeUrl(draft)
    if (u) void c.loadUrl(slotIndex, u)
  }
  return (
    <div className="solo-urlbar" style={{ height: SOLO_URL_BAR_HEIGHT }}>
      <button type="button" className="solo-urlbar__nav" aria-label="Go back" disabled={!canGoBack} onClick={() => void c.navigateBack(slotIndex)}>
        <ArrowLeftIcon size={15} />
      </button>
      <button type="button" className="solo-urlbar__nav" aria-label="Go forward" disabled={!canGoForward} onClick={() => void c.navigateForward(slotIndex)}>
        <ArrowRightIcon size={15} />
      </button>
      <button type="button" className="solo-urlbar__nav" aria-label="Reload" onClick={() => void c.reload(slotIndex, 'normal')}>
        <ReloadIcon size={14} />
      </button>
      <input
        className="solo-urlbar__input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') go() }}
        placeholder="Enter a URL and press Enter"
        aria-label="Address"
        spellCheck={false}
      />
    </div>
  )
}
