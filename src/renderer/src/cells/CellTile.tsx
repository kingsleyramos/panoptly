import * as React from 'react'
import { BlockedIcon, WarningIcon } from '../ui/icons'
import CellChrome from './CellChrome'
import { SoloUrlBar } from './SoloUrlBar'
import { Button, cx, Tooltip } from '../ui'
import { densityMetrics, type CellDensity } from '../../../shared/density'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus, ParkReason } from '../../../shared/types'
import { PARK_REASON_TEXT } from '../lib/parked'
import './celltile.css'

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
  /** Delete this parked cell's saved session. Fires a confirm first (SEL-01);
   *  the teardown is immediate and irreversible — there is no undo. */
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
  /** This cell's device is a per-cell override (differs from the global
   *  default) — the footer badge only renders in this case (GRID-08): showing
   *  it on every cell just repeats the global mode the toolbar already states. */
  deviceOverridden?: boolean
  /** Cell density (scales the chrome + footer heights). */
  density?: CellDensity
  /** Proxy enforcement on — loudly flag a configured-but-direct leak (red ring). */
  proxyEnforce?: boolean
  /** Controls the fallback name for no-label cells (matches the Settings option). */
  newCellLabelMode?: 'number' | 'dash'
  /** Frozen default name (position # at creation) — the 'number'-mode fallback. */
  defaultName?: string
  /** Select this cell for the inspector (click anywhere in the chrome). */
  onSelect?: () => void
  /** Grid select mode — clicking the tile toggles its bulk selection. Shift/Ctrl/
   *  Cmd from the mouse event drive range selection, so the handler takes it. */
  selecting?: boolean
  isBulkSelected?: boolean
  onToggleSelect?: (e?: React.MouseEvent) => void
}

interface FooterProps {
  height: number
  leakAlert: boolean
  hasGeoSplit: boolean
  footerCC: string
  footerCity: string
  proxyGeo?: string
  footerGeo: string
  muted?: boolean
  footerIp: string
  hasProxy: boolean
  mobile?: boolean
  deviceOverridden?: boolean
  stopPropagation?: boolean
}

function CellTileFooter({
  height, leakAlert, hasGeoSplit, footerCC, footerCity, proxyGeo, footerGeo,
  muted, footerIp, hasProxy, mobile, deviceOverridden, stopPropagation,
}: FooterProps): JSX.Element {
  return (
    <div className={cx('cell-tile__footer', leakAlert && 'cell-tile__footer-alert')} style={{ left: 0, height }}>
      {hasGeoSplit ? (
        <span className="cell-tile__geo-wrap" title={proxyGeo}>
          {footerCC && <span className="cell-tile__geo-country-code">{footerCC}</span>}
          {footerCity && <span className="cell-tile__geo-city">{footerCity}</span>}
        </span>
      ) : (
        <span className="cell-tile__geo" title={proxyGeo}>
          {footerGeo}
        </span>
      )}
      <span className="cell-tile__spacer" />
      {muted && <span className={cx('cell-tile__badge', 'cell-tile__mute')}>MUTE</span>}
      {footerIp && (
        <Tooltip content="Click to copy exit IP">
          <button
            className={cx('cell-tile__ip', !hasProxy && 'cell-tile__ip--real')}
            title="Click to copy exit IP"
            onClick={(e) => {
              if (stopPropagation) e.stopPropagation()
              void navigator.clipboard.writeText(footerIp).catch(() => {})
            }}
          >
            {footerIp}
          </button>
        </Tooltip>
      )}
      {deviceOverridden && (
        <span className="cell-tile__badge" title={mobile ? 'Mobile emulation (overrides the global default)' : 'Desktop (overrides the global default)'}>
          {mobile ? 'MOB' : 'DSK'}
        </span>
      )}
    </div>
  )
}

/**
 * A single grid slot. Live cells are covered by a native browser view, so the
 * DOM tile renders only the chrome strip + status overlays; empty slots get an
 * empty-state with a launch affordance. Selection mirrors table hover.
 */
