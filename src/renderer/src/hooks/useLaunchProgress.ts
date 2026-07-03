import { useEffect, useState } from 'react'
import type { LaunchProgressPayload } from '../../../shared/types'

const IDLE: LaunchProgressPayload = { total: 0, done: 0, active: false }

/** Live progress of a multi-wave batch launch (main pushes it); `active` gates
 *  the cancel banner. A single-wave launch never reports progress. */
export function useLaunchProgress(): LaunchProgressPayload {
  const [progress, setProgress] = useState<LaunchProgressPayload>(IDLE)
  useEffect(() => window.panoptly.on.launchProgress(setProgress), [])
  return progress
}
