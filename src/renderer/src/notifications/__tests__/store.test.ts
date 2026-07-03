import { beforeEach, describe, expect, it } from 'vitest'
import { toast, notifications } from '../store'

beforeEach(() => notifications._reset())

describe('notification store', () => {
  it('inserts newest-first', () => {
    toast.info('first')
    toast.info('second')
    expect(notifications._all().map((n) => n.title)).toEqual(['second', 'first'])
  })

  it('tags each intent helper with its kind', () => {
    toast.success('ok')
    toast.error('bad')
    toast.warning('careful')
    toast.loading('working')
    toast('neutral')
    const byTitle = Object.fromEntries(notifications._all().map((n) => [n.title, n.kind]))
    expect(byTitle).toMatchObject({ ok: 'success', bad: 'error', careful: 'warning', working: 'loading', neutral: 'info' })
  })

  it('updates in place (loading → result) when an id is reused, keeping position', () => {
    toast.info('older')
    const id = toast.loading('Exporting…')
    toast.info('newer')
    toast.success('Exported', { id })
    const all = notifications._all()
    // Same three items, no new row for the update.
    expect(all).toHaveLength(3)
    const updated = all.find((n) => n.id === id)
    expect(updated?.kind).toBe('success')
    expect(updated?.title).toBe('Exported')
    // Position preserved: it sat between 'newer' (front) and 'older' (back).
    expect(all.map((n) => n.title)).toEqual(['newer', 'Exported', 'older'])
  })

  it('caps at the limit, evicting the oldest', () => {
    notifications.setLimit(3)
    for (let i = 0; i < 5; i++) toast.info(`n${i}`)
    expect(notifications._all().map((n) => n.title)).toEqual(['n4', 'n3', 'n2'])
  })

  it('trims down when the limit is lowered', () => {
    for (let i = 0; i < 6; i++) toast.info(`n${i}`)
    notifications.setLimit(2)
    expect(notifications._all().map((n) => n.title)).toEqual(['n5', 'n4'])
  })

  it('carries an action (Undo)', () => {
    let undone = false
    toast('Deleted preset', { action: { label: 'Undo', onClick: () => { undone = true } } })
    const item = notifications._all()[0]
    expect(item.action?.label).toBe('Undo')
    item.action?.onClick()
    expect(undone).toBe(true)
  })

  it('remove and clear drop items', () => {
    const id = toast.info('a')
    toast.info('b')
    notifications.remove(id)
    expect(notifications._all().map((n) => n.title)).toEqual(['b'])
    notifications.clear()
    expect(notifications._all()).toHaveLength(0)
  })

  it('marks all read (drives the collapsed-rail badge)', () => {
    toast.info('a')
    toast.info('b')
    expect(notifications._all().every((n) => !n.read)).toBe(true)
    notifications.markAllRead()
    expect(notifications._all().every((n) => n.read)).toBe(true)
    // A fresh notification is unread again.
    toast.info('c')
    expect(notifications._all().filter((n) => !n.read).map((n) => n.title)).toEqual(['c'])
  })
})
