import { useCallback, useEffect, useState } from 'react'
import {
  getEmulationMode,
  setEmulationMode as persistEmulationMode,
  getViewportWidth,
  setViewportWidth as persistViewportWidth,
  getIdentity,
  setIdentity as persistIdentity,
} from '../lib/uiState'
import { isIdentityEmpty } from '../../../shared/locations'
import type { EmulationMode, IdentityConfig } from '../../../shared/types'

export interface EmulationState {
  /** Render mode override (off / mobile / desktop). */
  emulationMode: EmulationMode
  onSetEmulationMode: (mode: EmulationMode) => void
  /** Forced viewport width (0 = auto). */
  viewportWidth: number
  onSetViewportWidth: (w: number) => void
  /** Global identity default (geo posture/source, locale, timezone). {} = inherit/AUTO. */
  identity: IdentityConfig
  onSetIdentity: (identity: IdentityConfig) => void
}

/**
 * Global emulation overrides — render mode, viewport width, and location spoof.
 * Main is the runtime source of truth: the on-set handlers forward to main, which
 * pushes the new state back (the subscriptions below reflect + persist it). The
 * persisted viewport/location are re-applied to main once on mount.
 */
export function useEmulationState(): EmulationState {
  const [emulationMode, setEmulationMode] = useState<EmulationMode>(() => getEmulationMode())
  const [viewportWidth, setViewportWidth] = useState<number>(() => getViewportWidth())
  const [identity, setIdentity] = useState<IdentityConfig>(() => getIdentity())

  // Mode: sync with main's pushes + persist; re-apply the persisted mode to main on
  // mount (main defaults to 'off'), so it survives a restart / workspace open.
  useEffect(
    () =>
      window.panoptly.on.emulationMode((d) => {
        setEmulationMode(d.mode)
        persistEmulationMode(d.mode)
      }),
    [],
  )
  useEffect(() => {
    const m = getEmulationMode()
    if (m !== 'off') void window.panoptly.settings.setEmulationMode(m)
  }, [])

  // Viewport: keep local state in sync with main's pushes, and persist.
  useEffect(
    () =>
      window.panoptly.on.viewportState((d) => {
        setViewportWidth(d.width)
        persistViewportWidth(d.width)
      }),
    [],
  )
  // Re-apply the persisted viewport to main on mount (main defaults to auto).
  useEffect(() => {
    const w = getViewportWidth()
    if (w > 0) void window.panoptly.settings.setViewportWidth(w)
  }, [])

  // Identity: sync with main's pushes + persist; re-apply persisted on mount.
  useEffect(
    () =>
      window.panoptly.on.identityState((d) => {
        setIdentity(d.identity)
        persistIdentity(d.identity)
      }),
    [],
  )
  useEffect(() => {
    const id = getIdentity()
    if (!isIdentityEmpty(id)) void window.panoptly.settings.setIdentity(id)
  }, [])

  const onSetEmulationMode = useCallback((mode: EmulationMode): void => void window.panoptly.settings.setEmulationMode(mode), [])
  const onSetViewportWidth = useCallback((w: number): void => void window.panoptly.settings.setViewportWidth(w), [])
  const onSetIdentity = useCallback((cfg: IdentityConfig): void => void window.panoptly.settings.setIdentity(cfg), [])

  return { emulationMode, onSetEmulationMode, viewportWidth, onSetViewportWidth, identity, onSetIdentity }
}
