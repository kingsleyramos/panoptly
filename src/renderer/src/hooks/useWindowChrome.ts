import { useEffect, useState } from 'react'

/**
 * Window maximize / full-screen state, synced from the main process (an initial
 * query + change subscriptions). Read-only to the renderer — the window controls
 * toggle these over IPC; this just reflects the result.
 */
export function useWindowChrome(): { isMaximized: boolean; isFullScreen: boolean } {
  const [isMaximized, setIsMaximized] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)
  useEffect(() => {
    window.panoptly.window.isMaximized().then(setIsMaximized)
    const unsubMax = window.panoptly.on.windowMaximizedChange(setIsMaximized)
    const unsubFs = window.panoptly.on.windowFullScreenChange(setIsFullScreen)
    return () => {
      unsubMax()
      unsubFs()
    }
  }, [])
  return { isMaximized, isFullScreen }
}