export function CellTile(props: CellTileProps): JSX.Element {
  const {
    style, isLive, isPlaceholder, isParked, parkReason, parkDetail, placeholderUrl, onActivateParked, onDeleteParked, isHovered, soloed, chromeVisible, muted, label, hasProxy, proxyRaw,
    navState, proxyVerified, showHint, index, browserStatus, crashAttempt, crashMaxRetries, mirrorEnabled, isLeader, onMakeLeader,
    onHoverEnter, onHoverLeave, isFocused, onFocus, onKeyDown, cellLabel, mobile, deviceOverridden, density, proxyEnforce, newCellLabelMode, defaultName, onSelect,
    selecting, isBulkSelected, onToggleSelect,
  } = props

  const dm = densityMetrics(density ?? 'cozy')
  const mirroring = !!mirrorEnabled && isLive
  const isProxyDead = proxyVerified?.dead === true
  // A configured-but-direct cell is leaking the real IP; with proxy enforcement
  // on it gets the loud red treatment (ring here, red label in the chrome).
  const leakAlert = isLive && hasProxy && proxyVerified?.direct === true && !isProxyDead && !!proxyEnforce
  const footerIp = proxyVerified && !isProxyDead ? proxyVerified.ip : ''
  // A cell with a URL (anything past 'idle') resolves a location — its proxy exit
  // for a proxied cell, the real/direct IP for a no-proxy cell. So show the detected
  // location (or "Verifying…" until it lands) for BOTH, never "No proxy". Only an
  // actual proxy can be "Proxy down"; an idle cell (no URL) has no location.
  const hasUrl = browserStatus != null && browserStatus !== 'idle'
  const footerGeo =
    hasProxy && isProxyDead
      ? 'Proxy down'
      : proxyVerified?.geo || (isParked ? 'Parked' : hasProxy || hasUrl ? 'Verifying…' : 'No location')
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
  // Load failures now fall through to Chromium's NATIVE error page (we no longer
  // override them with a DOM overlay). Only a crashed renderer gets our overlay —
  // it has no native page to fall back to, plus it carries the auto-recovery UI.
  const crashed = browserStatus === 'crashed'
  // Reflect the live auto-recovery state: mid-retry ("Reloading automatically
  // (attempt N of M)"), exhausted ("Recovery failed…"), or the plain prompt.
  // crashAttempt is the number of attempts initiated (present >0 while auto-recover on).
  const maxRetries = crashMaxRetries ?? 0
  const crashRecovering = crashed && crashAttempt != null && crashAttempt > 0 && crashAttempt < maxRetries
  const crashExhausted = crashed && crashAttempt != null && maxRetries > 0 && crashAttempt >= maxRetries
  const crashMsg = crashRecovering
    ? `Reloading automatically (attempt ${crashAttempt} of ${maxRetries}).`
    : crashExhausted
      ? `Recovery failed after ${maxRetries} attempts. Relaunch to recover.`
      : 'The renderer stopped responding. Relaunch to recover.'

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

  // Hide the native body only when the renderer CRASHED, so our recovery overlay
  // can cover it; show it again once the page reloads. Load failures keep the body
  // visible — Chromium's own error page shows through.
  React.useEffect(() => {
    if (!isLive) return
    void window.panoptly.cell.setBodyVisible(index, !crashed)
  }, [isLive, crashed, index])

  return (
    <div
      ref={rootRef}
      style={style}
      data-testid="cell-tile"
      data-slot={index}
      data-live={isLive ? 'true' : 'false'}
      data-selected={selecting && isBulkSelected ? 'true' : 'false'}
      role="group"
      aria-label={`Cell ${index + 1}${isLive ? `, ${browserStatus ?? 'live'}` : isParked ? ', parked' : ', empty'}`}
      tabIndex={isFocused ? 0 : -1}
      onFocus={onFocus}
      onClick={selecting ? (e) => onToggleSelect?.(e) : onSelect}
      onKeyDown={(e) => {
        // A11Y-06: Enter/Space toggles bulk selection in Select mode — the tile
        // was only click-toggleable, a mouse-only path for a keyboard-focusable
        // roving-tabindex grid.
        if (selecting && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onToggleSelect?.()
          return
        }
        onKeyDown(e)
      }}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={cx(
        'cell-tile',
        isLive ? 'cell-tile__live' : isPlaceholder ? 'cell-tile__placeholder' : isParked ? 'cell-tile__parked' : 'cell-tile__empty',
        isHovered && 'cell-tile__selected',
        // In select mode the accent ring marks bulk selection; otherwise it marks
        // the inspector's focused cell.
        selecting ? isBulkSelected && 'cell-tile__inspected' : (isLive || isPlaceholder) && isFocused && 'cell-tile__inspected',
        mirroring && (isLeader ? 'cell-tile__mirror--leader' : 'cell-tile__mirror--follower'),
        leakAlert && 'cell-tile__leak-alert',
      )}
    >
      {isLive ? (
        <>
          {/* When the chrome strip is shown, the leader/lead indicator is
              rendered INSIDE it (CellChrome) so it can't overlap the nav buttons.
              This floating badge is only the fallback for when the chrome bar is
              hidden — then there are no controls beneath it to collide with. */}
          {mirroring && !chromeVisible && (
            <div className="cell-tile__mirror-badge">
              {isLeader ? (
                <span className="cell-tile__leader-pill">LEADER</span>
              ) : (
                <button
                  type="button"
                  className="cell-tile__lead-button"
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
              defaultName={defaultName}
            />
          )}
          {/* Expanded cell → an editable address bar under the chrome (its height is
              reserved in the native view bounds, so the page sits right below it). */}
          {chromeVisible && soloed && (
            <SoloUrlBar
              slotIndex={index}
              url={navState?.url}
              canGoBack={navState?.canGoBack}
              canGoForward={navState?.canGoForward}
            />
          )}
          {chromeVisible && (
            <CellTileFooter
              height={dm.footerH}
              leakAlert={leakAlert}
              hasGeoSplit={hasGeoSplit}
              footerCC={footerCC ?? ''}
              footerCity={footerCity ?? ''}
              proxyGeo={proxyVerified?.geo}
              footerGeo={footerGeo}
              muted={muted}
              footerIp={footerIp}
              hasProxy={hasProxy}
              mobile={mobile}
              deviceOverridden={deviceOverridden}
              // Copying the exit IP must not double as a tile click — in Select
              // mode the tile's onClick toggles bulk-selection (matches the
              // parked footer, which already stops it).
              stopPropagation
            />
          )}
          {crashed && (
            <div
              className="cell-tile__error cell-tile__error--crashed"
              style={{
                left: 0,
                right: 0,
                top: chromeVisible ? dm.chromeH : 0,
                bottom: chromeVisible ? dm.footerH : 0,
              }}
            >
              <WarningIcon size={26} className="cell-tile__error-icon--crashed" />
              <div className="cell-tile__error-title">This cell crashed</div>
              <div className="cell-tile__error-msg">{crashMsg}</div>
              <Button
                className="cell-tile__error-btn"
                variant="primary"
                size="sm"
                onClick={() =>
                  void window.panoptly.cell.launch(index, proxyRaw ?? '', navState?.url ?? 'about:blank', false)
                }
              >
                Relaunch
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
              newCellLabelMode={newCellLabelMode}
              defaultName={defaultName}
              placeholder
            />
          )}
          {/* No-URL state (design): a freshly-added cell with no page yet. The
              whole tile selects the cell so its URL can be set in the inspector. */}
          <div className="cell-tile__no-url">
            <span className="cell-tile__no-url-icon"><BlockedIcon size={18} /></span>
            <div className="cell-tile__no-url-label">NO URL SET</div>
            <div className="cell-tile__no-url-hint">select this cell, then set a URL in the inspector</div>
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
              defaultName={defaultName}
            />
          )}
          <div
            className="cell-tile__parked-inner"
            style={chromeVisible ? { paddingBottom: dm.footerH + 8 } : undefined}
          >
            <div className="cell-tile__parked-host">{parkedHost}</div>
            <div className="cell-tile__parked-reason">
              {parkReason ? PARK_REASON_TEXT[parkReason] : 'Parked'}
            </div>
            {parkDetail && <div className="cell-tile__parked-detail">{parkDetail}</div>}
            <div className="cell-tile__parked-actions">
              <Button variant="primary" size="sm" onClick={(e) => { e.stopPropagation(); onActivateParked?.() }}>
                Activate
              </Button>
              <Button variant="subtle" size="sm" onClick={(e) => { e.stopPropagation(); onDeleteParked?.() }}>
                Delete
              </Button>
            </div>
          </div>
          {chromeVisible && (
            <CellTileFooter
              height={dm.footerH}
              leakAlert={false}
              hasGeoSplit={hasGeoSplit}
              footerCC={footerCC ?? ''}
              footerCity={footerCity ?? ''}
              proxyGeo={proxyVerified?.geo}
              footerGeo={footerGeo}
              footerIp={footerIp}
              hasProxy={hasProxy}
              mobile={mobile}
              deviceOverridden={deviceOverridden}
              stopPropagation
            />
          )}
        </>
      ) : (
        <div className="cell-tile__empty-inner">
          {showHint && (
            <span className="cell-tile__hint">Use the Launch button in the top bar to add cells</span>
          )}
        </div>
      )}
    </div>
  )
}
