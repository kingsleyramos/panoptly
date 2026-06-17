import React, { useState } from 'react'
import { ChevronDown, ChevronRight, RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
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
    const target = !occupiedSlots.has(cell.originalSlotIndex)
      ? cell.originalSlotIndex
      : firstEmpty()
    if (target === null) { alert('No empty slot available.'); return }
    window.panoptly.parked.remount(cell.partition, target)
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Badge variant="secondary" className="h-4 text-[10px] px-1.5">{cells.length}</Badge>
        <span>parked cell{cells.length !== 1 ? 's' : ''}</span>
        <span className="ml-auto text-[10px] text-muted-foreground/60">
          {open ? 'click to collapse' : 'click to expand'}
        </span>
      </button>

      {open && (
        <>
          <Separator />
          <div className="max-h-40 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-[10px]">
                  <TableHead className="h-6 py-1">Slot</TableHead>
                  <TableHead className="h-6 py-1">Partition</TableHead>
                  <TableHead className="h-6 py-1">Last URL</TableHead>
                  <TableHead className="h-6 py-1">Session</TableHead>
                  <TableHead className="h-6 py-1 w-32"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cells.map(cell => (
                  <TableRow key={cell.partition} className="text-[11px]">
                    <TableCell className="py-1 font-mono">{cell.originalSlotIndex}</TableCell>
                    <TableCell className="py-1 font-mono text-muted-foreground max-w-[120px] truncate">
                      {cell.partition}
                    </TableCell>
                    <TableCell className="py-1 text-muted-foreground max-w-[200px] truncate">
                      {cell.lastUrl ?? '—'}
                    </TableCell>
                    <TableCell className="py-1">
                      <Badge variant={cell.persistent ? 'default' : 'secondary'} className="text-[10px] h-4 px-1">
                        {cell.persistent ? 'persist' : 'fresh'}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex gap-1.5">
                        <Button size="xs" variant="secondary" onClick={() => remount(cell)}>
                          <RotateCcw className="h-3 w-3" /> Remount
                        </Button>
                        <Button size="xs" variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => window.panoptly.parked.destroy(cell.partition)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  )
}
