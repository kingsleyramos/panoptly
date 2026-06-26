import * as React from 'react'
import { BlockedIcon, LiveIcon, WarningIcon } from '../ui/icons'
import CellChrome from '../CellChrome'
import { friendlyLoadError } from '../lib/loadErrors'
import { Button, cx } from '../ui'
import { densityMetrics, type CellDensity } from '../../../shared/density'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus, ParkReason } from '../../../shared/types'
import { PARK_REASON_TEXT } from '../lib/parked'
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
  /** This slot holds a parked (suspended) cell — renders the in-grid parked card. */
  isParked?: boolean
  /** Why the cell was parked (the parked card's "why" line). */
  parkReason?: ParkReason
  /** The specific governor condition that triggered an auto-park (cap value /
   *  breached threshold), shown under the reason. Absent for a manual park. */
  parkDetail?: string
  /** Activate (remount) this parked cell back into its slot. */
  onActivateParked?: () => void
  /** Delete this parked cell's saved session (with an Undo window). */
  onDeleteParked?: () => void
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
  /** Auto-recovery attempts made on a crashed cell (drives the overlay copy). */
  crashAttempt?: number
  /** Max auto-recovery attempts (from settings), for "attempt N of M". */
  crashMaxRetries?: number
  /** Mirror / Co-pilot mode is active. */
  mirrorEnabled?: boolean
  /** This live cell is the mirror leader (drives the others). */
  isLeader?: boolean
  /** Promote this cell to leader (followers only). */
  onMakeLeader?: () => void
  onHoverEnter: () => void
  onHoverLeave: () => void
  /** Roving-tabindex keyboard nav: this tile is the current grid focus. */
  isFocused: boolean
  /** Sync the roving focus when this tile is focused (click / Tab into it). */
  onFocus: () => void
  /** Arrow / Home / End / accelerator keys, handled by the grid container. */
  onKeyDown: (e: React.KeyboardEvent) => void
  /** What the cell chrome emphasizes (View ▸ Cell label). */
  cellLabel?: import('../../../shared/types').CellLabelMode
  /** Effective device for the footer badge (DSK / MOB). */
  mobile?: boolean
  /** Cell density (scales the chrome + footer heights). */
  density?: CellDensity
  /** Proxy enforcement on — loudly flag a configured-but-direct leak (red ring). */
  proxyEnforce?: boolean
  /** Controls the fallback name for no-label cells (matches the Settings option). */
  newCellLabelMode?: 'number' | 'dash'
  /** Select this cell for the inspector (click anywhere in the chrome). */
  onSelect?: () => void
  /** Grid select mode — clicking the tile toggles its bulk selection. */
  selecting?: boolean
  isBulkSelected?: boolean
  onToggleSelect?: () => void
}

/**
 * A single grid slot. Live cells are covered by a native browser view, so the
 * DOM tile renders only the chrome strip + status overlays; empty slots get an
 * empty-state with a launch affordance. Selection mirrors table hover.
 */
