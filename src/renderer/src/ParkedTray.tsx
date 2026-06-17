import React, { useState } from 'react'
import type { ParkedCellInfo } from '../../shared/types'

interface Props {
  cells: ParkedCellInfo[]
  totalSlots: number
  occupiedSlots: Set<number>
}

export default function ParkedTray({ cells, totalSlots, occupiedSlots }: Props): JSX.Element | null {
  const [open, setOpen] = useState(false)

  if (cells.length === 0) return null

  const firstEmpty = (): number | null => {
    for (let i = 0; i < totalSlots; i++) {
      if (!occupiedSlots.has(i)) return i
    }
    return null
  }

  const remount = (cell: ParkedCellInfo): void => {
    // Try original slot first; fall back to first empty
    const target = !occupiedSlots.has(cell.originalSlotIndex)
      ? cell.originalSlotIndex
      : firstEmpty()
    if (target === null) { alert('No empty slot available.'); return }
    window.panoptly.parked.remount(cell.partition, target)
  }

  const destroy = (cell: ParkedCellInfo): void => {
    window.panoptly.parked.destroy(cell.partition)
  }

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
      background: '#0a0a1a', borderTop: '1px solid #2a2a4a',
    }}>
      {/* Toggle strip */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', padding: '4px 12px', background: 'none', border: 'none',
          color: '#8888b8', fontSize: 12, cursor: 'pointer', textAlign: 'left',
          display: 'flex', alignItems: 'center', gap: 8,
        }}
      >
        <span style={{ color: '#f59e0b' }}>⊘</span>
        <span>{cells.length} parked cell{cells.length !== 1 ? 's' : ''}</span>
        <span style={{ marginLeft: 'auto', fontSize: 10 }}>{open ? '▾' : '▸'}</span>
      </button>

      {open && (
        <div style={{ padding: '4px 12px 8px', maxHeight: 200, overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ color: '#5a5a8a', borderBottom: '1px solid #1e1e30' }}>
                <th style={th}>Slot</th>
                <th style={th}>Partition</th>
                <th style={th}>Last URL</th>
                <th style={th}>Session</th>
                <th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {cells.map(cell => (
                <tr key={cell.partition} style={{ borderBottom: '1px solid #14142a' }}>
                  <td style={td}>{cell.originalSlotIndex}</td>
                  <td style={{ ...td, fontFamily: 'monospace', color: '#5a5a8a', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cell.partition}
                  </td>
                  <td style={{ ...td, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#8888b8' }}>
                    {cell.lastUrl || '—'}
                  </td>
                  <td style={td}>
                    <span style={{ color: cell.persistent ? '#22c55e' : '#6b7280' }}>
                      {cell.persistent ? 'persist' : 'fresh'}
                    </span>
                  </td>
                  <td style={{ ...td, display: 'flex', gap: 6 }}>
                    <button onClick={() => remount(cell)} style={actionBtn('#4f46e5')}>↩ Remount</button>
                    <button onClick={() => destroy(cell)} style={actionBtn('#7f1d1d')}>✕ Destroy</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const th: React.CSSProperties = { padding: '2px 8px', fontWeight: 600, fontSize: 11, textAlign: 'left' }
const td: React.CSSProperties = { padding: '3px 8px', color: '#a0a0c0' }
const actionBtn = (bg: string): React.CSSProperties => ({
  padding: '2px 8px', background: bg, border: 'none', borderRadius: 3,
  color: '#fff', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap',
})
