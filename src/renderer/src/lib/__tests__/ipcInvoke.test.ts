import { describe, it, expect, vi } from 'vitest'
import { ipcInvoke } from '../ipcInvoke'
import { toast } from '../../toast/Toaster'

vi.mock('../../toast/Toaster', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), warning: vi.fn() }),
}))

describe('ipcInvoke (OBS-R2)', () => {
  it('returns the resolved value on success', async () => {
    const result = await ipcInvoke(() => Promise.resolve(42))
    expect(result).toBe(42)
  })

  it('returns undefined and shows a toast.error on rejection', async () => {
    const result = await ipcInvoke(() => Promise.reject(new Error('network gone')), 'Launch failed')
    expect(result).toBeUndefined()
    expect(toast.error).toHaveBeenCalledOnce()
    expect(toast.error).toHaveBeenCalledWith(
      'Launch failed',
      expect.objectContaining({ description: expect.stringContaining('network gone') }),
    )
  })

  it('uses the default message when none is given', async () => {
    await ipcInvoke(() => Promise.reject(new Error('boom')))
    expect(toast.error).toHaveBeenCalledWith(
      'Operation failed',
      expect.objectContaining({ description: expect.stringContaining('boom') }),
    )
  })
})