export function CellTile(props: CellTileProps): JSX.Element {
  const {
    style, isLive, isPlaceholder, isParked, parkReason, parkDetail, placeholderUrl, onActivateParked, onDeleteParked, isHovered, soloed, chromeVisible, muted, label, hasProxy, proxyRaw,
    navState, proxyVerified, showHint, index, browserStatus, loadError, crashAttempt, crashMaxRetries, mirrorEnabled, isLeader, onMakeLeader,
    onHoverEnter, onHoverLeave, isFocused, onFocus, onKeyDown, cellLabel, mobile, density, proxyEnforce, newCellLabelMode, onSelect,
    selecting, isBulkSelected, onToggleSelect,
  } = props

  const dm = densityMetrics(density ?? 'cozy')
  const mirroring = !!mirrorEnabled && isLive
  const isProxyDead = proxyVerified?.dead === true
  // A configured-but-direct cell is leaking the real IP; with proxy enforcement
  // on it gets the loud red treatment (ring here, red label in the chrome).
  const leakAlert = isLive && hasProxy && proxyVerified?.direct === true && !isProxyDead && !!proxyEnforce
  const footerIp = proxyVerified && !isProxyDead ? proxyVerified.ip : ''
  const footerGeo = isProxyDead ? 'Proxy down' : proxyVerified?.geo || (isParked ? 'Parked' : hasProxy ? 'Verifying…' : 'No proxy')
  // A parked cell's host line shows the URL host (its last-loaded page), not the
  // proxy — its last URL arrives via the same prop as a placeholder's URL.
  const parkedHost = ((): string => {
    if (!placeholderUrl) return 'No URL'
    try { return new URL(placeholderUrl).hostname || placeholderUrl } catch { return placeholderUrl }
  })()
  // Design: footer leads with a bold 2-letter country code + dim city. Falls
  // back to the combined geo string when the echo gave no split (or pre-verify).
  const footerCC = isProxyDead ? '' : proxyVerified?.countryCode
  const footerCity = isProxyDead ? '' : proxyVerified?.city
  const hasGeoSplit = !!(footerCC || footerCity)
  const crashed = browserStatus === 'crashed'
  const errored = isLive && (browserStatus === 'dead' || browserStatus === 'error' || crashed)
  const errTitle = crashed ? 'This cell crashed' : "This page can't load"
  // Reflect the live auto-recovery state instead of a static line: mid-retry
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

  // Roving tabindex: pull DOM focus to the tile when it becomes the grid's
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
      aria-label={`Cell ${index + 1}${isLive ? `, ${browserStatus ?? 'live'}` : isParked ? ', parked' : ', empty'}`}
      tabIndex={isFocused ? 0 : -1}
      onFocus={onFocus}
      onClick={selecting ? onToggleSelect : onSelect}
      onKeyDown={onKeyDown}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={cx(
        cstyles['cell-tile'],
        isLive ? cstyles['cell-tile__live'] : isPlaceholder ? cstyles['cell-tile__placeholder'] : isParked ? cstyles['cell-tile__parked'] : cstyles['cell-tile__empty'],
        isHovered && cstyles['cell-tile__selected'],
        // In select mode the accent ring marks bulk selection; otherwise it marks
        // the inspector's focused cell.
        selecting ? isBulkSelected && cstyles['cell-tile__inspected'] : (isLive || isPlaceholder) && isFocused && cstyles['cell-tile__inspected'],
        mirroring && (isLeader ? cstyles['cell-tile__mirror--leader'] : cstyles['cell-tile__mirror--follower']),
        leakAlert && cstyles['cell-tile__leak-alert'],
      )}
    >
      {isLive ? (
        <>
          {loadError && (
            <div
              className={cstyles['cell-tile__error-badge']}
              title={`Page failed to load: ${loadError.description} (${loadError.code})`}
            >
              <WarningIcon size={16} className={cstyles['cell-tile__error-badge-icon']} />
              <span className={cstyles['cell-tile__error-text']}>{friendlyLoadError(loadError)}</span>
            </div>
          )}
          {/* When the chrome strip is shown, the leader/lead indicator is
              rendered INSIDE it (CellChrome) so it can't overlap the nav buttons.
              This floating badge is only the fallback for when the chrome bar is
              hidden — then there are no controls beneath it to collide with. */}
          {mirroring && !chromeVisible && (
            <div className={cstyles['cell-tile__mirror-badge']}>
              {isLeader ? (
                <span className={cstyles['cell-tile__leader-pill']}>LEADER</span>
              ) : (
                <button
                  type="button"
                  className={cstyles['cell-tile__lead-button']}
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
              soloed={soloed}
              mirroring={mirroring}
              isLeader={isLeader}
              label={label}
              proxyEnforce={proxyEnforce}
              newCellLabelMode={newCellLabelMode}
            />
          )}
          {chromeVisible && (
            <div className={cx(cstyles['cell-tile__footer'], leakAlert && cstyles['cell-tile__footer-alert'])} style={{ left: 0, height: dm.footerH }}>
              {hasGeoSplit ? (
                <span className={cstyles['cell-tile__geo-wrap']} title={proxyVerified?.geo}>
                  {footerCC && <span className={cstyles['cell-tile__geo-country-code']}>{footerCC}</span>}
                  {footerCity && <span className={cstyles['cell-tile__geo-city']}>{footerCity}</span>}
                </span>
              ) : (
                <span className={cstyles['cell-tile__geo']} title={proxyVerified?.geo}>
                  {footerGeo}
                </span>
              )}
              <span className={cstyles['cell-tile__spacer']} />
              {muted && <span className={cx(cstyles['cell-tile__badge'], cstyles['cell-tile__mute'])}>MUTE</span>}
              {footerIp && (
                <button
                  className={cx(cstyles['cell-tile__ip'], !hasProxy && cstyles['cell-tile__ip--real'])}
                  title="Click to copy exit IP"
                  onClick={() => void navigator.clipboard.writeText(footerIp).catch(() => {})}
                >
                  {footerIp}
                </button>
              )}
              <span className={cstyles['cell-tile__badge']} title={mobile ? 'Mobile emulation' : 'Desktop'}>
                {mobile ? 'MOB' : 'DSK'}
              </span>
            </div>
          )}
          {errored && (
            <div
              className={cx(cstyles['cell-tile__error'], crashed && cstyles['cell-tile__error--crashed'])}
              style={{
                left: 0,
                right: 0,
                top: chromeVisible ? dm.chromeH : 0,
                bottom: chromeVisible ? dm.footerH : 0,
              }}
            >
              {crashed ? (
                <LiveIcon size={26} className={cstyles['cell-tile__error-icon--crashed']} />
              ) : (
                <BlockedIcon size={26} className={cstyles['cell-tile__error-icon-dead']} />
              )}
              <div className={cstyles['cell-tile__error-title']}>{errTitle}</div>
              <div className={cstyles['cell-tile__error-msg']}>{errMsg}</div>
              {errCode && <div className={cstyles['cell-tile__error-code']}>{errCode}</div>}
              <Button
                className={cstyles['cell-tile__error-btn']}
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
          <div className={cstyles['cell-tile__no-url']}>
            <span className={cstyles['cell-tile__no-url-icon']}><BlockedIcon size={18} /></span>
            <div className={cstyles['cell-tile__no-url-label']}>NO URL SET</div>
            <div className={cstyles['cell-tile__no-url-hint']}>click URL to add one</div>
          </div>
        </>
      ) : isParked ? (
        // Parked (suspended) cell — keeps the normal cell header + footer (so the
        // grid stays visually uniform), with a ⏸ pause glyph for status. The body
        // explains why it was parked and offers Activate / Delete.
        <>
          {chromeVisible && (
            <CellChrome
              slotIndex={index}
              parked
              browserStatus="idle"
              muted={false}
              hasProxy={hasProxy}
              label={label}
              proxyVerified={proxyVerified}
              newCellLabelMode={newCellLabelMode}
            />
          )}
          <div
            className={cstyles['cell-tile__parked-inner']}
            style={chromeVisible ? { paddingBottom: dm.footerH + 8 } : undefined}
          >
            <div className={cstyles['cell-tile__parked-host']}>{parkedHost}</div>
            <div className={cstyles['cell-tile__parked-reason']}>
              {parkReason ? PARK_REASON_TEXT[parkReason] : 'Parked'}
            </div>
            {parkDetail && <div className={cstyles['cell-tile__parked-detail']}>{parkDetail}</div>}
            <div className={cstyles['cell-tile__parked-actions']}>
              <Button variant="primary" size="sm" onClick={(e) => { e.stopPropagation(); onActivateParked?.() }}>
                Activate
              </Button>
              <Button variant="subtle" size="sm" onClick={(e) => { e.stopPropagation(); onDeleteParked?.() }}>
                Delete
              </Button>
            </div>
          </div>
          {chromeVisible && (
            <div className={cstyles['cell-tile__footer']} style={{ left: 0, height: dm.footerH }}>
              {hasGeoSplit ? (
                <span className={cstyles['cell-tile__geo-wrap']} title={proxyVerified?.geo}>
                  {footerCC && <span className={cstyles['cell-tile__geo-country-code']}>{footerCC}</span>}
                  {footerCity && <span className={cstyles['cell-tile__geo-city']}>{footerCity}</span>}
                </span>
              ) : (
                <span className={cstyles['cell-tile__geo']} title={proxyVerified?.geo}>
                  {footerGeo}
                </span>
              )}
              <span className={cstyles['cell-tile__spacer']} />
              {footerIp && (
                <button
                  className={cx(cstyles['cell-tile__ip'], !hasProxy && cstyles['cell-tile__ip--real'])}
                  title="Click to copy exit IP"
                  onClick={(e) => { e.stopPropagation(); void navigator.clipboard.writeText(footerIp).catch(() => {}) }}
                >
                  {footerIp}
                </button>
              )}
              <span className={cstyles['cell-tile__badge']} title={mobile ? 'Mobile emulation' : 'Desktop'}>
                {mobile ? 'MOB' : 'DSK'}
              </span>
            </div>
          )}
        </>
      ) : (
        <div className={cstyles['cell-tile__empty-inner']}>
          {showHint && (
            <span className={cstyles['cell-tile__hint']}>Use the Launch button in the top bar to add cells</span>
          )}
        </div>
      )}
    </div>
  )
}
