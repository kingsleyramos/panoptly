import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import { Dialog, DialogContent, Popover, Menu, MenuTrigger, MenuContent, MenuItem } from '../../../renderer/src/ui'

// Native cell views composite above the DOM, so every overlay must hide them or
// it gets occluded. This is built into the overlay primitives (useOverlayChrome /
// useHideCellsWhileOpen) — assert each one drives hideCells / showCells.
const hide = (): Mock => window.panoptly.hideCells as unknown as Mock
const show = (): Mock => window.panoptly.showCells as unknown as Mock

beforeEach(() => {
  vi.clearAllMocks()
})

describe('overlay primitives auto-hide the native cells', () => {
  it('Dialog (controlled) hides while open and restores on close', () => {
    const { rerender } = render(
      <Dialog open={false}>
        <DialogContent title="T">body</DialogContent>
      </Dialog>,
    )
    expect(hide()).not.toHaveBeenCalled()

    rerender(
      <Dialog open={true}>
        <DialogContent title="T">body</DialogContent>
      </Dialog>,
    )
    expect(hide()).toHaveBeenCalled()

    rerender(
      <Dialog open={false}>
        <DialogContent title="T">body</DialogContent>
      </Dialog>,
    )
    expect(show()).toHaveBeenCalled()
  })

  it('Popover hides the cells when its trigger opens it', () => {
    render(<Popover trigger={<button>Open popover</button>}>content</Popover>)
    fireEvent.click(screen.getByText('Open popover'))
    expect(hide()).toHaveBeenCalled()
  })

  it('Menu (dropdown) hides the cells when its trigger opens it', () => {
    render(
      <Menu>
        <MenuTrigger asChild>
          <button>Open menu</button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem>Item</MenuItem>
        </MenuContent>
      </Menu>,
    )
    // Radix dropdown triggers open on pointer/keyboard (not a plain click in jsdom).
    const trigger = screen.getByText('Open menu')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(hide()).toHaveBeenCalled()
  })
})
