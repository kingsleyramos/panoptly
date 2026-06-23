import * as React from 'react'
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { Warning16Filled } from '@fluentui/react-icons'
import { Plus, Ban } from 'lucide-react'
import CellChrome from '../CellChrome'
import { friendlyLoadError } from '../lib/loadErrors'
import { statusBarColor } from '../lib/cellStatus'
import { Button, cx } from '../ui'
import { CELL_STATUS_BAR_WIDTH, CELL_FOOTER_HEIGHT, CELL_CHROME_HEIGHT } from '../../../shared/constants'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus } from '../../../shared/types'
import cstyles from './celltile.module.css'

export interface CellTileProps {
  index: number
  /** Absolute position + size of the slot (computed by the grid layout). */
  style: React.CSSProperties
  isLive: boolean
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
  /** Select this cell for the inspector (click anywhere in the chrome). */
  onSelect?: () => void
}

const useStyles = makeStyles({
  tile: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: tokens.borderRadiusMedium,
    // M16 — the cell is the core metaphor; its boundary must clear 3:1 non-text
    // (Stroke2 was ~1.32:1 in light). Stroke1 is the visible, meaningful stroke.
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    transitionProperty: 'box-shadow, border-color, background-color',
    transitionDuration: tokens.durationNormal,
    transitionTimingFunction: tokens.curveEasyEase,
    zIndex: 1,
    // C12 — the roving-tabindex tile shows its focus ring ONLY on real keyboard
    // focus (:focus-visible), never just because it's the default tab stop.
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '-2px',
      zIndex: 4,
    },
  },
  live: { backgroundColor: tokens.colorNeutralBackground1 },
  empty: {
    backgroundColor: tokens.colorNeutralBackground2,
  },
  selected: {
    // #42 — transient hover/selection is low-emphasis NEUTRAL, so it can't be
    // mistaken for the brand mirror-leader ring (especially while mirroring).
    outline: `2px solid ${tokens.colorNeutralStrokeAccessible}`,
    outlineOffset: '-2px',
    boxShadow: tokens.shadow8,
    zIndex: 2,
  },
  // The live cell currently shown in the right Inspector (last-clicked /
  // focused). Accent ring; the mirror rings below take precedence while
  // mirroring so the brand "who's driving" ring still wins (see #42).
  inspected: {
    outline: '2px solid var(--accent)',
    outlineOffset: '-2px',
    boxShadow: tokens.shadow8,
    zIndex: 2,
  },
  // Mirror mode (Phase M): leader gets a solid brand ring; followers a subtler
  // dashed ring so the "who's driving" relationship reads at a glance.
  mirrorLeader: {
    outline: `2px solid ${tokens.colorBrandStroke1}`,
    outlineOffset: '-2px',
    boxShadow: tokens.shadow16,
    zIndex: 3,
  },
  mirrorFollower: {
    // N41 — the dashed follower ring was colorNeutralStroke1 (~2.53:1 on the dark
    // cell bg). StrokeAccessible clears the 3:1 non-text floor; still dashed so it
    // stays distinct from the solid brand leader ring.
    outline: `2px dashed ${tokens.colorNeutralStrokeAccessible}`,
    outlineOffset: '-2px',
  },
  // #43 — three overlays share the top edge; give each an explicit, non-
  // overlapping zone (left ≤30% · center ≤40% · right ≤30%). The container is
  // click-through so it never blocks the strip; only the Lead button opts back in.
  mirrorBadge: {
    position: 'absolute',
    top: '6px',
    left: '6px',
    maxWidth: '30%',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    zIndex: 11,
    userSelect: 'none',
    // #54 — the badge overlaps the Back/Forward buttons; let clicks fall through
    // to the nav row. The interactive "Lead" button re-enables pointer events.
    pointerEvents: 'none',
  },
  leaderPill: {
    fontSize: tokens.fontSizeBase100, // #53 — on the Fluent ramp (10px), not 9px
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.04em',
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundColor: tokens.colorBrandBackground,
    padding: '1px 6px',
    borderRadius: tokens.borderRadiusCircular,
  },
  leadButton: {
    fontSize: tokens.fontSizeBase100, // #53 — on the Fluent ramp (10px), not 9px
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.04em',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    padding: '1px 6px',
    borderRadius: tokens.borderRadiusCircular,
    cursor: 'pointer',
    pointerEvents: 'auto', // re-enable clicks (parent badge is pointer-events:none)
    ':hover': { backgroundColor: tokens.colorNeutralBackground3Hover },
  },
  emptyInner: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingVerticalM,
    userSelect: 'none',
  },
  // The launch affordance is its own button so clicking elsewhere in the cell
  // does nothing — avoids accidentally opening a browser.
  launchButton: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingVerticalS,
    border: 'none',
    background: 'transparent',
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    color: tokens.colorNeutralForeground2,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground2Hover,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '2px',
    },
  },
  addCircle: {
    width: '44px',
    height: '44px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    transitionProperty: 'background-color, color',
    transitionDuration: tokens.durationNormal,
    transitionTimingFunction: tokens.curveEasyEase,
  },
  launchRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
  },
  hint: {
    // P8 — Foreground4 is watermark-tier (it read as disabled/decorative); the
    // empty-cell hint is real guidance, so lift it to Foreground3.
    color: tokens.colorNeutralForeground3,
    textAlign: 'center',
    maxWidth: '80%',
    lineHeight: tokens.lineHeightBase200,
  },
  badges: {
    position: 'absolute',
    top: '6px',
    right: '6px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: tokens.spacingVerticalXXS,
    zIndex: 10,
    pointerEvents: 'none',
    userSelect: 'none',
    maxWidth: '30%', // #43 — right zone
  },
  // N3 — drop brand from the muted icon (the speaker-mute shape already encodes
  // it); brand blue was overloaded across too many signals.
  mutedIcon: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  labelText: {
    fontSize: tokens.fontSizeBase100, // #53 — on the Fluent ramp (10px), not 9px
    fontStyle: 'italic',
    color: tokens.colorNeutralForeground3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  // Load-failure chip — visible in the chrome strip even though the web view (which
  // shows Chromium's own error page) covers the body.
  errorBadge: {
    position: 'absolute',
    top: '6px',
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: '3px',
    zIndex: 12,
    maxWidth: '40%', // #43 — center zone (left/center/right no longer collide)
    pointerEvents: 'none',
    padding: '1px 7px',
    borderRadius: tokens.borderRadiusCircular,
    fontSize: tokens.fontSizeBase100, // #53 — on the Fluent ramp (10px), not 9px
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundColor: tokens.colorStatusDangerBackground3,
    userSelect: 'none',
  },
  errorIcon: { fontSize: '11px', flexShrink: 0 },
  errorText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
})

