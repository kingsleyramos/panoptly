import * as React from 'react'
import { MenuItem, MenuDivider } from '@fluentui/react-components'
import type { CellProxyVerifiedPayload } from '../../../shared/types'

export interface CellActionItemsProps {
  slotIndex: number
  /** Raw proxy line (for "Copy proxy" and proxy-preserving relaunch). */
  proxyRaw?: string
  proxyVerified?: CellProxyVerifiedPayload
  /** Current URL, used for relaunch. */
  navUrl?: string
  /** This cell is expanded to fill the grid area. */
  soloed?: boolean
  /** Include the "Close cell" item (the table already has a close button). */
  includeClose?: boolean
}

/**
 * The shared per-cell action list — rendered inside both the cell-chrome
 * overflow menu and the config-table row menu so the two never diverge.
 * Returns the `<MenuItem>`s only; the caller supplies `<MenuPopover><MenuList>`.
 */
export function CellActionItems({
  slotIndex,
  proxyRaw,
  proxyVerified,
  navUrl,
  soloed = false,
  includeClose = true,
}: CellActionItemsProps): JSX.Element {
  const isDead = proxyVerified?.dead === true
  const relaunchUrl = navUrl || 'about:blank'

  return (
    <>
      <MenuItem
        disabled={!proxyRaw}
        onClick={() => { if (proxyRaw) navigator.clipboard.writeText(proxyRaw).catch(() => {}) }}
      >
        Copy proxy
      </MenuItem>
      <MenuItem
        disabled={!proxyVerified || isDead}
        onClick={() => { if (proxyVerified && !isDead) navigator.clipboard.writeText(proxyVerified.ip).catch(() => {}) }}
      >
        Copy IP
      </MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => window.panoptly.cell.openDevTools(slotIndex)}>
        Open DevTools
      </MenuItem>
      <MenuItem onClick={() => window.panoptly.cell.solo(soloed ? null : slotIndex)}>
        {soloed ? 'Exit expanded view' : 'Expand to fill (solo)'}
      </MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, proxyRaw ?? '', relaunchUrl, false)}>
        Relaunch — fresh session
      </MenuItem>
      <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, proxyRaw ?? '', relaunchUrl, true)}>
        Relaunch — reuse session
      </MenuItem>
      {includeClose && (
        <>
          <MenuDivider />
          <MenuItem onClick={() => window.panoptly.cell.close(slotIndex)}>Close cell</MenuItem>
        </>
      )}
    </>
  )
}
