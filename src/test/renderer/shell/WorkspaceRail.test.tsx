import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { WorkspaceRail, type WorkspaceRailProps } from '../../../renderer/src/shell/WorkspaceRail'
import type { ParkedCellInfo } from '../../../shared/types'

function parked(n: number): ParkedCellInfo[] {
  return Array.from({ length: n }, (_, i) => ({
    partition: `cell-${i}`,
    originalSlotIndex: i,
    persistent: false,
    lastUrl: `https://site${i}.example/`,
  }))
}

function makeProps(over: Partial<WorkspaceRailProps> = {}): WorkspaceRailProps {
  return {
    parkedCells: [],
    totalSlots: 6,
    occupiedSlots: new Set<number>(),
    proxyText: '',
    onProxyText: vi.fn(),
    credStoreUnavailable: false,
    onWorkspaceName: vi.fn(),
    onCollapse: vi.fn(),
    onNewSession: vi.fn(),
    ...over,
  }
}

describe('WorkspaceRail', () => {
  it('renders the workspace / pools / parked / credential sections', () => {
    render(<WorkspaceRail {...makeProps()} />)
    expect(screen.getByText('Proxy pools')).toBeTruthy()
    expect(screen.getByText('Parked · 0')).toBeTruthy()
    expect(screen.getByText('Credential store')).toBeTruthy()
  })

  it('shows the credential store as available', () => {
    render(<WorkspaceRail {...makeProps({ credStoreUnavailable: false })} />)
    expect(screen.getByText('System credential store available')).toBeTruthy()
  })

  it('warns when no OS credential store is present', () => {
    render(<WorkspaceRail {...makeProps({ credStoreUnavailable: true })} />)
    expect(screen.getByText(/won.t persist/i)).toBeTruthy()
  })

  it('collapses via the chevron', () => {
    const onCollapse = vi.fn()
    render(<WorkspaceRail {...makeProps({ onCollapse })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse rail' }))
    expect(onCollapse).toHaveBeenCalled()
  })

  it('lists parked cells and restores one to its free slot', () => {
    render(<WorkspaceRail {...makeProps({ parkedCells: parked(2), totalSlots: 6 })} />)
    expect(screen.getByText('Parked · 2')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /restore site0\.example/i }))
    expect(window.panoptly.parked.remount).toHaveBeenCalledWith('cell-0', 0)
  })
})
