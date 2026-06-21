import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CellChrome from '../../../renderer/src/CellChrome'
import { mockPanoptly } from '../../setup'
import type { CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

const defaultNav: CellNavStatePayload = {
  slotIndex: 0,
  url: 'https://example.com',
  canGoBack: true,
  canGoForward: false,
  isLoading: false,
}

const verifiedProxy: CellProxyVerifiedPayload = {
  slotIndex: 0,
  ip: '1.2.3.4',
  geo: 'Los Angeles, CA, US',
  dead: false,
}

const deadProxy: CellProxyVerifiedPayload = {
  slotIndex: 0,
  ip: '',
  geo: '',
  dead: true,
  errorType: 'timeout',
  errorDetail: 'Timed out after 12s',
}

describe('CellChrome', () => {

  describe('renders without crashing', () => {
    it('renders with minimal props', () => {
      expect(() => render(<CellChrome slotIndex={0} />)).not.toThrow()
    })

    it('renders with full props', () => {
      expect(() =>
        render(<CellChrome slotIndex={0} navState={defaultNav} proxyVerified={verifiedProxy} muted={false} />)
      ).not.toThrow()
    })
  })

  describe('URL bar', () => {
    it('shows the current URL from navState', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} />)
      const input = screen.getByPlaceholderText('URL') as HTMLInputElement
      expect(input.value).toBe('https://example.com')
    })

    it('shows empty URL bar when navState is undefined', () => {
      render(<CellChrome slotIndex={0} />)
      const input = screen.getByPlaceholderText('URL') as HTMLInputElement
      expect(input.value).toBe('')
    })
  })

  describe('navigation buttons', () => {
    it('back button is enabled when canGoBack is true', () => {
      render(<CellChrome slotIndex={0} navState={{ ...defaultNav, canGoBack: true }} />)
      // The back button should not be disabled
      const buttons = document.querySelectorAll('button')
      // First button in the chrome is back — not disabled
      const backBtn = buttons[0]
      expect(backBtn).not.toBeDisabled()
    })

    it('forward button is disabled when canGoForward is false', () => {
      render(<CellChrome slotIndex={0} navState={{ ...defaultNav, canGoForward: false }} />)
      const buttons = document.querySelectorAll('button')
      const forwardBtn = buttons[1]
      expect(forwardBtn).toBeDisabled()
    })

    it('calls navigateBack on back button click', () => {
      render(<CellChrome slotIndex={2} navState={{ ...defaultNav, canGoBack: true }} />)
      const buttons = document.querySelectorAll('button')
      fireEvent.click(buttons[0])
      expect(mockPanoptly.cell.navigateBack).toHaveBeenCalledWith(2)
    })
  })

  describe('IP badge', () => {
    it('shows the verified IP when proxy is alive', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} proxyVerified={verifiedProxy} hasProxy />)
      expect(screen.getByText(/1\.2\.3\.4/)).toBeTruthy()
    })

    // #6 — a failed proxy must show WHY (the short reason beside the shield) and
    // offer an inline retry, not just a bare red shield with hover-only detail.
    it('shows the failure reason + a Retry button when the proxy is dead', () => {
      render(<CellChrome slotIndex={4} navState={defaultNav} proxyVerified={deadProxy} hasProxy />)
      expect(screen.getByText(/timed out/i)).toBeTruthy()
      const retry = screen.getByRole('button', { name: /retry proxy/i })
      fireEvent.click(retry)
      expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(4)
    })

    it('shows an em dash when no proxy is configured', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} hasProxy={false} />)
      expect(screen.getByText('—')).toBeTruthy()
    })

    it('copies IP to clipboard when IP badge is clicked', () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, writable: true })
      render(<CellChrome slotIndex={0} navState={defaultNav} proxyVerified={verifiedProxy} hasProxy />)
      const ipBadge = screen.getByText(/1\.2\.3\.4/).closest('button')
      if (ipBadge) fireEvent.click(ipBadge)
      expect(writeText).toHaveBeenCalledWith('1.2.3.4')
    })
  })

  // #14 — browser-load and proxy-health are separate signals; a dead proxy must
  // neutralize the browser status dot so a loaded page can't read as healthy.
  describe('browser dot vs proxy health', () => {
    const dotStyle = (proxy: CellProxyVerifiedPayload): string => {
      const { container } = render(
        <CellChrome slotIndex={0} navState={defaultNav} browserStatus="live" proxyVerified={proxy} hasProxy />,
      )
      return (container.querySelector('[aria-label^="Browser status"]') as HTMLElement).getAttribute('style') ?? ''
    }

    it('shows the live color when the proxy is healthy', () => {
      expect(dotStyle(verifiedProxy)).toContain('SuccessForeground1')
    })

    it('neutralizes the browser dot when the proxy is dead', () => {
      expect(dotStyle(deadProxy)).toContain('NeutralForeground4')
    })
  })

  // #16 — the browser status must be a distinct shape (icon), not a color-only dot.
  describe('browser status shape (a11y, #16)', () => {
    it('renders a status glyph carrying the status, not just a colored dot', () => {
      const { container } = render(<CellChrome slotIndex={0} navState={defaultNav} browserStatus="live" />)
      const ind = container.querySelector('[data-status="live"]') as HTMLElement
      expect(ind).toBeTruthy()
      expect(ind.querySelector('svg')).toBeTruthy()
    })
  })

  // #5 — a crashed renderer reports a 'crashed' status and offers inline Relaunch.
  describe('crashed cell', () => {
    it('offers an inline Relaunch (fresh session) when the renderer crashed', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} browserStatus="crashed" hasProxy proxyRaw="1.2.3.4:8080" />)
      const relaunch = screen.getByRole('button', { name: /relaunch crashed cell/i })
      fireEvent.click(relaunch)
      expect(mockPanoptly.cell.launch).toHaveBeenCalledWith(2, '1.2.3.4:8080', 'https://example.com', false)
    })

    // M4 — a crashed renderer can't reload, and its last verified IP is stale.
    // Disable the Reload control (Relaunch is the recovery) and demote the green
    // "verified" IP badge to a neutral "last verified" so it can't read as healthy.
    it('disables the Reload control when crashed', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} browserStatus="crashed" hasProxy proxyRaw="1.2.3.4:8080" />)
      expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled()
    })

    it('demotes a stale verified IP badge to neutral "last verified" (no copy)', () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, writable: true })
      render(<CellChrome slotIndex={2} navState={defaultNav} browserStatus="crashed" proxyVerified={verifiedProxy} hasProxy proxyRaw="1.2.3.4:8080" />)
      const ipBadge = screen.getByRole('button', { name: /last verified/i })
      fireEvent.click(ipBadge)
      expect(writeText).not.toHaveBeenCalled()
    })
  })

  // M5 — a dead-proxy cell must be recoverable in place (no trip to the Advanced
  // table): inline Relaunch + Re-verify (already present) + Edit proxy.
  describe('dead-proxy recovery in place (M5)', () => {
    it('offers an inline Relaunch that retries the proxy with a fresh session', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} proxyVerified={deadProxy} hasProxy proxyRaw="1.2.3.4:8080" />)
      fireEvent.click(screen.getByRole('button', { name: /relaunch cell 3 with a fresh session/i }))
      expect(mockPanoptly.cell.launch).toHaveBeenCalledWith(2, '1.2.3.4:8080', 'https://example.com', false)
    })

    it('opens an Edit-proxy dialog (pre-filled) that relaunches through the new proxy', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} proxyVerified={deadProxy} hasProxy proxyRaw="1.2.3.4:8080" />)
      fireEvent.click(screen.getByRole('button', { name: /edit proxy for cell 3/i }))
      const input = screen.getByLabelText('Proxy for cell 3') as HTMLInputElement
      expect(input.value).toBe('1.2.3.4:8080')
      fireEvent.change(input, { target: { value: '9.9.9.9:8888' } })
      fireEvent.click(screen.getByRole('button', { name: /save & relaunch/i }))
      expect(mockPanoptly.cell.launch).toHaveBeenCalledWith(2, '9.9.9.9:8888', 'https://example.com', false)
    })

    it('does not show the dead-proxy recovery buttons on a healthy proxy', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} proxyVerified={verifiedProxy} hasProxy proxyRaw="1.2.3.4:8080" />)
      expect(screen.queryByRole('button', { name: /relaunch cell 3 with a fresh session/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /edit proxy for cell 3/i })).toBeNull()
    })
  })

  // #27 — re-verify a single cell's proxy without relaunching it. Available
  // from the chrome strip (the "✓" the docs promise) and the overflow menu.
  describe('per-cell re-verify (#27)', () => {
    it('offers a chrome re-verify button for a healthy proxy (not only on failure)', () => {
      render(<CellChrome slotIndex={3} navState={defaultNav} proxyVerified={verifiedProxy} hasProxy />)
      const reverify = screen.getByRole('button', { name: /re-verify proxy/i })
      fireEvent.click(reverify)
      expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(3)
    })

    it('offers "Re-verify proxy" in the overflow menu', () => {
      render(<CellChrome slotIndex={1} navState={defaultNav} proxyVerified={verifiedProxy} hasProxy proxyRaw="1.2.3.4:8080" />)
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
      fireEvent.click(screen.getByText('Re-verify proxy'))
      expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(1)
    })
  })

  // #17 — the per-cell reload is a real SplitButton: a visible, keyboard-
  // reachable menu trigger (aria-haspopup) instead of a right-click-only menu.
  describe('reload split control (#17)', () => {
    it('exposes a keyboard-reachable menu trigger with aria-haspopup', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} />)
      expect(document.querySelector('[aria-haspopup="menu"]')).toBeTruthy()
    })

    it('left-clicking the primary action does a normal reload', () => {
      render(<CellChrome slotIndex={2} navState={defaultNav} />)
      fireEvent.click(screen.getByRole('button', { name: /^reload$/i }))
      expect(mockPanoptly.cell.reload).toHaveBeenCalledWith(2, 'normal')
    })

    it('opens the options menu (hard reload, relaunch) from the chevron', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} />)
      fireEvent.click(screen.getByRole('button', { name: /more reload options/i }))
      expect(screen.getByText('Hard reload (ignore cache)')).toBeTruthy()
      expect(screen.getByText('Relaunch — fresh session')).toBeTruthy()
    })
  })

  // #16 — the mirror leader/lead indicator renders INSIDE the chrome strip (a
  // flex child), not a floating overlay, so it can't sit on top of the nav
  // buttons. It's the FIRST control, before Back.
  describe('mirror indicator in the chrome flow (#16)', () => {
    it('shows a "Lead" button (follower) as the first chrome control and promotes on click', () => {
      const onMakeLeader = vi.fn()
      render(<CellChrome slotIndex={3} navState={defaultNav} mirroring isLeader={false} onMakeLeader={onMakeLeader} />)
      const lead = screen.getByRole('button', { name: /make cell 4 the mirror leader/i })
      // it precedes the Back button in the DOM (so it's leftmost in the flex row)
      const buttons = Array.from(document.querySelectorAll('button'))
      expect(buttons.indexOf(lead)).toBe(0)
      fireEvent.click(lead)
      expect(onMakeLeader).toHaveBeenCalled()
    })

    it('shows a "LEADER" label (non-overlay) when this cell is the leader', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} mirroring isLeader />)
      expect(screen.getByText('LEADER')).toBeTruthy()
    })

    it('renders no mirror indicator when not mirroring', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} mirroring={false} />)
      expect(screen.queryByText('LEADER')).toBeNull()
      expect(screen.queryByRole('button', { name: /mirror leader/i })).toBeNull()
    })
  })

  describe('mute button', () => {
    it('calls setMuted(true) when unmuted and button clicked', () => {
      render(<CellChrome slotIndex={3} navState={defaultNav} muted={false} />)
      const muteBtn = screen.getByRole('button', { name: 'Mute this cell' })
      fireEvent.click(muteBtn)
      expect(mockPanoptly.cell.setMuted).toHaveBeenCalledWith(3, true)
    })

    it('calls setMuted(false) when muted and button clicked', () => {
      render(<CellChrome slotIndex={3} navState={defaultNav} muted={true} />)
      const unmuteBtn = screen.getByRole('button', { name: 'Unmute this cell' })
      fireEvent.click(unmuteBtn)
      expect(mockPanoptly.cell.setMuted).toHaveBeenCalledWith(3, false)
    })
  })

  describe('close button', () => {
    it('calls cell.close with the correct slotIndex', () => {
      render(<CellChrome slotIndex={5} navState={defaultNav} />)
      const closeBtn = screen.getByRole('button', { name: 'Close cell' })
      fireEvent.click(closeBtn)
      expect(mockPanoptly.cell.close).toHaveBeenCalledWith(5)
    })
  })

  // Backlog #10 — the browser-status dot was a bare <div aria-label> with no
  // role, which axe flags as aria-prohibited-attr (aria-label is not permitted
  // on a div without a valid role). It must expose role="img".
  describe('browser status dot (a11y)', () => {
    it('exposes the status dot as an image with an accessible name', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} browserStatus="live" />)
      const dot = screen.getByRole('img', { name: /browser status: live/i })
      expect(dot).toBeTruthy()
    })
  })

  describe('overflow menu', () => {
    it('opens DevTools for the cell', () => {
      render(<CellChrome slotIndex={1} navState={defaultNav} />)
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
      fireEvent.click(screen.getByText('Open DevTools'))
      expect(mockPanoptly.cell.openDevTools).toHaveBeenCalledWith(1)
    })

    it('expands (solos) the cell', () => {
      render(<CellChrome slotIndex={3} navState={defaultNav} />)
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
      fireEvent.click(screen.getByText('Expand to fill (solo)'))
      expect(mockPanoptly.cell.solo).toHaveBeenCalledWith(3)
    })

    it('exits the expanded view when already soloed', () => {
      render(<CellChrome slotIndex={3} navState={defaultNav} soloed />)
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
      fireEvent.click(screen.getByText('Exit expanded view'))
      expect(mockPanoptly.cell.solo).toHaveBeenCalledWith(null)
    })
  })
})
