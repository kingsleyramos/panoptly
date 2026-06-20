import * as React from 'react'
import {
  MenuItem,
  MenuDivider,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
} from '@fluentui/react-components'
import type { CellProxyVerifiedPayload } from '../../../shared/types'
import { VIEWPORT_PRESETS } from '../../../shared/emulation'

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const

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
      {/* #27 — re-run the IP-echo check for just this cell, no relaunch. */}
      <MenuItem
        disabled={!proxyRaw}
        onClick={() => { if (proxyRaw) window.panoptly.cell.verify(slotIndex) }}
      >
        Re-verify proxy
      </MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => window.panoptly.cell.openDevTools(slotIndex)}>
        Open DevTools
      </MenuItem>
      <MenuItem onClick={() => window.panoptly.cell.solo(soloed ? null : slotIndex)}>
        {soloed ? 'Exit expanded view' : 'Expand to fill (solo)'}
      </MenuItem>
      <MenuDivider />
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem>Cell viewport…</MenuItem>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem onClick={() => window.panoptly.cell.setOverride({ slotIndex, viewportWidth: null })}>
              Inherit global
            </MenuItem>
            <MenuItem onClick={() => window.panoptly.cell.setOverride({ slotIndex, viewportWidth: 0 })}>
              Auto (fit cell)
            </MenuItem>
            {VIEWPORT_PRESETS.map((w) => (
              <MenuItem key={w} onClick={() => window.panoptly.cell.setOverride({ slotIndex, viewportWidth: w })}>
                {w}px
              </MenuItem>
            ))}
          </MenuList>
        </MenuPopover>
      </Menu>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuItem>Cell zoom…</MenuItem>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {ZOOM_STEPS.map((z) => (
              <MenuItem key={z} onClick={() => window.panoptly.cell.setOverride({ slotIndex, zoomFactor: z })}>
                {Math.round(z * 100)}%{z === 1 ? ' (reset)' : ''}
              </MenuItem>
            ))}
          </MenuList>
        </MenuPopover>
      </Menu>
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
