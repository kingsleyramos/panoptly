import * as React from 'react'
import { Plus, Ban, Zap, TriangleAlert } from 'lucide-react'
import CellChrome from '../CellChrome'
import { friendlyLoadError } from '../lib/loadErrors'
import { Button, cx } from '../ui'
import { densityMetrics, type CellDensity } from '../../../shared/density'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus } from '../../../shared/types'
import cstyles from './celltile.module.css'

export interface CellTileProps {
  index: number
  /** Absolute position + size of the slot (computed by the grid layout). */
  style: React.CSSProperties
  isLive: boolean
  /** Configured-but-not-launched cell (no browser) — renders the "NO URL SET" state. */
  isPlaceholder?: boolean
  /** The placeholder's configured URL, if any (a placeholder normally has none). */
  placeholderUrl?: string
  /** Highlighted via table-row / IPC hover sync. */
  isHovered: boolean
  /** This cell is expanded to fill the grid area. */
  soloed?: boolean
  chromeVisible: boolean
  muted: boolean
  label?: string
  hasProxy: boolean
  proxyRaw?: string
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  /** Show the onboarding hint (first empty slot, nothing running yet). */
  showHint: boolean
  /** Browser navigation status (mirrors the table's Browser column). */
  browserStatus?: CellStatus
  /** Last page-load failure for this cell, if any (surfaced as a badge). */
  loadError?: { code: number; description: string }
  /** D8 — auto-recovery attempts made on a crashed cell (drives the overlay copy). */
  crashAttempt?: number
  /** Max auto-recovery attempts (from settings), for "attempt N of M". */
  crashMaxRetries?: number
  /** Mirror / Co-pilot mode (Phase M) is active. */
  mirrorEnabled?: boolean
  /** This live cell is the mirror leader (drives the others). */
  isLeader?: boolean
  /** Promote this cell to leader (followers only). */
  onMakeLeader?: () => void
  onHoverEnter: () => void
  onHoverLeave: () => void
  onLaunch: () => void
  /** C12 — roving-tabindex keyboard nav: this tile is the current grid focus. */
  isFocused: boolean
  /** Sync the roving focus when this tile is focused (click / Tab into it). */
  onFocus: () => void
  /** Arrow / Home / End / accelerator keys, handled by the grid container. */
  onKeyDown: (e: React.KeyboardEvent) => void
  /** D4 — what the cell chrome emphasizes (View ▸ Cell label). */
  cellLabel?: import('../../../shared/types').CellLabelMode
  /** Effective device for the footer badge (DSK / MOB). */
  mobile?: boolean
  /** Session mode for the chrome session badge (persistent vs fresh). */
  persistent?: boolean
  /** Cell density (scales the chrome + footer heights). */
  density?: CellDensity
  /** Proxy enforcement on — loudly flag a configured-but-direct leak (red ring). */
  proxyEnforce?: boolean
  /** Select this cell for the inspector (click anywhere in the chrome). */
  onSelect?: () => void
  /** Grid select mode — clicking the tile toggles its bulk selection. */
  selecting?: boolean
  isBulkSelected?: boolean
  onToggleSelect?: () => void
}

/**
 * A single grid slot. Live cells are covered by a native browser view, so the
 * DOM tile renders only the chrome strip + status overlays; empty slots get a
 * Fluent empty-state with a launch affordance. Selection mirrors table hover.
 */
