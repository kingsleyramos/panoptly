import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { WorkspaceRail, type WorkspaceRailProps } from '../rail'

function makeProps(over: Partial<WorkspaceRailProps> = {}): WorkspaceRailProps {
  return {
    proxyText: '',
    onProxyText: vi.fn(),
    workspaceName: 'Untitled',
    onWorkspaceName: vi.fn(),
    onCollapse: vi.fn(),
    onNewSession: vi.fn(),
    ...over,
  }
}

describe('WorkspaceRail', () => {
  it('renders the workspace / pools sections', () => {
    render(<WorkspaceRail {...makeProps()} />)
    expect(screen.getByText('Proxy pools')).toBeTruthy()
    // Parked cells now live in the grid (parked tile + Launch menu), not the rail.
    expect(screen.queryByText(/Parked ·/)).toBeNull()
    // Credential-store status now lives in Settings, not the rail.
    expect(screen.queryByText('Credential store')).toBeNull()
  })

  it('collapses via the chevron', () => {
    const onCollapse = vi.fn()
    render(<WorkspaceRail {...makeProps({ onCollapse })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse rail' }))
    expect(onCollapse).toHaveBeenCalled()
  })
})
