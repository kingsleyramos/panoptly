import { useEffect, useState } from 'react'
import type { MirrorStatePayload } from '../../../shared/types'

/**
 * Mirror / Co-pilot mode state. The main process owns the truth (which cell is
 * the leader, whether mirroring is on); the renderer just reflects what main
 * pushes. Toggling / leader changes go back through `window.panoptly.mirror.*`.
 */
export function useMirrorState(): MirrorStatePayload {
  const [mirror, setMirror] = useState<MirrorStatePayload>({ enabled: false, leaderSlot: null })
  useEffect(() => window.panoptly.on.mirrorState((d) => setMirror(d)), [])
  return mirror
}