export function CellTile(props: CellTileProps): JSX.Element {
  const {
    style, isLive, isPlaceholder, isHovered, soloed, chromeVisible, muted, label, hasProxy, proxyRaw,
    navState, proxyVerified, showHint, index, browserStatus, loadError, crashAttempt, crashMaxRetries, mirrorEnabled, isLeader, onMakeLeader,
    onHoverEnter, onHoverLeave, onLaunch, isFocused, onFocus, onKeyDown, cellLabel, mobile, persistent, density, proxyEnforce, onSelect,
    selecting, isBulkSelected, onToggleSelect,
  } = props

  const dm = densityMetrics(density ?? 'cozy')
  const mirroring = !!mirrorEnabled && isLive
  const isProxyDead = proxyVerified?.dead === true
  // A configured-but-direct cell is leaking the real IP; with proxy enforcement
  // on it gets the loud red treatment (ring here, red label in the chrome).
  const leakAlert = isLive && hasProxy && proxyVerified?.direct === true && !isProxyDead && !!proxyEnforce
  const footerIp = proxyVerified && !isProxyDead ? proxyVerified.ip : ''
  const footerGeo = isProxyDead ? 'Proxy down' : proxyVerified?.geo || (hasProxy ? 'Verifying…' : 'No proxy')
  // Design: footer leads with a bold 2-letter country code + dim city. Falls
  // back to the combined geo string when the echo gave no split (or pre-verify).
  const footerCC = isProxyDead ? '' : proxyVerified?.countryCode
  const footerCity = isProxyDead ? '' : proxyVerified?.city
  const hasGeoSplit = !!(footerCC || footerCity)
  const crashed = browserStatus === 'crashed'
  const errored = isLive && (browserStatus === 'dead' || browserStatus === 'error' || crashed)
  const errTitle = crashed ? 'This cell crashed' : "This page can't load"
  // D8 — reflect the live auto-recovery state instead of a static line: mid-retry
  // ("Reloading automatically (attempt N of M)"), exhausted ("Recovery failed…"),
  // or no auto-recovery configured (the plain prompt). crashAttempt is the number
  // of attempts initiated; it's only present (>0) while auto-recover is on.
  const maxRetries = crashMaxRetries ?? 0
  const crashRecovering = crashed && crashAttempt != null && crashAttempt > 0 && crashAttempt < maxRetries
  const crashExhausted = crashed && crashAttempt != null && maxRetries > 0 && crashAttempt >= maxRetries
  const errMsg = crashed
    ? crashRecovering
      ? `Reloading automatically (attempt ${crashAttempt} of ${maxRetries}).`
      : crashExhausted
        ? `Recovery failed after ${maxRetries} attempts. Relaunch to recover.`
        : 'The renderer stopped responding. Relaunch to recover.'
    : loadError
      ? friendlyLoadError(loadError)
      : 'The page failed to load.'
  const errCode = !crashed && loadError ? `Error ${loadError.code}` : ''

  // C12 — roving tabindex: pull DOM focus to the tile when it becomes the grid's
  // current cell (so arrow-nav and "focus cell N" actually move the focus ring).
  // Skip the initial mount so the grid never *steals* focus on app load — slot 0
  // is only the default tab stop; focus moves there once the user navigates.
  const rootRef = React.useRef<HTMLDivElement>(null)
  const mountedRef = React.useRef(false)
  React.useEffect(() => {
    if (!mountedRef.current) { mountedRef.current = true; return }
    if (isFocused && rootRef.current && document.activeElement !== rootRef.current) {
      rootRef.current.focus()
    }
  }, [isFocused])

  // Hide the native body when the cell errored/crashed so the designed DOM error
  // state can cover it; show it again once the page reloads (loading/live).
  React.useEffect(() => {
    if (!isLive) return
    void window.panoptly.cell.setBodyVisible(index, !errored)
  }, [isLive, errored, index])

  return (
    <div
      ref={rootRef}
      style={style}
      data-testid="cell-tile"
      data-slot={index}
      data-live={isLive ? 'true' : 'false'}
      role="group"
      aria-label={`Cell ${index + 1}${isLive ? `, ${browserStatus ?? 'live'}` : ', empty'}`}
      tabIndex={isFocused ? 0 : -1}
      onFocus={onFocus}
      onClick={selecting ? onToggleSelect : onSelect}
      onKeyDown={onKeyDown}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={cx(
        cstyles.tile,
        isLive ? cstyles.live : isPlaceholder ? cstyles.placeholder : cstyles.empty,
        isHovered && cstyles.selected,
        // In select mode the accent ring marks bulk selection; otherwise it marks
        // the inspector's focused cell.
        selecting ? isBulkSelected && cstyles.inspected : isLive && isFocused && cstyles.inspected,
        mirroring && (isLeader ? cstyles.mirrorLeader : cstyles.mirrorFollower),
        leakAlert && cstyles.leakAlert,
      )}
    >
      {isLive ? (
        <>
          {loadError && (
            <div
              className={cstyles.errorBadge}
              title={`Page failed to load: ${loadError.description} (${loadError.code})`}
            >
              <TriangleAlert size={16} className={cstyles.errorBadgeIcon} />
              <span className={cstyles.errorText}>{friendlyLoadError(loadError)}</span>
            </div>
          )}
          {/* #16 — when the chrome strip is shown, the leader/lead indicator is
              rendered INSIDE it (CellChrome) so it can't overlap the nav buttons.
              This floating badge is only the fallback for when the chrome bar is
              hidden — then there are no controls beneath it to collide with. */}
          {mirroring && !chromeVisible && (
            <div className={cstyles.mirrorBadge}>
              {isLeader ? (
                <span className={cstyles.leaderPill}>LEADER</span>
              ) : (
                <button
                  type="button"
                  className={cstyles.leadButton}
                  onClick={onMakeLeader}
                  aria-label={`Make cell ${index + 1} the mirror leader`}
                >
                  Lead
                </button>
              )}
            </div>
          )}
          {chromeVisible && (
            <CellChrome
              slotIndex={index}
              navState={navState}
              proxyVerified={proxyVerified}
              browserStatus={browserStatus}
              muted={muted}
              hasProxy={hasProxy}
              persistent={persistent}
              soloed={soloed}
              mirroring={mirroring}
              isLeader={isLeader}
              label={label}
              proxyEnforce={proxyEnforce}
            />
          )}
          {chromeVisible && (
            <div className={cx(cstyles.footer, leakAlert && cstyles.footerAlert)} style={{ left: 0, height: dm.footerH }}>
              {hasGeoSplit ? (
                <span className={cstyles.geoWrap} title={proxyVerified?.geo}>
                  {footerCC && <span className={cstyles.geoCC}>{footerCC}</span>}
                  {footerCity && <span className={cstyles.geoCity}>{footerCity}</span>}
                </span>
              ) : (
                <span className={cstyles.geo} title={proxyVerified?.geo}>
                  {footerGeo}
                </span>
              )}
              <span className={cstyles.spacer} />
              {muted && <span className={cx(cstyles.badge, cstyles.mute)}>MUTE</span>}
              {footerIp && (
                <button
                  className={cx(cstyles.ip, !hasProxy && cstyles.ipReal)}
                  title="Click to copy exit IP"
                  onClick={() => void navigator.clipboard.writeText(footerIp).catch(() => {})}
                >
                  {footerIp}
                </button>
              )}
              <span className={cstyles.badge} title={mobile ? 'Mobile emulation' : 'Desktop'}>
                {mobile ? 'MOB' : 'DSK'}
              </span>
            </div>
          )}
          {errored && (
            <div
              className={cx(cstyles.error, crashed && cstyles.errorCrashed)}
              style={{
                left: 0,
                right: 0,
                top: chromeVisible ? dm.chromeH : 0,
                bottom: chromeVisible ? dm.footerH : 0,
              }}
            >
              {crashed ? (
                <Zap size={26} className={cstyles.errorIconCrashed} />
              ) : (
                <Ban size={26} className={cstyles.errorIconDead} />
              )}
              <div className={cstyles.errorTitle}>{errTitle}</div>
              <div className={cstyles.errorMsg}>{errMsg}</div>
              {errCode && <div className={cstyles.errorCode}>{errCode}</div>}
              <Button
                className={cstyles.errorBtn}
                variant="primary"
                size="sm"
                onClick={() =>
                  crashed
                    ? void window.panoptly.cell.launch(index, proxyRaw ?? '', navState?.url ?? 'about:blank', false)
                    : void window.panoptly.cell.reload(index, 'normal')
                }
              >
                Reload
              </Button>
            </div>
          )}
        </>
      ) : isPlaceholder ? (
        <>
          {chromeVisible && (
            <CellChrome
              slotIndex={index}
              browserStatus="idle"
              muted={false}
              hasProxy={hasProxy}
              label={label}
            />
          )}
          {/* No-URL state (design): a freshly-added cell with no page yet. The
              whole tile selects the cell so its URL can be set in the inspector. */}
          <div className={cstyles.noUrl}>
            <span className={cstyles.noUrlIcon}>⊘</span>
            <div className={cstyles.noUrlLabel}>NO URL SET</div>
            <div className={cstyles.noUrlHint}>click URL to add one</div>
          </div>
        </>
      ) : (
        <div className={cstyles.emptyInner}>
          <button
            type="button"
            className={cstyles.launchButton}
            onClick={onLaunch}
            aria-label={`Launch cell ${index + 1}`}
          >
            <div className={cstyles.addCircle}>
              <Plus size={24} />
            </div>
            <span className={cstyles.launchRow}>Launch</span>
          </button>
          {showHint && (
            <span className={cstyles.hint}>Click Launch above, or the + in any cell</span>
          )}
        </div>
      )}
    </div>
  )
}
