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

    it('shows ShieldOff icon (no text) when proxy is dead (timeout)', () => {
      render(<CellChrome slotIndex={0} navState={defaultNav} proxyVerified={deadProxy} hasProxy />)
      // Dead proxy shows icon-only — text label is in the tooltip, not the badge itself
      expect(screen.queryByText(/timed out/i)).toBeNull()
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