/**
 * A single grid slot. Live cells are covered by a native browser view, so the
 * DOM tile renders only the chrome strip + status overlays; empty slots get a
 * Fluent empty-state with a launch affordance. Selection mirrors table hover.
 */
export function CellTile(props: CellTileProps): JSX.Element {
  const styles = useStyles()
  const {
    style, isLive, isHovered, soloed, chromeVisible, muted, label, hasProxy, proxyRaw,
    navState, proxyVerified, showHint, index, browserStatus, loadError, mirrorEnabled, isLeader, onMakeLeader,
    onHoverEnter, onHoverLeave, onLaunch, isFocused, onFocus, onKeyDown, cellLabel, mobile, onSelect,
  } = props

  const mirroring = !!mirrorEnabled && isLive
  const isProxyDead = proxyVerified?.dead === true
  const footerIp = proxyVerified && !isProxyDead ? proxyVerified.ip : ''
  const footerGeo = isProxyDead ? 'Proxy down' : proxyVerified?.geo || (hasProxy ? 'Verifying…' : 'No proxy')
  const crashed = browserStatus === 'crashed'
  const errored = isLive && (browserStatus === 'dead' || browserStatus === 'error' || crashed)
  const errTitle = crashed ? 'This cell crashed' : "This page can't load"
  const errMsg = crashed
    ? 'The renderer stopped responding. Relaunch to recover.'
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
      onClick={onSelect}
      onKeyDown={onKeyDown}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={mergeClasses(
        styles.tile,
        isLive ? styles.live : styles.empty,
        isHovered && styles.selected,
        isLive && isFocused && styles.inspected,
        mirroring && (isLeader ? styles.mirrorLeader : styles.mirrorFollower),
      )}
    >
      {isLive ? (
        <>
          {/* Always-visible 3px left-edge status bar (green/amber/red/blue). The
              native view is inset by CELL_STATUS_BAR_WIDTH so this never hides. */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: CELL_STATUS_BAR_WIDTH,
              background: statusBarColor(browserStatus, proxyVerified, hasProxy),
              zIndex: 6,
            }}
          />
          {loadError && (
            <div
              className={styles.errorBadge}
              title={`Page failed to load: ${loadError.description} (${loadError.code})`}
            >
              <Warning16Filled className={styles.errorIcon} />
              <span className={styles.errorText}>{friendlyLoadError(loadError)}</span>
            </div>
          )}
          {/* #16 — when the chrome strip is shown, the leader/lead indicator is
              rendered INSIDE it (CellChrome) so it can't overlap the nav buttons.
              This floating badge is only the fallback for when the chrome bar is
              hidden — then there are no controls beneath it to collide with. */}
          {mirroring && !chromeVisible && (
            <div className={styles.mirrorBadge}>
              {isLeader ? (
                <span className={styles.leaderPill}>LEADER</span>
              ) : (
                <button
                  type="button"
                  className={styles.leadButton}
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
              loadError={loadError}
              muted={muted}
              hasProxy={hasProxy}
              proxyRaw={proxyRaw}
              soloed={soloed}
              mirroring={mirroring}
              isLeader={isLeader}
              onMakeLeader={onMakeLeader}
              cellLabel={cellLabel}
            />
          )}
          {chromeVisible && (
            <div className={cstyles.footer} style={{ left: CELL_STATUS_BAR_WIDTH, height: CELL_FOOTER_HEIGHT }}>
              <span className={cstyles.geo} title={proxyVerified?.geo}>
                {footerGeo}
              </span>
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
              <span className={cstyles.badge}>{mobile ? 'MOB' : 'DSK'}</span>
            </div>
          )}
          {errored && (
            <div
              className={cstyles.error}
              style={{
                left: CELL_STATUS_BAR_WIDTH,
                right: 0,
                top: chromeVisible ? CELL_CHROME_HEIGHT : 0,
                bottom: chromeVisible ? CELL_FOOTER_HEIGHT : 0,
              }}
            >
              <Ban size={26} className={crashed ? cstyles.errorIconDead : cstyles.errorIcon} />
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
      ) : (
        <div className={styles.emptyInner}>
          <button
            type="button"
            className={styles.launchButton}
            onClick={onLaunch}
            aria-label={`Launch cell ${index + 1}`}
          >
            <div className={styles.addCircle}>
              <Plus size={24} />
            </div>
            <span className={styles.launchRow}>Launch</span>
          </button>
          {showHint && (
            <span className={styles.hint}>Click Launch above, or the + in any cell</span>
          )}
        </div>
      )}
    </div>
  )
}
